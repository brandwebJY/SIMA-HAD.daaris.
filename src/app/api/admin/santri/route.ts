import { NextRequest, NextResponse } from 'next/server';
import { requireApiRole } from '@/lib/auth/rbac';
import { createAdminClient } from '@/lib/supabase/server';
import { santriCreateSchema } from '@/lib/validators/schemas';

export async function GET(request: NextRequest) {
  const guard = await requireApiRole(['ADMIN', 'GURU']);
  if (!guard.ok) return guard.response;

  try {
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || '').trim();
    const jenjang = searchParams.get('jenjang') || '';
    const statusAktif = searchParams.get('status_aktif') || '';
    const statusMukim = searchParams.get('status_mukim') || '';
    const tahunLulus = searchParams.get('tahun_keluar_lulus') || '';
    const page = Math.max(1, Number(searchParams.get('page') || 1));
    const limit = Math.min(100, Math.max(1, Number(searchParams.get('limit') || 10)));
    const offset = (page - 1) * limit;

    const supabase = createAdminClient();
    let query = supabase
      .from('santri')
      .select('*, kelas:kelas_formal_id(nama_kelas)', { count: 'exact' });

    if (search) {
      query = query.or(`nama_lengkap.ilike.%${search}%,nis.ilike.%${search}%,nama_wali.ilike.%${search}%`);
    }
    if (jenjang) query = query.eq('jenjang', jenjang);
    if (statusAktif) query = query.eq('status_aktif', statusAktif);
    if (statusMukim) query = query.eq('status_mukim', statusMukim);
    if (tahunLulus) query = query.eq('tahun_keluar_lulus', Number(tahunLulus));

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
    console.error('Santri GET error:', err);
    return NextResponse.json({ error: 'Gagal memuat data santri.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const guard = await requireApiRole(['ADMIN']);
  if (!guard.ok) return guard.response;

  try {
    const body = await request.json();
    const parsed = santriCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Data santri tidak valid.', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();
    const { data: nis, error: nisErr } = await supabase.rpc('generate_sequential_code', {
      p_prefix: 'NIS',
      p_table: 'santri',
      p_column: 'nis',
    });
    if (nisErr || !nis) throw nisErr || new Error('Gagal generate NIS');

    const payload = { ...parsed.data };
    if (payload.status_aktif === 'ALUMNI') {
      payload.jenjang_asal_alumni = payload.jenjang_asal_alumni || payload.jenjang;
      payload.tahun_keluar_lulus = payload.tahun_keluar_lulus || new Date().getFullYear();
    }

    const { data, error } = await supabase
      .from('santri')
      .insert({ nis, ...payload })
      .select('*')
      .single();

    if (error) throw error;
    return NextResponse.json({ data }, { status: 201 });
  } catch (err) {
    console.error('Santri POST error:', err);
    return NextResponse.json({ error: 'Gagal menambahkan santri.' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const guard = await requireApiRole(['ADMIN']);
  if (!guard.ok) return guard.response;

  try {
    const body = await request.json();
    const { id, ...rest } = body as { id?: string; [k: string]: unknown };
    if (!id) {
      return NextResponse.json({ error: 'ID santri wajib diisi.' }, { status: 400 });
    }

    const parsed = santriCreateSchema.partial().safeParse(rest);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Data pembaruan tidak valid.', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();
    const { data: existing } = await supabase.from('santri').select('*').eq('id', id).single();
    if (!existing) {
      return NextResponse.json({ error: 'Santri tidak ditemukan.' }, { status: 404 });
    }

    const updatePayload = { ...parsed.data, updated_at: new Date().toISOString() };
    // Auto-record alumni origin & graduation year when transitioned to ALUMNI or KELUAR
    if (updatePayload.status_aktif === 'ALUMNI' || updatePayload.status_aktif === 'KELUAR') {
      updatePayload.jenjang_asal_alumni =
        updatePayload.jenjang_asal_alumni || existing.jenjang_asal_alumni || existing.jenjang;
      updatePayload.tahun_keluar_lulus =
        updatePayload.tahun_keluar_lulus || existing.tahun_keluar_lulus || new Date().getFullYear();
    }

    const { data, error } = await supabase
      .from('santri')
      .update(updatePayload)
      .eq('id', id)
      .select('*')
      .single();

    if (error) throw error;
    return NextResponse.json({ data });
  } catch (err) {
    console.error('Santri PATCH error:', err);
    return NextResponse.json({ error: 'Gagal memperbarui santri.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const guard = await requireApiRole(['ADMIN']);
  if (!guard.ok) return guard.response;

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'ID santri wajib diisi.' }, { status: 400 });
    }

    const supabase = createAdminClient();
    const { error } = await supabase.from('santri').delete().eq('id', id);
    if (error) throw error;
    return NextResponse.json({ message: 'Data santri dihapus.' });
  } catch (err) {
    console.error('Santri DELETE error:', err);
    return NextResponse.json({ error: 'Gagal menghapus santri.' }, { status: 500 });
  }
}
