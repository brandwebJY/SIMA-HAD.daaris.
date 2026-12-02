import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { requireApiRole } from '@/lib/auth/rbac';
import { createAdminClient } from '@/lib/supabase/server';

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_IMAGE_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

function matchesImageMagicBytes(buf: Buffer, mime: string): boolean {
  if (buf.length < 12) return false;
  if (mime === 'image/png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mime === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mime === 'image/webp') {
    return buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
  }
  return false;
}

export async function POST(request: NextRequest) {
  const guard = await requireApiRole(['ADMIN']);
  if (!guard.ok) return guard.response;

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    const folder = String(formData.get('folder') || 'galeri')
      .replace(/[^a-z0-9_-]/gi, '')
      .toLowerCase();

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'File gambar wajib dipilih.' }, { status: 400 });
    }

    const ext = ALLOWED_IMAGE_MIME[file.type];
    if (!ext) {
      return NextResponse.json(
        { error: 'Format gambar tidak diizinkan. Gunakan JPG, PNG, atau WEBP.' },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_BYTES) {
      return NextResponse.json({ error: 'Ukuran gambar maksimal 5 MB.' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    if (!matchesImageMagicBytes(buffer, file.type)) {
      return NextResponse.json(
        { error: 'Isi file tidak cocok dengan format gambar JPG/PNG/WEBP.' },
        { status: 400 }
      );
    }

    const safePath = `${folder || 'galeri'}/${crypto.randomUUID()}.${ext}`;
    const supabase = createAdminClient();
    const { error } = await supabase.storage
      .from('galeri-media')
      .upload(safePath, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (error) throw error;

    const { data: pub } = supabase.storage.from('galeri-media').getPublicUrl(safePath);

    return NextResponse.json({
      url: pub.publicUrl,
      path: safePath,
      fileName: file.name,
    });
  } catch (err) {
    console.error('Upload media error:', err);
    return NextResponse.json(
      { error: 'Gagal mengunggah gambar. Pastikan bucket galeri-media sudah ada di Supabase.' },
      { status: 500 }
    );
  }
}
