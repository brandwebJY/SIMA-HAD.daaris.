import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';

const MAX_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_MIME_EXT: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
};

function matchesMagicBytes(buf: Buffer, mime: string): boolean {
  if (buf.length < 4) return false;
  if (mime === 'application/pdf') {
    return buf.subarray(0, 4).toString('ascii') === '%PDF';
  }
  if (mime === 'image/png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mime === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  return false;
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file');
    const docType = String(formData.get('docType') || 'berkas').replace(/[^a-z_]/gi, '').toLowerCase();

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Berkas wajib dilampirkan.' }, { status: 400 });
    }

    const ext = ALLOWED_MIME_EXT[file.type];
    if (!ext) {
      return NextResponse.json(
        { error: 'Format file tidak diizinkan. Hanya PDF, JPG, atau PNG.' },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: 'Ukuran berkas maksimal 2 MB.' },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (!matchesMagicBytes(buffer, file.type)) {
      return NextResponse.json(
        { error: 'Isi berkas tidak sesuai dengan tipe file (PDF/JPG/PNG).' },
        { status: 400 }
      );
    }

    const safePath = `psb/${docType}/${crypto.randomUUID()}.${ext}`;
    const supabase = createAdminClient();
    const { error } = await supabase.storage
      .from('psb-documents')
      .upload(safePath, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (error) throw error;

    return NextResponse.json({
      path: safePath,
      fileName: file.name,
      size: file.size,
      mime: file.type,
    });
  } catch (err) {
    console.error('PSB upload error:', err);
    return NextResponse.json(
      { error: 'Gagal mengunggah berkas ke server.' },
      { status: 500 }
    );
  }
}
