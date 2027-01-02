import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE_NAMES } from '@/lib/session';


const development = process.env.NODE_ENV === 'development';

export function contentSecurityPolicy(nonce: string, dev = development): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "media-src 'self' https:",
    "font-src 'self'",
    "connect-src 'self' https://cdn.discordapp.com",
    "object-src 'none'",
    "frame-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'none'",
    "form-action 'self'",
  ].join('; ');
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith('/g/')) {
    const devLogin = development && !!process.env.DEV_LOGIN_USER_ID;
    if (!devLogin && !SESSION_COOKIE_NAMES.some((name) => request.cookies.has(name))) {
      const login = new URL('/auth/login', request.url);
      login.searchParams.set('returnTo', pathname);
      return NextResponse.redirect(login);
    }
  }
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const csp = contentSecurityPolicy(nonce);
  const headers = new Headers(request.headers);
  headers.set('x-nonce', nonce);
  headers.set('Content-Security-Policy', csp);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set('Content-Security-Policy', csp);
  return response;
}

export const config = {
  matcher: [
    {
      source: '/((?!api/|files/|_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png).*)',
      missing: [{ type: 'header', key: 'next-router-prefetch' }],
    },
  ],
};
