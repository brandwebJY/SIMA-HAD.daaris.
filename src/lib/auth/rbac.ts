import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import type { Profile, UserRole } from '@/types/database';

export interface AuthContext {
  userId: string;
  email: string;
  profile: Profile;
}

export async function getCurrentUserContext(): Promise<AuthContext | null> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) return null;

    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();

    if (!profile) return null;

    return {
      userId: user.id,
      email: user.email || profile.email,
      profile: profile as Profile,
    };
  } catch {
    return null;
  }
}

export async function requireApiRole(allowedRoles: UserRole[]) {
  const ctx = await getCurrentUserContext();
  if (!ctx) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: 'Sesi login tidak valid atau telah berakhir.' },
        { status: 401 }
      ),
    };
  }

  if (!allowedRoles.includes(ctx.profile.role)) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: 'Akses ditolak: Anda tidak memiliki kewenangan untuk aksi ini.' },
        { status: 403 }
      ),
    };
  }

  return { ok: true as const, ctx };
}

export function getRoleHomePath(role: UserRole): string {
  switch (role) {
    case 'ADMIN':
      return '/admin';
    case 'GURU':
      return '/guru';
    case 'WALI':
    default:
      return '/wali';
  }
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  callbackTokenHeader: string | null
): boolean {
  const secret = process.env.PAYMENT_WEBHOOK_SECRET;
  const xenditToken = process.env.XENDIT_CALLBACK_TOKEN;

  if (!secret && !xenditToken) {
    // Reject unsigned webhooks if no secret is configured in production
    return false;
  }

  if (xenditToken && callbackTokenHeader && safeEqual(callbackTokenHeader, xenditToken)) {
    return true;
  }

  if (secret && signatureHeader) {
    const expectedHmac = crypto
      .createHmac('sha256', secret)
      .update(rawBody)
      .digest('hex');
    const cleanSig = signatureHeader.replace(/^sha256=/i, '');
    return safeEqual(cleanSig, expectedHmac);
  }

  return false;
}

export function createPaymentSignature(rawBody: string): string {
  const secret = process.env.PAYMENT_WEBHOOK_SECRET;
  if (!secret) {
    throw new Error('PAYMENT_WEBHOOK_SECRET belum dikonfigurasi di server.');
  }
  return crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
}

export function signQrisSessionToken(nonce: string, mode: string, expiresAtIso: string): string {
  const secret = process.env.QRIS_SIGNING_SECRET || process.env.PAYMENT_WEBHOOK_SECRET;
  if (!secret) {
    throw new Error('QRIS_SIGNING_SECRET belum dikonfigurasi di server.');
  }
  const payload = `${nonce}.${mode}.${expiresAtIso}`;
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('hex').slice(0, 24);
  return `${nonce}.${sig}`;
}

export function verifyQrisSessionSignature(
  token: string,
  mode: string,
  expiresAtIso: string
): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [nonce] = parts;
  try {
    const expected = signQrisSessionToken(nonce, mode, expiresAtIso);
    return safeEqual(token, expected);
  } catch {
    return false;
  }
}
