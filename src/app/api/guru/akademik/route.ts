import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireApiRole } from '@/lib/auth/rbac';
import { createAdminClient } from '@/lib/supabase/server';
import {
  agendaCreateSchema,
  eRaporSaveSchema,
  kasusCreateSchema,
  kelasMengajiSchema,
  presensiIbadahSchema,
  presensiMengajiSchema,
  presensiSekolahSchema,
  presensiTidurSchema,
} from '@/lib/validators/schemas';
import { hitungPredikat, todayIsoJakarta } from '@/lib/utils';

export async function GET(request: NextRequest) {
  const guard = await requireApiRole(['GURU', 'ADMIN']);
  if (!guard.ok) return guard.response;

  try {
    const { searchParams } = new URL(request.url);
    const tanggal = searchParams.get('tanggal') || todayIsoJakarta();
    const jenjang = searchParams.get('jenjang') || '';
    const search = (searchParams.get('search') || '').trim();
    const page = Math.max(1, Number(searchParams.get('page') || 1));
    const limit = Math.min(100, Math.max(1, Number(searchParams.get('limit') || 20)));
    const offset = (page - 1) * limit;

    const supabase = createAdminClient();

    let santriQ = supabase
      .from('santri')
      .select('*, kelas:kelas_formal_id(nama_kelas)', { count: 'exact' })
      .eq('status_aktif', 'AKTIF');
    if (jenjang) santriQ = santriQ.eq('jenjang', jenjang);
    if (search) santriQ = santriQ.or(`nama_lengkap.ilike.%${search}%,nis.ilike.%${search}%`);

    const [
      santriRes,
      kelasRes,
      sekolahRes,
      mengajiRes,
      ibadahRes,
      tidurRes,
      kasusRes,
      raporRes,
      agendaRes,
      pengaturanRes,
      jadwalRes,
      allSantriDirRes,
      allAbsenRes,
    ] = await Promise.all([
      santriQ.order('jenjang').order('nama_lengkap').range(offset, offset + limit - 1),
      supabase.from('kelas').select('*').order('jenjang').order('jenis').order('nama_kelas'),
      supabase.from('presensi_sekolah').select('*, santri:santri_id(nis, nama_lengkap, jenjang)').eq('tanggal', tanggal).order('created_at', { ascending: false }),
      supabase.from('presensi_mengaji').select('*, santri:santri_id(nis, nama_lengkap, jenjang)').eq('tanggal', tanggal).order('created_at', { ascending: false }),
      supabase.from('presensi_ibadah').select('*, santri:santri_id(nis, nama_lengkap, jenjang)').eq('tanggal', tanggal),
      supabase.from('presensi_tidur').select('*, santri:santri_id(nis, nama_lengkap, kamar_asrama)').eq('tanggal', tanggal),
      supabase.from('kasus_santri').select('*, santri:santri_id(nis, nama_lengkap, jenjang)').order('tanggal', { ascending: false }).limit(30),
      supabase.from('e_rapor').select('*, santri:santri_id(nis, nama_lengkap, jenjang, nama_wali, kelas_mengaji, kelas:kelas_formal_id(nama_kelas))').order('updated_at', { ascending: false }).limit(50),
      supabase.from('agenda_kegiatan').select('*').order('tanggal_mulai', { ascending: true }).limit(30),
      supabase.from('pengaturan_pesantren').select('*').eq('id', 1).single(),
      supabase
        .from('jadwal_mengajar')
        .select('*, guru:guru_id(nama_lengkap, email), kelas:kelas_id(nama_kelas, jenjang, jenis)')
        .order('hari')
        .order('jam_mulai'),
      supabase
        .from('santri')
        .select('id, nis, nama_lengkap, jenis_kelamin, jenjang, kelas_formal_id, kelas_mengaji, kelas_mengaji_id, kamar_asrama, status_mukim, nama_wali, no_hp_wali, kelas:kelas_formal_id(nama_kelas)')
        .eq('status_aktif', 'AKTIF')
        .order('jenjang')
        .order('nama_lengkap'),
      supabase.from('presensi_sekolah').select('santri_id, status').in('status', ['SAKIT', 'IZIN', 'ALPA']),
    ]);

    const absenCountMap = new Map<string, { sakit: number; izin: number; alpa: number }>();
    for (const a of allAbsenRes.data || []) {
      const cur = absenCountMap.get(a.santri_id) || { sakit: 0, izin: 0, alpa: 0 };
      if (a.status === 'SAKIT') cur.sakit += 1;
      else if (a.status === 'IZIN') cur.izin += 1;
      else if (a.status === 'ALPA') cur.alpa += 1;
      absenCountMap.set(a.santri_id, cur);
    }

    const enrichedRapor = (raporRes.data || []).map((r) => ({
      ...r,
      absen_summary: absenCountMap.get(r.santri_id) || { sakit: 0, izin: 0, alpa: 0 },
    }));

    return NextResponse.json({
      currentUserId: guard.ctx.userId,
      santri: {
        data: santriRes.data || [],
        total: santriRes.count || 0,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil((santriRes.count || 0) / limit)),
      },
      allSantriDirectory: allSantriDirRes.data || [],
      kelas: kelasRes.data || [],
      jadwalMengajar: jadwalRes.data || [],
      presensiSekolah: sekolahRes.data || [],
      presensiMengaji: mengajiRes.data || [],
      presensiIbadah: ibadahRes.data || [],
      presensiTidur: tidurRes.data || [],
      kasus: kasusRes.data || [],
      eRapor: enrichedRapor,
      agenda: agendaRes.data || [],
      pengaturan: pengaturanRes.data,
    });
  } catch (err) {
    console.error('Guru akademik GET error:', err);
    return NextResponse.json({ error: 'Gagal memuat data akademik guru.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const guard = await requireApiRole(['GURU', 'ADMIN']);
  if (!guard.ok) return guard.response;

  try {
    const body = await request.json();
    const modul = body?.modul as string;
    const supabase = createAdminClient();

    if (modul === 'PRESENSI_SEKOLAH') {
      const parsed = presensiSekolahSchema.safeParse(body.data);
      if (!parsed.success) return NextResponse.json({ error: 'Payload presensi sekolah tidak valid.' }, { status: 400 });
      const rows = parsed.data.records.map((r) => ({
        santri_id: r.santri_id,
        tanggal: parsed.data.tanggal,
        jenjang: parsed.data.jenjang,
        kelas_id: parsed.data.kelas_id || null,
        mata_pelajaran: parsed.data.mata_pelajaran,
        status: r.status,
        keterangan: r.keterangan || null,
        dicatat_oleh: guard.ctx.userId,
      }));
      const { error } = await supabase
        .from('presensi_sekolah')
        .upsert(rows, { onConflict: 'santri_id,tanggal,mata_pelajaran' });
      if (error) throw error;
      return NextResponse.json({ message: 'Presensi sekolah berhasil disimpan.' });
    }

    if (modul === 'PRESENSI_MENGAJI') {
      const parsed = presensiMengajiSchema.safeParse(body.data);
      if (!parsed.success) return NextResponse.json({ error: 'Payload presensi mengaji tidak valid.' }, { status: 400 });
      const rows = parsed.data.records.map((r) => ({
        santri_id: r.santri_id,
        tanggal: parsed.data.tanggal,
        kategori: parsed.data.kategori,
        materi_jilid_kitab: parsed.data.materi_jilid_kitab,
        status: r.status,
        catatan: r.catatan || null,
        dicatat_oleh: guard.ctx.userId,
      }));
      const { error } = await supabase
        .from('presensi_mengaji')
        .upsert(rows, { onConflict: 'santri_id,tanggal,kategori' });
      if (error) throw error;
      return NextResponse.json({ message: 'Presensi mengaji berhasil disimpan.' });
    }

    if (modul === 'PRESENSI_IBADAH') {
      const parsed = presensiIbadahSchema.safeParse(body.data);
      if (!parsed.success) return NextResponse.json({ error: 'Payload mutabaah ibadah tidak valid.' }, { status: 400 });
      const rows = parsed.data.records.map((r) => ({
        ...r,
        tanggal: parsed.data.tanggal,
        dicatat_oleh: guard.ctx.userId,
      }));
      const { error } = await supabase
        .from('presensi_ibadah')
        .upsert(rows, { onConflict: 'santri_id,tanggal' });
      if (error) throw error;
      return NextResponse.json({ message: 'Mutabaah ibadah harian berhasil disimpan.' });
    }

    if (modul === 'PRESENSI_TIDUR') {
      const parsed = presensiTidurSchema.safeParse(body.data);
      if (!parsed.success) return NextResponse.json({ error: 'Payload absen tidur tidak valid.' }, { status: 400 });
      const rows = parsed.data.records.map((r) => ({
        ...r,
        tanggal: parsed.data.tanggal,
        dicatat_oleh: guard.ctx.userId,
      }));
      const { error } = await supabase
        .from('presensi_tidur')
        .upsert(rows, { onConflict: 'santri_id,tanggal' });
      if (error) throw error;
      return NextResponse.json({ message: 'Absen tidur malam asrama berhasil disimpan.' });
    }

    if (modul === 'KASUS_SANTRI') {
      const parsed = kasusCreateSchema.safeParse(body.data);
      if (!parsed.success) return NextResponse.json({ error: 'Payload kasus santri tidak valid.' }, { status: 400 });
      const { data: kodeKasus } = await supabase.rpc('generate_sequential_code', {
        p_prefix: 'KSS',
        p_table: 'kasus_santri',
        p_column: 'kode_kasus',
      });
      const { data, error } = await supabase
        .from('kasus_santri')
        .insert({
          kode_kasus: kodeKasus,
          ...parsed.data,
          dicatat_oleh: guard.ctx.userId,
        })
        .select('*, santri:santri_id(nis, nama_lengkap, jenjang)')
        .single();
      if (error) throw error;
      return NextResponse.json({ message: 'Catatan kedisiplinan disimpan.', data }, { status: 201 });
    }

    if (modul === 'E_RAPOR') {
      const parsed = eRaporSaveSchema.safeParse(body.data);
      if (!parsed.success) return NextResponse.json({ error: 'Data E-Rapor tidak valid.' }, { status: 400 });

      const mapelWithPredikat = parsed.data.nilai_mapel.map((m) => ({
        ...m,
        predikat: hitungPredikat(m.nilai),
      }));
      const totalNilai =
        mapelWithPredikat.reduce((acc, m) => acc + m.nilai, 0) + parsed.data.nilai_mengaji;
      const rataRata = Number((totalNilai / (mapelWithPredikat.length + 1)).toFixed(2));
      const predikatAkhir = hitungPredikat(rataRata);
      const predikatMengaji = hitungPredikat(parsed.data.nilai_mengaji);

      const { data: existing } = await supabase
        .from('e_rapor')
        .select('id, kode_rapor')
        .eq('santri_id', parsed.data.santri_id)
        .eq('tahun_ajaran', parsed.data.tahun_ajaran)
        .eq('semester', parsed.data.semester)
        .maybeSingle();

      const kodeRapor =
        existing?.kode_rapor ||
        (await supabase.rpc('generate_sequential_code', {
          p_prefix: 'RPR',
          p_table: 'e_rapor',
          p_column: 'kode_rapor',
        })).data;

      const { data, error } = await supabase
        .from('e_rapor')
        .upsert(
          {
            kode_rapor: kodeRapor,
            santri_id: parsed.data.santri_id,
            tahun_ajaran: parsed.data.tahun_ajaran,
            semester: parsed.data.semester,
            jenjang: parsed.data.jenjang,
            nilai_mapel: mapelWithPredikat,
            nilai_mengaji: parsed.data.nilai_mengaji,
            predikat_mengaji: predikatMengaji,
            capaian_hafalan: parsed.data.capaian_hafalan,
            nilai_sikap: parsed.data.nilai_sikap,
            catatan_wali_kelas: parsed.data.catatan_wali_kelas,
            rata_rata: rataRata,
            predikat_akhir: predikatAkhir,
            status_publikasi: parsed.data.status_publikasi,
            wali_kelas_id: guard.ctx.userId,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'santri_id,tahun_ajaran,semester' }
        )
        .select('*, santri:santri_id(nis, nama_lengkap, jenjang, nama_wali, kelas_mengaji)')
        .single();

      if (error) throw error;
      return NextResponse.json({ message: 'E-Rapor berhasil disimpan.', data });
    }

    if (modul === 'AGENDA_GURU') {
      const parsed = agendaCreateSchema.safeParse(body.data);
      if (!parsed.success) return NextResponse.json({ error: 'Data agenda tidak valid.' }, { status: 400 });
      const { data, error } = await supabase
        .from('agenda_kegiatan')
        .insert({
          ...parsed.data,
          kategori: parsed.data.kategori === 'LIBUR' ? 'KELAS' : parsed.data.kategori,
          dibuat_oleh: guard.ctx.userId,
        })
        .select('*')
        .single();
      if (error) throw error;
      return NextResponse.json({ message: 'Agenda kelas berhasil ditambahkan.', data }, { status: 201 });
    }

    if (modul === 'KELAS_MENGAJI_CREATE') {
      const parsed = kelasMengajiSchema.safeParse(body.data);
      if (!parsed.success) return NextResponse.json({ error: 'Data kelas mengaji tidak valid.' }, { status: 400 });
      const { data, error } = await supabase
        .from('kelas')
        .insert({
          nama_kelas: parsed.data.nama_kelas,
          jenjang: parsed.data.jenjang,
          jenis: 'MENGAJI',
          kapasitas: parsed.data.kapasitas,
          wali_kelas_id: guard.ctx.userId,
        })
        .select('*')
        .single();
      if (error) throw error;
      return NextResponse.json({ message: 'Kelas mengaji berhasil dibuat.', data }, { status: 201 });
    }

    if (modul === 'KELAS_MENGAJI_DELETE') {
      const parsed = z.object({ id: z.string().uuid() }).safeParse(body.data);
      if (!parsed.success) return NextResponse.json({ error: 'ID kelas tidak valid.' }, { status: 400 });
      // Strictly allow deleting ONLY jenis = 'MENGAJI' from Guru endpoint
      const { error } = await supabase
        .from('kelas')
        .delete()
        .eq('id', parsed.data.id)
        .eq('jenis', 'MENGAJI');
      if (error) throw error;
      return NextResponse.json({ message: 'Kelas mengaji berhasil dihapus.' });
    }

    if (modul === 'ASSIGN_SANTRI_MENGAJI') {
      const parsed = z
        .object({
          santri_id: z.string().uuid(),
          kelas_mengaji_id: z.string().uuid().optional().nullable(),
          kelas_mengaji: z.string().trim().min(1).max(80),
        })
        .safeParse(body.data);
      if (!parsed.success) return NextResponse.json({ error: 'Data penempatan mengaji tidak valid.' }, { status: 400 });
      const { data, error } = await supabase
        .from('santri')
        .update({
          kelas_mengaji_id: parsed.data.kelas_mengaji_id || null,
          kelas_mengaji: parsed.data.kelas_mengaji,
          updated_at: new Date().toISOString(),
        })
        .eq('id', parsed.data.santri_id)
        .select('id, nama_lengkap, kelas_mengaji, kelas_mengaji_id')
        .single();
      if (error) throw error;
      return NextResponse.json({ message: 'Kelas mengaji santri diperbarui.', data });
    }

    return NextResponse.json({ error: 'Modul guru tidak dikenali.' }, { status: 400 });
  } catch (err) {
    console.error('Guru akademik POST error:', err);
    return NextResponse.json({ error: 'Gagal menyimpan data akademik.' }, { status: 500 });
  }
}
