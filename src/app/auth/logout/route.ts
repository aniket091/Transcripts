import { cookieOptions, getSession, sessionCookie } from '@/lib/session';
import { revokeToken } from '@/lib/discord';
import { NextResponse } from 'next/server';
import { env } from '@/lib/env';


export async function POST(request: Request) {
  const { PUBLIC_URL } = env();
  const origin = request.headers.get('origin');
  if (request.headers.get('sec-fetch-site') === 'cross-site' || (origin && origin !== new URL(PUBLIC_URL).origin)) {
    return new Response('Log out from the site itself.', { status: 403 });
  }
  const token = (await getSession())?.accessToken;
  if (token) await revokeToken(token);
  const response = NextResponse.redirect(`${PUBLIC_URL}/`, 303);
  response.cookies.set(sessionCookie(), '', cookieOptions(0));
  return response;
}
