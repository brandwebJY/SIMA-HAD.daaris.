import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { psbSubmitSchema } from '@/lib/validators/schemas';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const noReg = (searchParams.get('no_registrasi') || '').trim().toUpperCase();

    if (!noReg || noReg.length < 6) {
      return NextResponse.json(
        { error: 'Masukkan nomor registrasi yang valid (contoh: PSB-202612-001).' },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();
    // Return minimal safe fields only — no private phone/email/address
    const { data, error } = await supabase
      .from('psb_pendaftaran')
      .select('no_registrasi, nama_calon, jenjang_tujuan, pilihan_mukim, status_verifikasi, catatan_admin, created_at')
      .eq('no_registrasi', noReg)
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return NextResponse.json(
        { error: 'Nomor registrasi tidak ditemukan.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ data });
  } catch (err) {
    console.error('PSB status check error:', err);
    return NextResponse.json({ error: 'Gagal mengecek status pendaftaran.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = psbSubmitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validasi gagal', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();
    const { data: noReg, error: codeErr } = await supabase.rpc('generate_sequential_code', {
      p_prefix: 'PSB',
      p_table: 'psb_pendaftaran',
      p_column: 'no_registrasi',
    });

    if (codeErr || !noReg) {
      throw codeErr || new Error('Gagal membuat nomor registrasi');
    }

    const { data, error } = await supabase
      .from('psb_pendaftaran')
      .insert({
        no_registrasi: noReg,
        ...parsed.data,
        status_verifikasi: 'MENUNGGU',
      })
      .select('no_registrasi, nama_calon, jenjang_tujuan, pilihan_mukim, status_verifikasi, created_at')
      .single();

    if (error) throw error;

    return NextResponse.json(
      {
        message: 'Pendaftaran PSB berhasil dikirim.',
        data,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('PSB submit error:', err);
    return NextResponse.json(
      { error: 'Gagal menyimpan pendaftaran PSB.' },
      { status: 500 }
    );
  }
}
