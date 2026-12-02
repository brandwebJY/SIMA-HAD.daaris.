import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import type { UserRole } from '@/types/database';

const PROTECTED_PREFIXES: { prefix: string; roles: UserRole[] }[] = [
  { prefix: '/admin', roles: ['ADMIN'] },
  { prefix: '/api/admin', roles: ['ADMIN'] },
  { prefix: '/guru', roles: ['GURU', 'ADMIN'] },
  { prefix: '/api/guru', roles: ['GURU', 'ADMIN'] },
  { prefix: '/qris/scan', roles: ['ADMIN', 'GURU', 'WALI'] },
  { prefix: '/qris', roles: ['ADMIN', 'GURU'] },
  { prefix: '/wali', roles: ['WALI', 'ADMIN'] },
  { prefix: '/api/wali', roles: ['WALI', 'ADMIN'] },
];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Check if path requires RBAC protection
  const matchedRule = PROTECTED_PREFIXES.find(
    (rule) => pathname === rule.prefix || pathname.startsWith(`${rule.prefix}/`)
  );

  // Allow unauthenticated gate scan only for /qris/scan when carrying a live token query/body?
  // Note: /qris/scan page can render a token+NIS+PIN gate UI even if guest, while /api/qris/scan enforces HMAC token + phone PIN or session!
  const isGateScanPage = pathname === '/qris/scan';

  let response = NextResponse.next({
    request: { headers: request.headers },
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return response;
  }

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: Array<{ name: string; value: string; options: CookieOptions }>) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({
          request: { headers: request.headers },
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!matchedRule || isGateScanPage) {
    return response;
  }

  if (!user) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json(
        { error: 'Unauthorized: silakan login terlebih dahulu.' },
        { status: 401 }
      );
    }
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  const role = (profile?.role as UserRole | undefined) ?? 'WALI';

  if (!matchedRule.roles.includes(role)) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json(
        { error: 'Forbidden: role Anda tidak memiliki izin akses.' },
        { status: 403 }
      );
    }
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = role === 'ADMIN' ? '/admin' : role === 'GURU' ? '/guru' : '/wali';
    return NextResponse.redirect(redirectUrl);
  }

  return response;
}

export const config = {
  matcher: [
    '/admin/:path*',
    '/guru/:path*',
    '/wali/:path*',
    '/qris/:path*',
    '/api/admin/:path*',
    '/api/guru/:path*',
    '/api/wali/:path*',
  ],
};
