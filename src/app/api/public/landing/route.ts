import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  try {
    const supabase = createAdminClient();
    const { searchParams } = new URL(request.url);
    const jenjang = searchParams.get('jenjang') || '';
    const tahunStr = searchParams.get('tahun');
    const tahun = tahunStr ? Number(tahunStr) : null;
    const search = searchParams.get('search') || '';
    const page = Math.max(1, Number(searchParams.get('page') || 1));
    const limit = Math.min(50, Math.max(1, Number(searchParams.get('limit') || 8)));
    const offset = (page - 1) * limit;

    const [profilRes, galeriRes, agendaRes, alumniRes, santriCountsRes] = await Promise.all([
      supabase.from('pengaturan_pesantren').select('*').eq('id', 1).single(),
      supabase
        .from('galeri_kegiatan')
        .select('id, judul, ringkasan, konten, gambar_url, kategori, tanggal_kegiatan')
        .eq('is_publik', true)
        .order('tanggal_kegiatan', { ascending: false })
        .limit(10),
      supabase
        .from('agenda_kegiatan')
        .select('id, judul, deskripsi, kategori, jenjang_target, tanggal_mulai, tanggal_selesai, lokasi, lampiran_url, lampiran_nama, lampiran_mime')
        .eq('is_publik', true)
        .order('tanggal_mulai', { ascending: true })
        .limit(12),
      supabase.rpc('get_public_alumni', {
        p_jenjang: jenjang || null,
        p_tahun: tahun && !Number.isNaN(tahun) ? tahun : null,
        p_search: search || null,
        p_limit: limit,
        p_offset: offset,
      }),
      supabase.from('santri').select('jenjang, status_aktif'),
    ]);

    const alumniRows = (alumniRes.data || []) as Array<{
      id: string;
      nama_lengkap: string;
      jenis_kelamin: string;
      jenjang_asal_alumni: string;
      tahun_keluar_lulus: number;
      total_count: number;
    }>;
    const totalAlumniFiltered = alumniRows.length > 0 ? Number(alumniRows[0].total_count) : 0;

    const counts = {
      aktif: { TK: 0, TPA: 0, SMP: 0, SMA: 0, total: 0 },
      alumni: { TK: 0, TPA: 0, SMP: 0, SMA: 0, total: 0 },
    };

    for (const row of santriCountsRes.data || []) {
      const j = row.jenjang as 'TK' | 'TPA' | 'SMP' | 'SMA';
      if (row.status_aktif === 'AKTIF' && counts.aktif[j] !== undefined) {
        counts.aktif[j] += 1;
        counts.aktif.total += 1;
      } else if (row.status_aktif === 'ALUMNI' && counts.alumni[j] !== undefined) {
        counts.alumni[j] += 1;
        counts.alumni.total += 1;
      }
    }

    return NextResponse.json({
      profil: profilRes.data,
      galeri: galeriRes.data || [],
      agenda: agendaRes.data || [],
      alumni: {
        data: alumniRows,
        total: totalAlumniFiltered,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(totalAlumniFiltered / limit)),
      },
      counts,
    });
  } catch (err) {
    console.error('Public landing API error:', err);
    return NextResponse.json(
      { error: 'Gagal memuat data publik pesantren.' },
      { status: 500 }
    );
  }
}
