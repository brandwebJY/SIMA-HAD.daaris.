import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireApiRole } from '@/lib/auth/rbac';
import { createAdminClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const guard = await requireApiRole(['ADMIN']);
  if (!guard.ok) return guard.response;

  try {
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || '').trim();
    const jenjang = searchParams.get('jenjang') || '';
    const status = searchParams.get('status') || '';
    const page = Math.max(1, Number(searchParams.get('page') || 1));
    const limit = Math.min(100, Math.max(1, Number(searchParams.get('limit') || 10)));
    const offset = (page - 1) * limit;

    const supabase = createAdminClient();
    let query = supabase.from('psb_pendaftaran').select('*', { count: 'exact' });

    if (search) {
      query = query.or(
        `nama_calon.ilike.%${search}%,no_registrasi.ilike.%${search}%,nama_wali.ilike.%${search}%`
      );
    }
    if (jenjang) query = query.eq('jenjang_tujuan', jenjang);
    if (status) query = query.eq('status_verifikasi', status);

    const { data, count, error } = await query
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) throw error;

    // Generate short-lived signed URLs for uploaded documents
    const enriched = await Promise.all(
      (data || []).map(async (row) => {
        const signDoc = async (path: string | null) => {
          if (!path) return null;
          if (path.startsWith('http')) return path;
          const { data: signed } = await supabase.storage
            .from('psb-documents')
            .createSignedUrl(path, 300);
          return signed?.signedUrl || null;
        };
        return {
          ...row,
          signed_kk_url: await signDoc(row.berkas_kk_url),
          signed_akta_url: await signDoc(row.berkas_akta_url),
          signed_ijazah_url: await signDoc(row.berkas_ijazah_url),
        };
      })
    );

    const total = count || 0;
    return NextResponse.json({
      data: enriched,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) {
    console.error('Admin PSB GET error:', err);
    return NextResponse.json({ error: 'Gagal memuat data PSB.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const guard = await requireApiRole(['ADMIN']);
  if (!guard.ok) return guard.response;

  try {
    const body = await request.json();
    const schema = z.object({
      id: z.string().uuid(),
      action: z.enum(['VERIFIKASI', 'TERIMA', 'TOLAK']),
      catatan_admin: z.string().max(300).optional(),
    });
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Parameter aksi PSB tidak valid.' }, { status: 400 });
    }

    const supabase = createAdminClient();
    const { data: psb, error: findErr } = await supabase
      .from('psb_pendaftaran')
      .select('*')
      .eq('id', parsed.data.id)
      .single();

    if (findErr || !psb) {
      return NextResponse.json({ error: 'Pendaftar tidak ditemukan.' }, { status: 404 });
    }

    if (parsed.data.action === 'VERIFIKASI') {
      const { data, error } = await supabase
        .from('psb_pendaftaran')
        .update({
          status_verifikasi: 'TERVERIFIKASI',
          catatan_admin: parsed.data.catatan_admin || 'Berkas telah diverifikasi panitia PSB.',
          updated_at: new Date().toISOString(),
        })
        .eq('id', psb.id)
        .select('*')
        .single();
      if (error) throw error;
      return NextResponse.json({ data });
    }

    if (parsed.data.action === 'TOLAK') {
      const { data, error } = await supabase
        .from('psb_pendaftaran')
        .update({
          status_verifikasi: 'DITOLAK',
          catatan_admin: parsed.data.catatan_admin || 'Pendaftaran belum memenuhi persyaratan.',
          updated_at: new Date().toISOString(),
        })
        .eq('id', psb.id)
        .select('*')
        .single();
      if (error) throw error;
      return NextResponse.json({ data });
    }

    // Action === 'TERIMA': Convert applicant to active Santri automatically
    if (psb.status_verifikasi === 'DITERIMA' && psb.santri_id) {
      return NextResponse.json({ error: 'Pendaftar ini sudah diterima menjadi santri.' }, { status: 409 });
    }

    const { data: nis, error: nisErr } = await supabase.rpc('generate_sequential_code', {
      p_prefix: 'NIS',
      p_table: 'santri',
      p_column: 'nis',
    });
    if (nisErr || !nis) throw nisErr || new Error('Gagal generate NIS');

    // Auto-link wali profile if email already registered
    const { data: waliProfile } = await supabase
      .from('profiles')
      .select('id')
      .eq('email', psb.email_wali)
      .maybeSingle();

    // Pick default formal class for jenjang
    const { data: defaultKelas } = await supabase
      .from('kelas')
      .select('id')
      .eq('jenjang', psb.jenjang_tujuan)
      .eq('jenis', 'FORMAL')
      .limit(1)
      .maybeSingle();

    const { data: newSantri, error: santriErr } = await supabase
      .from('santri')
      .insert({
        nis,
        nama_lengkap: psb.nama_calon,
        jenis_kelamin: psb.jenis_kelamin,
        tanggal_lahir: psb.tanggal_lahir,
        jenjang: psb.jenjang_tujuan,
        kelas_formal_id: defaultKelas?.id || null,
        kelas_mengaji: 'Jilid 1',
        kamar_asrama: psb.pilihan_mukim === 'MUKIM' ? 'Asrama Baru 01' : null,
        status_mukim: psb.pilihan_mukim,
        status_aktif: 'AKTIF',
        tahun_masuk: new Date().getFullYear(),
        wali_id: waliProfile?.id || null,
        nama_wali: psb.nama_wali,
        no_hp_wali: psb.no_hp_wali,
        alamat: psb.alamat,
      })
      .select('*')
      .single();

    if (santriErr) throw santriErr;

    const { data: updatedPsb, error: updErr } = await supabase
      .from('psb_pendaftaran')
      .update({
        status_verifikasi: 'DITERIMA',
        santri_id: newSantri.id,
        catatan_admin: parsed.data.catatan_admin || `Diterima sebagai santri aktif dengan NIS ${nis}.`,
        updated_at: new Date().toISOString(),
      })
      .eq('id', psb.id)
      .select('*')
      .single();

    if (updErr) throw updErr;

    return NextResponse.json({
      message: `Santri ${psb.nama_calon} berhasil diterima dengan NIS ${nis}.`,
      data: updatedPsb,
      santri: newSantri,
    });
  } catch (err) {
    console.error('Admin PSB POST error:', err);
    return NextResponse.json({ error: 'Gagal memproses aksi PSB.' }, { status: 500 });
  }
}
