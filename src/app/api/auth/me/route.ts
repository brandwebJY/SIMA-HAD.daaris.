import { NextResponse } from 'next/server';
import { getCurrentUserContext } from '@/lib/auth/rbac';

export async function GET() {
  const ctx = await getCurrentUserContext();
  if (!ctx) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  return NextResponse.json({ user: ctx.profile });
}
