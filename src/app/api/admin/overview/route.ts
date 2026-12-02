import { NextResponse } from 'next/server';
import { requireApiRole } from '@/lib/auth/rbac';
import { createAdminClient } from '@/lib/supabase/server';
import { todayIsoJakarta } from '@/lib/utils';

export async function GET() {
  const guard = await requireApiRole(['ADMIN']);
  if (!guard.ok) return guard.response;

  try {
    const supabase = createAdminClient();
    const today = todayIsoJakarta();

    // Server-side update for overdue QRIS visits & 10-minute counters
    await supabase.rpc('evaluate_qris_visits');

    const [
      santriRes,
      presensiTodayRes,
      tagihanRes,
      psbPendingRes,
      kunjunganLewatRes,
      kedatanganTerlambatRes,
      izinAktifRes,
    ] = await Promise.all([
      supabase.from('santri').select('jenjang, status_aktif, jenjang_asal_alumni, tahun_keluar_lulus, status_mukim'),
      supabase.from('presensi_sekolah').select('status').eq('tanggal', today),
      supabase.from('tagihan_spp').select('nominal, status, bulan, tahun, tanggal_bayar'),
      supabase.from('psb_pendaftaran').select('id', { count: 'exact', head: true }).eq('status_verifikasi', 'MENUNGGU'),
      supabase
        .from('kunjungan_wali')
        .select('*, santri:santri_id(nis, nama_lengkap, jenjang, kamar_asrama, no_hp_wali, nama_wali)')
        .in('status', ['SEDANG_BERKUNJUNG', 'MENJELANG_BATAS', 'LEWAT_BATAS'])
        .order('jam_masuk', { ascending: true }),
      supabase
        .from('kedatangan_libur')
        .select('*, santri:santri_id(nis, nama_lengkap, jenjang)')
        .eq('status', 'TERLAMBAT')
        .order('waktu_datang', { ascending: false })
        .limit(10),
      supabase.from('izin_pulang').select('id', { count: 'exact', head: true }).eq('status', 'IZIN_AKTIF'),
    ]);

    const perJenjang = { TK: 0, TPA: 0, SMP: 0, SMA: 0 };
    const alumniSummary: Record<string, number> = {};
    let totalAktif = 0;
    let totalMukim = 0;
    let totalAlumni = 0;

    for (const s of santriRes.data || []) {
      if (s.status_aktif === 'AKTIF') {
        totalAktif += 1;
        if (s.status_mukim === 'MUKIM') totalMukim += 1;
        if (s.jenjang in perJenjang) {
          perJenjang[s.jenjang as keyof typeof perJenjang] += 1;
        }
      } else if (s.status_aktif === 'ALUMNI') {
        totalAlumni += 1;
        const key = `${s.jenjang_asal_alumni || s.jenjang} (${s.tahun_keluar_lulus || '-'})`;
        alumniSummary[key] = (alumniSummary[key] || 0) + 1;
      }
    }

    const hadirStats = { HADIR: 0, SAKIT: 0, IZIN: 0, ALPA: 0 };
    for (const p of presensiTodayRes.data || []) {
      if (p.status in hadirStats) {
        hadirStats[p.status as keyof typeof hadirStats] += 1;
      }
    }

    let pemasukanSpp = 0;
    let piutangSpp = 0;
    const pemasukanPerBulan: Record<string, number> = {};
    for (const t of tagihanRes.data || []) {
      if (t.status === 'LUNAS') {
        pemasukanSpp += Number(t.nominal);
        const key = `${t.bulan || 12}/${t.tahun}`;
        pemasukanPerBulan[key] = (pemasukanPerBulan[key] || 0) + Number(t.nominal);
      } else {
        piutangSpp += Number(t.nominal);
      }
    }

    return NextResponse.json({
      stats: {
        totalAktif,
        totalMukim,
        totalAlumni,
        perJenjang,
        hadirStats,
        pemasukanSpp,
        piutangSpp,
        psbMenunggu: psbPendingRes.count || 0,
        izinAktif: izinAktifRes.count || 0,
      },
      alumniSummary: Object.entries(alumniSummary).map(([label, jumlah]) => ({ label, jumlah })),
      pemasukanPerBulan: Object.entries(pemasukanPerBulan).map(([bulan, total]) => ({ bulan, total })),
      kunjunganAktif: kunjunganLewatRes.data || [],
      kedatanganTerlambat: kedatanganTerlambatRes.data || [],
    });
  } catch (err) {
    console.error('Admin overview error:', err);
    return NextResponse.json({ error: 'Gagal memuat statistik admin.' }, { status: 500 });
  }
}
