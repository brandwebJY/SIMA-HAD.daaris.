import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireApiRole } from '@/lib/auth/rbac';
import { createAdminClient } from '@/lib/supabase/server';
import { izinPulangSchema } from '@/lib/validators/schemas';

export async function GET(request: NextRequest) {
  const guard = await requireApiRole(['ADMIN', 'GURU']);
  if (!guard.ok) return guard.response;

  try {
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || '').trim();
    const status = searchParams.get('status') || '';
    const page = Math.max(1, Number(searchParams.get('page') || 1));
    const limit = Math.min(100, Math.max(1, Number(searchParams.get('limit') || 10)));
    const offset = (page - 1) * limit;

    const supabase = createAdminClient();
    let query = supabase
      .from('izin_pulang')
      .select('*, santri:santri_id!inner(nis, nama_lengkap, jenjang, kamar_asrama, no_hp_wali)', {
        count: 'exact',
      });

    if (search) {
      query = query.or(
        `kode_izin.ilike.%${search}%,alasan.ilike.%${search}%,santri.nama_lengkap.ilike.%${search}%`
      );
    }
    if (status) query = query.eq('status', status);

    const { data, count, error } = await query
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) throw error;
    const total = count || 0;
    return NextResponse.json({
      data: data || [],
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) {
    console.error('Izin pulang GET error:', err);
    return NextResponse.json({ error: 'Gagal memuat data izin pulang.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const guard = await requireApiRole(['ADMIN']);
  if (!guard.ok) return guard.response;

  try {
    const body = await request.json();
    const parsed = izinPulangSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Data izin pulang tidak valid.' }, { status: 400 });
    }

    const supabase = createAdminClient();
    const { data: kodeIzin } = await supabase.rpc('generate_sequential_code', {
      p_prefix: 'IZN',
      p_table: 'izin_pulang',
      p_column: 'kode_izin',
    });

    const { data, error } = await supabase
      .from('izin_pulang')
      .insert({
        kode_izin: kodeIzin,
        ...parsed.data,
        status: 'IZIN_AKTIF',
        disetujui_oleh: guard.ctx.userId,
      })
      .select('*, santri:santri_id(nis, nama_lengkap, jenjang)')
      .single();

    if (error) throw error;
    return NextResponse.json({ data }, { status: 201 });
  } catch (err) {
    console.error('Izin pulang POST error:', err);
    return NextResponse.json({ error: 'Gagal mencatat izin pulang.' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const guard = await requireApiRole(['ADMIN']);
  if (!guard.ok) return guard.response;

  try {
    const body = await request.json();
    const parsed = z.object({ id: z.string().uuid() }).safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'ID izin tidak valid.' }, { status: 400 });
    }

    const supabase = createAdminClient();
    const { data: existing } = await supabase
      .from('izin_pulang')
      .select('*')
      .eq('id', parsed.data.id)
      .single();

    if (!existing) {
      return NextResponse.json({ error: 'Data izin tidak ditemukan.' }, { status: 404 });
    }

    const now = new Date();
    const batas = new Date(existing.batas_kembali);
    const statusBaru = now.getTime() > batas.getTime() ? 'TERLAMBAT' : 'SUDAH_KEMBALI';

    const { data, error } = await supabase
      .from('izin_pulang')
      .update({
        tanggal_kembali_aktual: now.toISOString(),
        status: statusBaru,
      })
      .eq('id', existing.id)
      .select('*, santri:santri_id(nis, nama_lengkap, jenjang)')
      .single();

    if (error) throw error;
    return NextResponse.json({ data });
  } catch (err) {
    console.error('Izin pulang PATCH error:', err);
    return NextResponse.json({ error: 'Gagal memvalidasi kepulangan.' }, { status: 500 });
  }
}
