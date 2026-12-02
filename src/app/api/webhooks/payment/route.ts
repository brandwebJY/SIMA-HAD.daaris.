import { NextRequest, NextResponse } from 'next/server';
import { verifyWebhookSignature } from '@/lib/auth/rbac';
import { createAdminClient } from '@/lib/supabase/server';
import { paymentWebhookSchema } from '@/lib/validators/schemas';

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const signatureHeader =
      request.headers.get('x-simahad-signature') ||
      request.headers.get('x-signature');
    const callbackTokenHeader = request.headers.get('x-callback-token');

    if (!verifyWebhookSignature(rawBody, signatureHeader, callbackTokenHeader)) {
      return NextResponse.json(
        { error: 'Unauthorized: Signature atau callback token webhook tidak valid.' },
        { status: 401 }
      );
    }

    const parsedJson = JSON.parse(rawBody);
    const parsed = paymentWebhookSchema.safeParse(parsedJson);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Payload webhook tidak valid.', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const payload = parsed.data;
    const supabase = createAdminClient();

    // 1. Idempotency check
    const { data: existingLog } = await supabase
      .from('payment_webhook_logs')
      .select('id, tagihan_id, status_proses')
      .eq('idempotency_key', payload.idempotency_key)
      .maybeSingle();

    if (existingLog) {
      const { data: currentTagihan } = await supabase
        .from('tagihan_spp')
        .select('*, santri:santri_id(nis, nama_lengkap, jenjang, status_mukim, nama_wali)')
        .eq('id', payload.tagihan_id)
        .single();
      return NextResponse.json({
        message: 'Idempotent: notifikasi webhook sudah pernah diproses sebelumnya.',
        idempotent: true,
        data: currentTagihan,
      });
    }

    const { data: tagihan, error: tagErr } = await supabase
      .from('tagihan_spp')
      .select('*, santri:santri_id(nis, nama_lengkap, jenjang, status_mukim, nama_wali)')
      .eq('id', payload.tagihan_id)
      .single();

    if (tagErr || !tagihan) {
      return NextResponse.json({ error: 'Tagihan tidak ditemukan.' }, { status: 404 });
    }

    if (payload.status === 'FAILED') {
      await supabase.from('payment_webhook_logs').insert({
        idempotency_key: payload.idempotency_key,
        tagihan_id: tagihan.id,
        provider: payload.provider,
        payload: parsedJson,
        status_proses: 'FAILED',
      });
      return NextResponse.json({ message: 'Status pembayaran gagal dicatat.' });
    }

    // If already LUNAS from another event, log idempotently and avoid duplicate kas
    if (tagihan.status === 'LUNAS') {
      await supabase.from('payment_webhook_logs').insert({
        idempotency_key: payload.idempotency_key,
        tagihan_id: tagihan.id,
        provider: payload.provider,
        payload: parsedJson,
        status_proses: 'ALREADY_LUNAS',
      });
      return NextResponse.json({ message: 'Tagihan sudah berstatus LUNAS.', data: tagihan });
    }

    const { data: noKuitansi } = await supabase.rpc('generate_sequential_code', {
      p_prefix: 'KWT',
      p_table: 'tagihan_spp',
      p_column: 'no_kuitansi',
    });

    const paidAt = new Date().toISOString();

    const { data: updatedTagihan, error: updErr } = await supabase
      .from('tagihan_spp')
      .update({
        status: 'LUNAS',
        tanggal_bayar: paidAt,
        metode_bayar: payload.metode_bayar,
        no_kuitansi: noKuitansi,
        payment_ref: payload.payment_ref,
      })
      .eq('id', tagihan.id)
      .select('*, santri:santri_id(nis, nama_lengkap, jenjang, status_mukim, nama_wali)')
      .single();

    if (updErr) throw updErr;

    // Auto-record Kas Pesantren (MASUK)
    const { data: kodeKas } = await supabase.rpc('generate_sequential_code', {
      p_prefix: 'KAS',
      p_table: 'kas_pesantren',
      p_column: 'kode_transaksi',
    });

    const santriNama =
      (tagihan.santri as { nama_lengkap?: string } | null)?.nama_lengkap || 'Santri';

    await supabase.from('kas_pesantren').insert({
      kode_transaksi: kodeKas,
      tanggal: paidAt.slice(0, 10),
      jenis: 'MASUK',
      kategori: `Pembayaran ${tagihan.jenis_tagihan}`,
      nominal: tagihan.nominal,
      keterangan: `Pelunasan otomatis (${payload.metode_bayar}) ${tagihan.judul_tagihan} - ${santriNama}`,
      tagihan_id: tagihan.id,
    });

    await supabase.from('payment_webhook_logs').insert({
      idempotency_key: payload.idempotency_key,
      tagihan_id: tagihan.id,
      provider: payload.provider,
      payload: parsedJson,
      status_proses: 'LUNAS_VERIFIED',
    });

    return NextResponse.json({
      message: 'Webhook terverifikasi: tagihan otomatis LUNAS.',
      data: updatedTagihan,
    });
  } catch (err) {
    console.error('Payment webhook error:', err);
    return NextResponse.json({ error: 'Gagal memproses webhook pembayaran.' }, { status: 500 });
  }
}
