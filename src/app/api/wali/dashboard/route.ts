import { NextRequest, NextResponse } from 'next/server';
import { requireApiRole } from '@/lib/auth/rbac';
import { createAdminClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const guard = await requireApiRole(['WALI', 'ADMIN']);
  if (!guard.ok) return guard.response;

  try {
    const supabase = createAdminClient();
    await supabase.rpc('evaluate_qris_visits');

    const { searchParams } = new URL(request.url);
    const selectedSantriId = searchParams.get('santri_id') || '';

    // Strictly query ONLY children linked to auth.uid() when role is WALI
    let childrenQ = supabase
      .from('santri')
      .select('*, kelas:kelas_formal_id(nama_kelas)')
      .order('jenjang');

    if (guard.ctx.profile.role === 'WALI') {
      childrenQ = childrenQ.eq('wali_id', guard.ctx.userId);
    }

    const { data: children, error: childErr } = await childrenQ;
    if (childErr) throw childErr;

    const childList = children || [];
    if (childList.length === 0) {
      return NextResponse.json({
        children: [],
        activeChild: null,
        tagihan: [],
        presensiSekolah: [],
        presensiMengaji: [],
        presensiIbadah: [],
        presensiTidur: [],
        kasus: [],
        izinPulang: [],
        eRapor: [],
        kunjungan: [],
        agenda: [],
        pengaturan: null,
      });
    }

    const activeChild =
      childList.find((c) => c.id === selectedSantriId) || childList[0];

    const [
      tagihanRes,
      sekolahRes,
      mengajiRes,
      ibadahRes,
      tidurRes,
      kasusRes,
      izinRes,
      raporRes,
      kunjunganRes,
      agendaRes,
      pengaturanRes,
    ] = await Promise.all([
      supabase.from('tagihan_spp').select('*, santri:santri_id(nis, nama_lengkap, jenjang, status_mukim, nama_wali)').eq('santri_id', activeChild.id).order('tahun', { ascending: false }).order('bulan', { ascending: false }),
      supabase.from('presensi_sekolah').select('*').eq('santri_id', activeChild.id).order('tanggal', { ascending: false }).limit(30),
      supabase.from('presensi_mengaji').select('*').eq('santri_id', activeChild.id).order('tanggal', { ascending: false }).limit(30),
      supabase.from('presensi_ibadah').select('*').eq('santri_id', activeChild.id).order('tanggal', { ascending: false }).limit(14),
      supabase.from('presensi_tidur').select('*').eq('santri_id', activeChild.id).order('tanggal', { ascending: false }).limit(14),
      supabase.from('kasus_santri').select('*').eq('santri_id', activeChild.id).order('tanggal', { ascending: false }),
      supabase.from('izin_pulang').select('*').eq('santri_id', activeChild.id).order('tanggal_keluar', { ascending: false }),
      supabase.from('e_rapor').select('*, santri:santri_id(nis, nama_lengkap, jenjang, nama_wali, kelas_mengaji, kelas:kelas_formal_id(nama_kelas))').eq('santri_id', activeChild.id).eq('status_publikasi', 'DITERBITKAN').order('updated_at', { ascending: false }),
      supabase.from('kunjungan_wali').select('*').eq('santri_id', activeChild.id).order('jam_masuk', { ascending: false }).limit(20),
      supabase.from('agenda_kegiatan').select('*').order('tanggal_mulai', { ascending: true }).limit(20),
      supabase.from('pengaturan_pesantren').select('*').eq('id', 1).single(),
    ]);

    const sekolahData = sekolahRes.data || [];
    const absenSummary = {
      sakit: sekolahData.filter((s) => s.status === 'SAKIT').length,
      izin: sekolahData.filter((s) => s.status === 'IZIN').length,
      alpa: sekolahData.filter((s) => s.status === 'ALPA').length,
    };

    const eRaporEnriched = (raporRes.data || []).map((r) => ({
      ...r,
      absen_summary: absenSummary,
    }));

    return NextResponse.json({
      children: childList,
      activeChild,
      tagihan: tagihanRes.data || [],
      presensiSekolah: sekolahData,
      presensiMengaji: mengajiRes.data || [],
      presensiIbadah: ibadahRes.data || [],
      presensiTidur: tidurRes.data || [],
      kasus: kasusRes.data || [],
      izinPulang: izinRes.data || [],
      eRapor: eRaporEnriched,
      kunjungan: kunjunganRes.data || [],
      agenda: agendaRes.data || [],
      pengaturan: pengaturanRes.data,
    });
  } catch (err) {
    console.error('Wali dashboard GET error:', err);
    return NextResponse.json({ error: 'Gagal memuat data pantauan wali.' }, { status: 500 });
  }
}
