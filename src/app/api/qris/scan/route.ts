import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUserContext, verifyQrisSessionSignature } from '@/lib/auth/rbac';
import { createAdminClient } from '@/lib/supabase/server';
import { qrisScanSchema } from '@/lib/validators/schemas';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = qrisScanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Data scan QRIS tidak valid.', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const authCtx = await getCurrentUserContext();
    const supabase = createAdminClient();

    // Verify rotating QRIS session unless Staff uses Emergency Manual NIS Entry
    let sessionPeriodeLiburId: string | null = null;
    let verifiedByStaffId: string | null = null;

    if (input.aksi_darurat_guru) {
      if (!authCtx || !['ADMIN', 'GURU'].includes(authCtx.profile.role)) {
        return NextResponse.json(
          { error: 'Forbidden: hanya Guru atau Admin yang boleh melakukan input cepat darurat.' },
          { status: 403 }
        );
      }
      verifiedByStaffId = authCtx.userId;
    } else {
      if (!input.session_token) {
        return NextResponse.json(
          { error: 'Token sesi QRIS wajib disertakan. Silakan pindai ulang QR di layar Guru/Admin.' },
          { status: 400 }
        );
      }

      const { data: qrisSession } = await supabase
        .from('qris_sessions')
        .select('*')
        .eq('session_token', input.session_token)
        .eq('is_active', true)
        .maybeSingle();

      if (!qrisSession) {
        return NextResponse.json(
          { error: 'Token QRIS tidak ditemukan atau sudah dinonaktifkan.' },
          { status: 401 }
        );
      }

      if (qrisSession.mode !== input.mode) {
        return NextResponse.json(
          { error: `Mode QRIS tidak sesuai! QR ini khusus untuk mode ${qrisSession.mode}.` },
          { status: 400 }
        );
      }

      if (new Date(qrisSession.expires_at).getTime() < Date.now()) {
        return NextResponse.json(
          { error: 'QRIS telah kedaluwarsa (berotasi tiap 90 detik). Silakan pindai QR terbaru.' },
          { status: 401 }
        );
      }

      const sigValid = verifyQrisSessionSignature(
        input.session_token,
        qrisSession.mode,
        qrisSession.expires_at
      );
      if (!sigValid) {
        return NextResponse.json(
          { error: 'Tanda tangan kriptografi token QRIS tidak valid.' },
          { status: 401 }
        );
      }
      sessionPeriodeLiburId = qrisSession.periode_libur_id;
    }

    // Lookup Santri by NIS
    const { data: santri } = await supabase
      .from('santri')
      .select('*')
      .eq('nis', input.nis.toUpperCase())
      .eq('status_aktif', 'AKTIF')
      .maybeSingle();

    if (!santri) {
      return NextResponse.json(
        { error: `Santri aktif dengan NIS "${input.nis}" tidak ditemukan.` },
        { status: 404 }
      );
    }

    // Ownership/PIN guard: if logged in as WALI, ensure this santri belongs to them
    if (authCtx?.profile.role === 'WALI' && santri.wali_id !== authCtx.userId) {
      return NextResponse.json(
        { error: 'Forbidden: NIS santri ini tidak terdaftar pada akun Wali Anda.' },
        { status: 403 }
      );
    }

    // If not logged in as staff or wali, require valid last 4 digits of guardian phone (pin_hp)
    if (!authCtx) {
      const pinHp = String((body as { pin_hp?: string }).pin_hp || '').replace(/\D/g, '');
      const realLast4 = santri.no_hp_wali.replace(/\D/g, '').slice(-4);
      if (!pinHp || pinHp !== realLast4) {
        return NextResponse.json(
          { error: 'Verifikasi gagal: 4 digit terakhir nomor HP Wali tidak cocok (atau silakan login terlebih dahulu).' },
          { status: 403 }
        );
      }
    }

    const now = new Date();
    const nowIso = now.toISOString();

    if (input.mode === 'KUNJUNGAN_WALI') {
      // Check if an active open visit exists for this santri
      const { data: activeVisit } = await supabase
        .from('kunjungan_wali')
        .select('*')
        .eq('santri_id', santri.id)
        .is('jam_pulang', null)
        .order('jam_masuk', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (activeVisit) {
        // SCAN PULANG
        const jamMasuk = new Date(activeVisit.jam_masuk);
        const batasWaktu = new Date(activeVisit.batas_waktu);
        const durasiMenit = Math.max(1, Math.round((now.getTime() - jamMasuk.getTime()) / 60000));
        const finalStatus = now.getTime() > batasWaktu.getTime() ? 'SELESAI_TERLAMBAT' : 'SELESAI';

        const { data: updated, error: updErr } = await supabase
          .from('kunjungan_wali')
          .update({
            jam_pulang: nowIso,
            durasi_menit: durasiMenit,
            status: finalStatus,
          })
          .eq('id', activeVisit.id)
          .select('*, santri:santri_id(nis, nama_lengkap, jenjang)')
          .single();

        if (updErr) throw updErr;
        return NextResponse.json({
          action: 'PULANG',
          message: `Absen pulang tercatat! Durasi kunjungan: ${durasiMenit} menit (${finalStatus}).`,
          data: updated,
        });
      } else {
        // SCAN MASUK (Server-side 1 hour limit)
        const batasWaktuIso = new Date(now.getTime() + 60 * 60 * 1000).toISOString();
        const { data: kodeKunjungan } = await supabase.rpc('generate_sequential_code', {
          p_prefix: 'KNJ',
          p_table: 'kunjungan_wali',
          p_column: 'kode_kunjungan',
        });

        const { data: inserted, error: insErr } = await supabase
          .from('kunjungan_wali')
          .insert({
            kode_kunjungan: kodeKunjungan,
            santri_id: santri.id,
            wali_id: santri.wali_id,
            nama_pengunjung: input.nama_pengunjung || santri.nama_wali,
            hubungan: input.hubungan || 'Orang Tua / Wali',
            jam_masuk: nowIso,
            batas_waktu: batasWaktuIso,
            status: 'SEDANG_BERKUNJUNG',
            reminder_count: 0,
            metode_scan: input.aksi_darurat_guru ? 'DARURAT_GURU' : 'QRIS',
            catatan_darurat: input.catatan_darurat || null,
            verified_by: verifiedByStaffId,
          })
          .select('*, santri:santri_id(nis, nama_lengkap, jenjang)')
          .single();

        if (insErr) throw insErr;
        return NextResponse.json({
          action: 'MASUK',
          message: `Absen masuk kunjungan berhasil! Batas waktu kunjungan 60 menit telah dimulai.`,
          data: inserted,
        });
      }
    }

    // MODE 2: KEDATANGAN_LIBUR
    let periodeId = sessionPeriodeLiburId;
    if (!periodeId) {
      const { data: activePeriode } = await supabase
        .from('periode_libur')
        .select('id')
        .eq('is_aktif', true)
        .maybeSingle();
      periodeId = activePeriode?.id || null;
    }

    if (!periodeId) {
      return NextResponse.json(
        { error: 'Belum ada periode libur aktif yang dikonfigurasi Admin.' },
        { status: 400 }
      );
    }

    const { data: periode } = await supabase
      .from('periode_libur')
      .select('*')
      .eq('id', periodeId)
      .single();

    if (!periode) {
      return NextResponse.json({ error: 'Periode libur tidak ditemukan.' }, { status: 404 });
    }

    const batasKembali = new Date(periode.batas_kembali);
    const diffMs = now.getTime() - batasKembali.getTime();
    const isTerlambat = diffMs > 0;
    const selisihMenit = isTerlambat ? Math.ceil(diffMs / 60000) : 0;
    const statusDatang = isTerlambat ? 'TERLAMBAT' : 'TEPAT_WAKTU';

    const { data: existingKedatangan } = await supabase
      .from('kedatangan_libur')
      .select('kode_kedatangan')
      .eq('periode_libur_id', periode.id)
      .eq('santri_id', santri.id)
      .maybeSingle();

    const kodeKedatangan =
      existingKedatangan?.kode_kedatangan ||
      (await supabase.rpc('generate_sequential_code', {
        p_prefix: 'KDL',
        p_table: 'kedatangan_libur',
        p_column: 'kode_kedatangan',
      })).data;

    const { data: kedatangan, error: kedErr } = await supabase
      .from('kedatangan_libur')
      .upsert(
        {
          kode_kedatangan: kodeKedatangan,
          periode_libur_id: periode.id,
          santri_id: santri.id,
          waktu_datang: nowIso,
          status: statusDatang,
          selisih_menit: selisihMenit,
          metode_scan: input.aksi_darurat_guru ? 'DARURAT_GURU' : 'QRIS',
          catatan: input.catatan_darurat || null,
          verified_by: verifiedByStaffId,
        },
        { onConflict: 'periode_libur_id,santri_id' }
      )
      .select('*, santri:santri_id(nis, nama_lengkap, jenjang)')
      .single();

    if (kedErr) throw kedErr;

    return NextResponse.json({
      action: 'KEDATANGAN_LIBUR',
      message: isTerlambat
        ? `Kedatangan dicatat: TERLAMBAT ${selisihMenit} menit dari batas waktu.`
        : 'Kedatangan dicatat: TEPAT WAKTU. Selamat datang kembali di pesantren!',
      data: kedatangan,
    });
  } catch (err) {
    console.error('QRIS scan error:', err);
    return NextResponse.json({ error: 'Gagal memproses scan QRIS.' }, { status: 500 });
  }
}
