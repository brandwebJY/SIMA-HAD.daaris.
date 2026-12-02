import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createPaymentSignature, requireApiRole } from '@/lib/auth/rbac';
import { createAdminClient } from '@/lib/supabase/server';
import { paymentCheckoutSchema } from '@/lib/validators/schemas';

export async function POST(request: NextRequest) {
  const guard = await requireApiRole(['WALI', 'ADMIN']);
  if (!guard.ok) return guard.response;

  try {
    const body = await request.json();
    const parsed = paymentCheckoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Permintaan pembayaran tidak valid.' }, { status: 400 });
    }

    const supabase = createAdminClient();
    const { data: tagihan, error: findErr } = await supabase
      .from('tagihan_spp')
      .select('*, santri:santri_id(id, nama_lengkap, wali_id)')
      .eq('id', parsed.data.tagihan_id)
      .single();

    if (findErr || !tagihan) {
      return NextResponse.json({ error: 'Tagihan tidak ditemukan.' }, { status: 404 });
    }

    // Strict ownership verification for WALI role
    const santriObj = tagihan.santri as { id: string; nama_lengkap: string; wali_id: string | null } | null;
    if (guard.ctx.profile.role === 'WALI' && santriObj?.wali_id !== guard.ctx.userId) {
      return NextResponse.json(
        { error: 'Forbidden: Anda tidak berhak membayar tagihan santri lain.' },
        { status: 403 }
      );
    }

    if (tagihan.status === 'LUNAS') {
      return NextResponse.json({ message: 'Tagihan ini sudah LUNAS.', data: tagihan });
    }

    const paymentRef = `PAY-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const idempotencyKey = `SIM-${tagihan.id}-${crypto.randomUUID()}`;

    await supabase
      .from('tagihan_spp')
      .update({ status: 'MENUNGGU_PEMBAYARAN', payment_ref: paymentRef })
      .eq('id', tagihan.id);

    // Trigger signed internal webhook simulation so payment transitions to LUNAS atomically
    const webhookPayload = JSON.stringify({
      idempotency_key: idempotencyKey,
      tagihan_id: tagihan.id,
      status: 'LUNAS',
      metode_bayar: parsed.data.metode_bayar,
      payment_ref: paymentRef,
      provider: process.env.PAYMENT_PROVIDER || 'SIMULASI',
    });

    const signature = createPaymentSignature(webhookPayload);
    const origin = request.nextUrl.origin;

    const webhookRes = await fetch(`${origin}/api/webhooks/payment`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-simahad-signature': signature,
      },
      body: webhookPayload,
    });

    const webhookJson = await webhookRes.json();
    if (!webhookRes.ok) {
      return NextResponse.json(
        { error: webhookJson.error || 'Webhook simulasi gagal memproses pelunasan.' },
        { status: webhookRes.status }
      );
    }

    return NextResponse.json({
      message: 'Pembayaran berhasil! Status tagihan otomatis menjadi LUNAS.',
      data: webhookJson.data,
    });
  } catch (err) {
    console.error('Payment checkout error:', err);
    return NextResponse.json({ error: 'Gagal memproses pembayaran.' }, { status: 500 });
  }
}
