import crypto from 'node:crypto';
import QRCode from 'qrcode';
import { NextRequest, NextResponse } from 'next/server';
import { requireApiRole, signQrisSessionToken } from '@/lib/auth/rbac';
import { createAdminClient } from '@/lib/supabase/server';
import { qrisGenerateSchema } from '@/lib/validators/schemas';

export async function GET() {
  const guard = await requireApiRole(['ADMIN', 'GURU', 'WALI']);
  if (!guard.ok) return guard.response;

  try {
    const supabase = createAdminClient();
    // Server-side update for 1-hour limit & 10-minute recurring reminders
    await supabase.rpc('evaluate_qris_visits');

    let kunjunganQ = supabase
      .from('kunjungan_wali')
      .select('*, santri:santri_id!inner(nis, nama_lengkap, jenjang, kamar_asrama, no_hp_wali, nama_wali, wali_id)')
      .order('jam_masuk', { ascending: false })
      .limit(30);

    let kedatanganQ = supabase
      .from('kedatangan_libur')
      .select('*, santri:santri_id!inner(nis, nama_lengkap, jenjang, wali_id), periode:periode_libur_id(nama_libur, batas_kembali)')
      .order('waktu_datang', { ascending: false })
      .limit(30);

    if (guard.ctx.profile.role === 'WALI') {
      kunjunganQ = kunjunganQ.eq('santri.wali_id', guard.ctx.userId);
      kedatanganQ = kedatanganQ.eq('santri.wali_id', guard.ctx.userId);
    }

    const [kunjunganRes, kedatanganRes, periodeRes] = await Promise.all([
      kunjunganQ,
      kedatanganQ,
      supabase.from('periode_libur').select('*').eq('is_aktif', true).maybeSingle(),
    ]);

    return NextResponse.json({
      kunjungan: kunjunganRes.data || [],
      kedatangan: kedatanganRes.data || [],
      periodeLiburAktif: periodeRes.data || null,
    });
  } catch (err) {
    console.error('QRIS GET error:', err);
    return NextResponse.json({ error: 'Gagal memuat data QRIS.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const guard = await requireApiRole(['ADMIN', 'GURU']);
  if (!guard.ok) return guard.response;

  try {
    const body = await request.json();
    const parsed = qrisGenerateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Mode QRIS tidak valid.' }, { status: 400 });
    }

    const supabase = createAdminClient();
    const { mode } = parsed.data;
    let periodeId = parsed.data.periode_libur_id || null;

    if (mode === 'KEDATANGAN_LIBUR' && !periodeId) {
      const { data: activePeriode } = await supabase
        .from('periode_libur')
        .select('id')
        .eq('is_aktif', true)
        .maybeSingle();
      periodeId = activePeriode?.id || null;
    }

    // Deactivate old sessions of same mode by this host to rotate cleanly
    await supabase
      .from('qris_sessions')
      .update({ is_active: false })
      .eq('mode', mode)
      .eq('created_by', guard.ctx.userId);

    const expiresAt = new Date(Date.now() + 90_000).toISOString(); // 90 seconds TTL
    const nonce = crypto.randomBytes(12).toString('hex');
    const sessionToken = signQrisSessionToken(nonce, mode, expiresAt);

    const { data: session, error } = await supabase
      .from('qris_sessions')
      .insert({
        session_token: sessionToken,
        mode,
        periode_libur_id: periodeId,
        created_by: guard.ctx.userId,
        expires_at: expiresAt,
        is_active: true,
      })
      .select('*')
      .single();

    if (error) throw error;

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin;
    const scanUrl = `${baseUrl}/qris/scan?mode=${encodeURIComponent(mode)}&token=${encodeURIComponent(sessionToken)}`;
    const qrDataUrl = await QRCode.toDataURL(scanUrl, {
      width: 320,
      margin: 2,
      color: {
        dark: mode === 'KUNJUNGAN_WALI' ? '#0f3d2e' : '#1e293b',
        light: '#ffffff',
      },
    });

    return NextResponse.json({
      session,
      scanUrl,
      qrDataUrl,
    });
  } catch (err) {
    console.error('QRIS generate error:', err);
    return NextResponse.json({ error: 'Gagal membuat sesi QRIS berotasi.' }, { status: 500 });
  }
}
