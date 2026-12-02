import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { requireApiRole } from '@/lib/auth/rbac';
import { createAdminClient } from '@/lib/supabase/server';

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB

// Whitelist dokumen agenda yang aman (blokir exe/html/svg/js)
const ALLOWED_DOCS: Record<string, string> = {
  'application/pdf': 'pdf',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.ms-excel': 'xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'application/vnd.ms-powerpoint': 'ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
  'image/jpeg': 'jpg',
  'image/png': 'png',
};

const ALLOWED_EXT_FALLBACK: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
};

export async function POST(request: NextRequest) {
  const guard = await requireApiRole(['ADMIN', 'GURU']);
  if (!guard.ok) return guard.response;

  try {
    const formData = await request.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Berkas lampiran wajib dipilih.' }, { status: 400 });
    }

    const fileExtRaw = (file.name.split('.').pop() || '').toLowerCase();
    let mime = file.type;
    let ext = ALLOWED_DOCS[mime];

    // Beberapa browser mengirim application/octet-stream untuk .docx/.xlsx di Windows
    if (!ext && (mime === '' || mime === 'application/octet-stream') && ALLOWED_EXT_FALLBACK[fileExtRaw]) {
      mime = ALLOWED_EXT_FALLBACK[fileExtRaw];
      ext = fileExtRaw === 'jpeg' ? 'jpg' : fileExtRaw;
    }

    if (!ext) {
      return NextResponse.json(
        {
          error:
            'Tipe file tidak diizinkan. Gunakan PDF, Word (.doc/.docx), Excel (.xls/.xlsx), PowerPoint (.ppt/.pptx), atau JPG/PNG.',
        },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_BYTES) {
      return NextResponse.json({ error: 'Ukuran berkas maksimal 10 MB.' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    // Basic signature check for PDF/Office ZIP containers/Images
    if (ext === 'pdf' && buffer.subarray(0, 4).toString('ascii') !== '%PDF') {
      return NextResponse.json({ error: 'File PDF tidak valid.' }, { status: 400 });
    }
    if (['docx', 'xlsx', 'pptx'].includes(ext) && !(buffer[0] === 0x50 && buffer[1] === 0x4b)) {
      return NextResponse.json({ error: `File .${ext} tidak valid.` }, { status: 400 });
    }

    const safePath = `agenda/${crypto.randomUUID()}.${ext}`;
    const supabase = createAdminClient();
    const { error } = await supabase.storage
      .from('agenda-attachments')
      .upload(safePath, buffer, {
        contentType: mime,
        upsert: false,
      });

    if (error) throw error;

    const { data: pub } = supabase.storage.from('agenda-attachments').getPublicUrl(safePath);

    return NextResponse.json({
      url: pub.publicUrl,
      path: safePath,
      fileName: file.name,
      mime,
    });
  } catch (err) {
    console.error('Upload dokumen agenda error:', err);
    return NextResponse.json(
      {
        error:
          'Gagal mengunggah lampiran agenda. Pastikan migrasi 002_revisi_fitur.sql sudah dijalankan di Supabase.',
      },
      { status: 500 }
    );
  }
}
