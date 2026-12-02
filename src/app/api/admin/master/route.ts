import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireApiRole } from '@/lib/auth/rbac';
import { createAdminClient } from '@/lib/supabase/server';
import { agendaCreateSchema, jadwalMengajarSchema, jenjangEnum } from '@/lib/validators/schemas';

export async function GET() {
  const guard = await requireApiRole(['ADMIN', 'GURU']);
  if (!guard.ok) return guard.response;

  try {
    const supabase = createAdminClient();
    const [kelasRes, tahunRes, profilRes, penggunaRes, liburRes, galeriRes, agendaRes, jadwalRes] =
      await Promise.all([
        supabase.from('kelas').select('*').order('jenjang').order('jenis').order('nama_kelas'),
        supabase.from('tahun_ajaran').select('*').order('nama', { ascending: false }),
        supabase.from('pengaturan_pesantren').select('*').eq('id', 1).single(),
        guard.ctx.profile.role === 'ADMIN'
          ? supabase.from('profiles').select('id, email, nama_lengkap, role, no_hp, nip_nik, created_at').order('created_at', { ascending: false })
          : supabase.from('profiles').select('id, nama_lengkap, role').in('role', ['ADMIN', 'GURU']),
        supabase.from('periode_libur').select('*').order('created_at', { ascending: false }),
        supabase.from('galeri_kegiatan').select('*').order('tanggal_kegiatan', { ascending: false }),
        supabase.from('agenda_kegiatan').select('*').order('tanggal_mulai', { ascending: true }),
        supabase
          .from('jadwal_mengajar')
          .select('*, guru:guru_id(nama_lengkap, email), kelas:kelas_id(nama_kelas, jenjang, jenis)')
          .order('hari')
          .order('jam_mulai'),
      ]);

    return NextResponse.json({
      kelas: kelasRes.data || [],
      tahunAjaran: tahunRes.data || [],
      pengaturan: profilRes.data,
      pengguna: penggunaRes.data || [],
      periodeLibur: liburRes.data || [],
      galeri: galeriRes.data || [],
      agenda: agendaRes.data || [],
      jadwalMengajar: jadwalRes.data || [],
    });
  } catch (err) {
    console.error('Admin master GET error:', err);
    return NextResponse.json({ error: 'Gagal memuat master data.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const guard = await requireApiRole(['ADMIN']);
  if (!guard.ok) return guard.response;

  try {
    const body = await request.json();
    const entity = body?.entity as string;
    const supabase = createAdminClient();

    if (entity === 'kelas') {
      const schema = z.object({
        nama_kelas: z.string().trim().min(2).max(60),
        jenjang: jenjangEnum,
        jenis: z.enum(['FORMAL', 'MENGAJI', 'ASRAMA']).default('FORMAL'),
        kapasitas: z.coerce.number().int().min(1).max(100).default(30),
      });
      const parsed = schema.safeParse(body.data);
      if (!parsed.success) return NextResponse.json({ error: 'Data kelas tidak valid.' }, { status: 400 });
      const { data, error } = await supabase.from('kelas').insert(parsed.data).select('*').single();
      if (error) throw error;
      return NextResponse.json({ data }, { status: 201 });
    }

    if (entity === 'tahun_ajaran') {
      const schema = z.object({
        nama: z.string().trim().min(4).max(20),
        semester: z.enum(['Ganjil', 'Genap']),
        is_aktif: z.boolean().default(false),
      });
      const parsed = schema.safeParse(body.data);
      if (!parsed.success) return NextResponse.json({ error: 'Data tahun ajaran tidak valid.' }, { status: 400 });
      if (parsed.data.is_aktif) {
        await supabase.from('tahun_ajaran').update({ is_aktif: false }).neq('nama', '');
      }
      const { data, error } = await supabase.from('tahun_ajaran').insert(parsed.data).select('*').single();
      if (error) throw error;
      return NextResponse.json({ data }, { status: 201 });
    }

    if (entity === 'agenda') {
      const parsed = agendaCreateSchema.safeParse(body.data);
      if (!parsed.success) return NextResponse.json({ error: 'Data agenda tidak valid.' }, { status: 400 });
      const { data, error } = await supabase
        .from('agenda_kegiatan')
        .insert({ ...parsed.data, dibuat_oleh: guard.ctx.userId })
        .select('*')
        .single();
      if (error) throw error;
      return NextResponse.json({ data }, { status: 201 });
    }

    if (entity === 'galeri') {
      const schema = z.object({
        judul: z.string().trim().min(3).max(150),
        ringkasan: z.string().trim().min(5).max(300),
        konten: z.string().trim().min(5).max(2000),
        gambar_url: z.string().url(),
        kategori: z.string().trim().min(2).max(60),
        tanggal_kegiatan: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      });
      const parsed = schema.safeParse(body.data);
      if (!parsed.success) return NextResponse.json({ error: 'Data galeri tidak valid.' }, { status: 400 });
      const { data, error } = await supabase
        .from('galeri_kegiatan')
        .insert({ ...parsed.data, is_publik: true, dibuat_oleh: guard.ctx.userId })
        .select('*')
        .single();
      if (error) throw error;
      return NextResponse.json({ data }, { status: 201 });
    }

    if (entity === 'periode_libur') {
      const schema = z.object({
        nama_libur: z.string().trim().min(3).max(120),
        tanggal_mulai: z.string().min(10),
        batas_kembali: z.string().min(10),
      });
      const parsed = schema.safeParse(body.data);
      if (!parsed.success) return NextResponse.json({ error: 'Data periode libur tidak valid.' }, { status: 400 });
      await supabase.from('periode_libur').update({ is_aktif: false }).eq('is_aktif', true);
      const { data, error } = await supabase
        .from('periode_libur')
        .insert({ ...parsed.data, is_aktif: true, created_by: guard.ctx.userId })
        .select('*')
        .single();
      if (error) throw error;
      return NextResponse.json({ data }, { status: 201 });
    }

    if (entity === 'pengaturan') {
      const schema = z.object({
        nama_pesantren: z.string().trim().min(3).max(150),
        nama_yayasan: z.string().trim().min(3).max(150),
        tagline: z.string().trim().min(5).max(300),
        alamat: z.string().trim().min(5).max(300),
        telepon: z.string().trim().min(5).max(40),
        whatsapp_admin: z.string().trim().min(8).max(20),
        email: z.string().email(),
        maps_embed_url: z.string().url(),
        maps_direct_url: z.string().url(),
        tahun_ajaran_aktif: z.string().trim().min(4).max(20),
        semester_aktif: z.enum(['Ganjil', 'Genap']),
        tahun_berdiri: z.coerce.number().int().min(1900).max(2100).optional(),
        ketua_yayasan: z.string().trim().max(150).optional(),
        pimpinan_pesantren: z.string().trim().max(150).optional(),
        logo_url: z.string().max(600).optional().nullable(),
        hero_typing_texts: z.array(z.string().trim().min(2).max(180)).max(10).optional(),
        hero_slides: z
          .array(
            z.object({
              titlePrefix: z.string().trim().min(1).max(120),
              titleGold: z.string().trim().max(80),
              subtitle: z.string().trim().max(350),
              image: z.string().min(5).max(600),
            })
          )
          .max(10)
          .optional(),
        landing_sections: z.record(z.string(), z.string().max(500)).optional(),
      });
      const parsed = schema.safeParse(body.data);
      if (!parsed.success) return NextResponse.json({ error: 'Data pengaturan tidak valid.' }, { status: 400 });
      const { data, error } = await supabase
        .from('pengaturan_pesantren')
        .update({ ...parsed.data, updated_at: new Date().toISOString() })
        .eq('id', 1)
        .select('*')
        .single();
      if (error) throw error;
      return NextResponse.json({ data });
    }

    if (entity === 'jadwal_mengajar') {
      const parsed = jadwalMengajarSchema.safeParse(body.data);
      if (!parsed.success) return NextResponse.json({ error: 'Data jadwal mengajar tidak valid.' }, { status: 400 });
      const { data, error } = await supabase
        .from('jadwal_mengajar')
        .insert(parsed.data)
        .select('*, guru:guru_id(nama_lengkap, email), kelas:kelas_id(nama_kelas, jenjang, jenis)')
        .single();
      if (error) throw error;
      return NextResponse.json({ data }, { status: 201 });
    }

    if (entity === 'user_role') {
      const schema = z.object({
        user_id: z.string().uuid(),
        role: z.enum(['ADMIN', 'GURU', 'WALI']),
      });
      const parsed = schema.safeParse(body.data);
      if (!parsed.success) return NextResponse.json({ error: 'Role tidak valid.' }, { status: 400 });
      const { data, error } = await supabase
        .from('profiles')
        .update({ role: parsed.data.role, updated_at: new Date().toISOString() })
        .eq('id', parsed.data.user_id)
        .select('id, email, nama_lengkap, role')
        .single();
      if (error) throw error;
      return NextResponse.json({ data });
    }

    return NextResponse.json({ error: 'Entity tidak dikenali.' }, { status: 400 });
  } catch (err) {
    console.error('Admin master POST error:', err);
    return NextResponse.json({ error: 'Gagal menyimpan master data.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const guard = await requireApiRole(['ADMIN']);
  if (!guard.ok) return guard.response;

  try {
    const { searchParams } = new URL(request.url);
    const entity = searchParams.get('entity');
    const id = searchParams.get('id');
    const allowedTables: Record<string, string> = {
      kelas: 'kelas',
      agenda: 'agenda_kegiatan',
      galeri: 'galeri_kegiatan',
      tahun_ajaran: 'tahun_ajaran',
      jadwal_mengajar: 'jadwal_mengajar',
    };
    const table = entity ? allowedTables[entity] : undefined;
    if (!table || !id) {
      return NextResponse.json({ error: 'Parameter hapus tidak valid.' }, { status: 400 });
    }
    const supabase = createAdminClient();
    const { error } = await supabase.from(table).delete().eq('id', id);
    if (error) throw error;
    return NextResponse.json({ message: 'Data berhasil dihapus.' });
  } catch (err) {
    console.error('Admin master DELETE error:', err);
    return NextResponse.json({ error: 'Gagal menghapus data.' }, { status: 500 });
  }
}
