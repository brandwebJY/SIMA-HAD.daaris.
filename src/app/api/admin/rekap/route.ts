import { NextRequest, NextResponse } from 'next/server';
import { requireApiRole } from '@/lib/auth/rbac';
import { createAdminClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const guard = await requireApiRole(['ADMIN']);
  if (!guard.ok) return guard.response;

  try {
    const { searchParams } = new URL(request.url);
    const modul = searchParams.get('modul') || 'sekolah';
    const jenjang = searchParams.get('jenjang') || '';
    const bulan = searchParams.get('bulan') || '';
    const tahun = searchParams.get('tahun') || String(new Date().getFullYear());
    const search = (searchParams.get('search') || '').trim();
    const page = Math.max(1, Number(searchParams.get('page') || 1));
    const limit = Math.min(200, Math.max(1, Number(searchParams.get('limit') || 25)));
    const offset = (page - 1) * limit;

    const supabase = createAdminClient();

    const startDate =
      bulan && tahun
        ? `${tahun}-${String(bulan).padStart(2, '0')}-01`
        : `${tahun}-01-01`;
    const endMonth = bulan ? Number(bulan) : 12;
    const lastDay = new Date(Number(tahun), endMonth, 0).getDate();
    const endDate = `${tahun}-${String(endMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

    if (modul === 'sekolah') {
      let q = supabase
        .from('presensi_sekolah')
        .select('*, santri:santri_id!inner(nis, nama_lengkap, jenjang)', { count: 'exact' })
        .gte('tanggal', startDate)
        .lte('tanggal', endDate);
      if (jenjang) q = q.eq('jenjang', jenjang);
      if (search) q = q.ilike('santri.nama_lengkap', `%${search}%`);
      const { data, count, error } = await q.order('tanggal', { ascending: false }).range(offset, offset + limit - 1);
      if (error) throw error;
      return NextResponse.json({ data: data || [], total: count || 0, page, limit, totalPages: Math.max(1, Math.ceil((count || 0) / limit)) });
    }

    if (modul === 'mengaji') {
      let q = supabase
        .from('presensi_mengaji')
        .select('*, santri:santri_id!inner(nis, nama_lengkap, jenjang)', { count: 'exact' })
        .gte('tanggal', startDate)
        .lte('tanggal', endDate);
      if (jenjang) q = q.eq('santri.jenjang', jenjang);
      if (search) q = q.ilike('santri.nama_lengkap', `%${search}%`);
      const { data, count, error } = await q.order('tanggal', { ascending: false }).range(offset, offset + limit - 1);
      if (error) throw error;
      return NextResponse.json({ data: data || [], total: count || 0, page, limit, totalPages: Math.max(1, Math.ceil((count || 0) / limit)) });
    }

    if (modul === 'ibadah') {
      let q = supabase
        .from('presensi_ibadah')
        .select('*, santri:santri_id!inner(nis, nama_lengkap, jenjang)', { count: 'exact' })
        .gte('tanggal', startDate)
        .lte('tanggal', endDate);
      if (jenjang) q = q.eq('santri.jenjang', jenjang);
      if (search) q = q.ilike('santri.nama_lengkap', `%${search}%`);
      const { data, count, error } = await q.order('tanggal', { ascending: false }).range(offset, offset + limit - 1);
      if (error) throw error;
      return NextResponse.json({ data: data || [], total: count || 0, page, limit, totalPages: Math.max(1, Math.ceil((count || 0) / limit)) });
    }

    if (modul === 'tidur') {
      let q = supabase
        .from('presensi_tidur')
        .select('*, santri:santri_id!inner(nis, nama_lengkap, jenjang)', { count: 'exact' })
        .gte('tanggal', startDate)
        .lte('tanggal', endDate);
      if (jenjang) q = q.eq('santri.jenjang', jenjang);
      if (search) q = q.ilike('santri.nama_lengkap', `%${search}%`);
      const { data, count, error } = await q.order('tanggal', { ascending: false }).range(offset, offset + limit - 1);
      if (error) throw error;
      return NextResponse.json({ data: data || [], total: count || 0, page, limit, totalPages: Math.max(1, Math.ceil((count || 0) / limit)) });
    }

    if (modul === 'kunjungan') {
      let q = supabase
        .from('kunjungan_wali')
        .select('*, santri:santri_id!inner(nis, nama_lengkap, jenjang)', { count: 'exact' })
        .gte('jam_masuk', `${startDate}T00:00:00Z`)
        .lte('jam_masuk', `${endDate}T23:59:59Z`);
      if (jenjang) q = q.eq('santri.jenjang', jenjang);
      if (search) q = q.ilike('santri.nama_lengkap', `%${search}%`);
      const { data, count, error } = await q.order('jam_masuk', { ascending: false }).range(offset, offset + limit - 1);
      if (error) throw error;
      return NextResponse.json({ data: data || [], total: count || 0, page, limit, totalPages: Math.max(1, Math.ceil((count || 0) / limit)) });
    }

    if (modul === 'kedatangan_libur') {
      let q = supabase
        .from('kedatangan_libur')
        .select('*, santri:santri_id!inner(nis, nama_lengkap, jenjang), periode:periode_libur_id(nama_libur)', { count: 'exact' })
        .gte('waktu_datang', `${startDate}T00:00:00Z`)
        .lte('waktu_datang', `${endDate}T23:59:59Z`);
      if (jenjang) q = q.eq('santri.jenjang', jenjang);
      if (search) q = q.ilike('santri.nama_lengkap', `%${search}%`);
      const { data, count, error } = await q.order('waktu_datang', { ascending: false }).range(offset, offset + limit - 1);
      if (error) throw error;
      return NextResponse.json({ data: data || [], total: count || 0, page, limit, totalPages: Math.max(1, Math.ceil((count || 0) / limit)) });
    }

    if (modul === 'keuangan') {
      let q = supabase
        .from('tagihan_spp')
        .select('*, santri:santri_id!inner(nis, nama_lengkap, jenjang)', { count: 'exact' })
        .eq('tahun', Number(tahun));
      if (bulan) q = q.eq('bulan', Number(bulan));
      if (jenjang) q = q.eq('santri.jenjang', jenjang);
      if (search) q = q.ilike('santri.nama_lengkap', `%${search}%`);
      const { data, count, error } = await q.order('created_at', { ascending: false }).range(offset, offset + limit - 1);
      if (error) throw error;
      return NextResponse.json({ data: data || [], total: count || 0, page, limit, totalPages: Math.max(1, Math.ceil((count || 0) / limit)) });
    }

    if (modul === 'kasus') {
      let q = supabase
        .from('kasus_santri')
        .select('*, santri:santri_id!inner(nis, nama_lengkap, jenjang)', { count: 'exact' })
        .gte('tanggal', startDate)
        .lte('tanggal', endDate);
      if (jenjang) q = q.eq('santri.jenjang', jenjang);
      if (search) q = q.ilike('santri.nama_lengkap', `%${search}%`);
      const { data, count, error } = await q.order('tanggal', { ascending: false }).range(offset, offset + limit - 1);
      if (error) throw error;
      return NextResponse.json({ data: data || [], total: count || 0, page, limit, totalPages: Math.max(1, Math.ceil((count || 0) / limit)) });
    }

    if (modul === 'alumni') {
      let q = supabase
        .from('santri')
        .select('*', { count: 'exact' })
        .eq('status_aktif', 'ALUMNI');
      if (jenjang) q = q.eq('jenjang_asal_alumni', jenjang);
      if (tahun) q = q.eq('tahun_keluar_lulus', Number(tahun));
      if (search) q = q.ilike('nama_lengkap', `%${search}%`);
      const { data, count, error } = await q.order('tahun_keluar_lulus', { ascending: false }).range(offset, offset + limit - 1);
      if (error) throw error;
      return NextResponse.json({ data: data || [], total: count || 0, page, limit, totalPages: Math.max(1, Math.ceil((count || 0) / limit)) });
    }

    return NextResponse.json({ error: 'Modul rekap tidak valid.' }, { status: 400 });
  } catch (err) {
    console.error('Admin rekap error:', err);
    return NextResponse.json({ error: 'Gagal memuat rekapitulasi.' }, { status: 500 });
  }
}
