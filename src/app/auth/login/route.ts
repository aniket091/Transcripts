import { cookieOptions, oauthCookie, safeReturnTo, sealState } from '@/lib/session';
import { NextResponse, type NextRequest } from 'next/server';
import { authorizeUrl } from '@/lib/discord';
import { randomBytes } from 'node:crypto';


export function GET(request: NextRequest) {
  const state = randomBytes(16).toString('hex');
  const returnTo = safeReturnTo(request.nextUrl.searchParams.get('returnTo'));
  const response = NextResponse.redirect(authorizeUrl(state));
  response.cookies.set(oauthCookie(), sealState({ state, returnTo }), cookieOptions(10 * 60));
  return response;
}
