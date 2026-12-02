import { NextRequest, NextResponse } from 'next/server';
import { requireApiRole } from '@/lib/auth/rbac';
import { createAdminClient } from '@/lib/supabase/server';
import { kasCreateSchema, tagihanGenerateSchema } from '@/lib/validators/schemas';
import { NAMA_BULAN } from '@/lib/utils';

export async function GET(request: NextRequest) {
  const guard = await requireApiRole(['ADMIN']);
  if (!guard.ok) return guard.response;

  try {
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || '').trim();
    const status = searchParams.get('status') || '';
    const jenjang = searchParams.get('jenjang') || '';
    const bulan = searchParams.get('bulan') || '';
    const tahun = searchParams.get('tahun') || '';
    const page = Math.max(1, Number(searchParams.get('page') || 1));
    const limit = Math.min(100, Math.max(1, Number(searchParams.get('limit') || 10)));
    const offset = (page - 1) * limit;

    const supabase = createAdminClient();
    let tagihanQuery = supabase
      .from('tagihan_spp')
      .select(
        '*, santri:santri_id!inner(nis, nama_lengkap, jenjang, status_mukim, nama_wali)',
        { count: 'exact' }
      );

    if (search) {
      tagihanQuery = tagihanQuery.or(
        `kode_tagihan.ilike.%${search}%,judul_tagihan.ilike.%${search}%,santri.nama_lengkap.ilike.%${search}%,santri.nis.ilike.%${search}%`
      );
    }
    if (status) tagihanQuery = tagihanQuery.eq('status', status);
    if (jenjang) tagihanQuery = tagihanQuery.eq('santri.jenjang', jenjang);
    if (bulan) tagihanQuery = tagihanQuery.eq('bulan', Number(bulan));
    if (tahun) tagihanQuery = tagihanQuery.eq('tahun', Number(tahun));

    const [tagihanRes, kasRes] = await Promise.all([
      tagihanQuery
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1),
      supabase
        .from('kas_pesantren')
        .select('*')
        .order('tanggal', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(50),
    ]);

    if (tagihanRes.error) throw tagihanRes.error;
    if (kasRes.error) throw kasRes.error;

    const total = tagihanRes.count || 0;
    return NextResponse.json({
      tagihan: {
        data: tagihanRes.data || [],
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      kas: kasRes.data || [],
    });
  } catch (err) {
    console.error('Admin keuangan GET error:', err);
    return NextResponse.json({ error: 'Gagal memuat data keuangan.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const guard = await requireApiRole(['ADMIN']);
  if (!guard.ok) return guard.response;

  try {
    const body = await request.json();
    const action = body?.action as string;
    const supabase = createAdminClient();

    if (action === 'GENERATE_TAGIHAN') {
      const parsed = tagihanGenerateSchema.safeParse(body.data);
      if (!parsed.success) {
        return NextResponse.json(
          { error: 'Data tagihan tidak valid.', details: parsed.error.flatten().fieldErrors },
          { status: 400 }
        );
      }

      const d = parsed.data;
      let targetQuery = supabase
        .from('santri')
        .select('id, nama_lengkap, jenjang, status_mukim')
        .eq('status_aktif', 'AKTIF');

      if (d.mode === 'INDIVIDU' && d.santri_id) {
        targetQuery = targetQuery.eq('id', d.santri_id);
      } else if (d.jenjang) {
        targetQuery = targetQuery.eq('jenjang', d.jenjang);
      }

      const { data: targets, error: targetErr } = await targetQuery;
      if (targetErr) throw targetErr;
      if (!targets || targets.length === 0) {
        return NextResponse.json({ error: 'Tidak ada santri aktif yang sesuai target.' }, { status: 404 });
      }

      const namaBulan = NAMA_BULAN[d.bulan - 1] || String(d.bulan);
      let createdCount = 0;

      for (const s of targets) {
        // 1. SPP Bulanan
        const { data: kodeSpp } = await supabase.rpc('generate_sequential_code', {
          p_prefix: 'INV',
          p_table: 'tagihan_spp',
          p_column: 'kode_tagihan',
        });
        await supabase.from('tagihan_spp').insert({
          kode_tagihan: kodeSpp,
          santri_id: s.id,
          jenis_tagihan: 'SPP',
          judul_tagihan: `SPP Bulanan ${namaBulan} ${d.tahun} (${s.jenjang})`,
          bulan: d.bulan,
          tahun: d.tahun,
          nominal: d.nominal_spp,
          status: 'BELUM_BAYAR',
          created_by: guard.ctx.userId,
        });
        createdCount += 1;

        // 2. Uang Makan Asrama ONLY for MUKIM santri
        if (s.status_mukim === 'MUKIM' && d.nominal_makan > 0) {
          const { data: kodeMakan } = await supabase.rpc('generate_sequential_code', {
            p_prefix: 'INV',
            p_table: 'tagihan_spp',
            p_column: 'kode_tagihan',
          });
          await supabase.from('tagihan_spp').insert({
            kode_tagihan: kodeMakan,
            santri_id: s.id,
            jenis_tagihan: 'UANG_MAKAN',
            judul_tagihan: `Uang Makan Asrama ${namaBulan} ${d.tahun}`,
            bulan: d.bulan,
            tahun: d.tahun,
            nominal: d.nominal_makan,
            status: 'BELUM_BAYAR',
            created_by: guard.ctx.userId,
          });
          createdCount += 1;
        }

        // 3. Optional Seragam / Uang Gedung
        if (d.jenis_tambahan && d.nominal_tambahan > 0) {
          const { data: kodeExtra } = await supabase.rpc('generate_sequential_code', {
            p_prefix: 'INV',
            p_table: 'tagihan_spp',
            p_column: 'kode_tagihan',
          });
          await supabase.from('tagihan_spp').insert({
            kode_tagihan: kodeExtra,
            santri_id: s.id,
            jenis_tagihan: d.jenis_tambahan,
            judul_tagihan: `${d.jenis_tambahan.replace('_', ' ')} ${namaBulan} ${d.tahun}`,
            bulan: d.bulan,
            tahun: d.tahun,
            nominal: d.nominal_tambahan,
            status: 'BELUM_BAYAR',
            created_by: guard.ctx.userId,
          });
          createdCount += 1;
        }
      }

      return NextResponse.json(
        { message: `${createdCount} tagihan berhasil diterbitkan.`, createdCount },
        { status: 201 }
      );
    }

    if (action === 'CATAT_KAS') {
      const parsed = kasCreateSchema.safeParse(body.data);
      if (!parsed.success) {
        return NextResponse.json({ error: 'Data kas tidak valid.' }, { status: 400 });
      }
      const { data: kodeKas } = await supabase.rpc('generate_sequential_code', {
        p_prefix: 'KAS',
        p_table: 'kas_pesantren',
        p_column: 'kode_transaksi',
      });
      const { data, error } = await supabase
        .from('kas_pesantren')
        .insert({
          kode_transaksi: kodeKas,
          ...parsed.data,
          dibuat_oleh: guard.ctx.userId,
        })
        .select('*')
        .single();
      if (error) throw error;
      return NextResponse.json({ data }, { status: 201 });
    }

    return NextResponse.json({ error: 'Aksi keuangan tidak dikenali.' }, { status: 400 });
  } catch (err) {
    console.error('Admin keuangan POST error:', err);
    return NextResponse.json({ error: 'Gagal memproses data keuangan.' }, { status: 500 });
  }
}
