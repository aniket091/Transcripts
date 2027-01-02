import { cookieOptions, oauthCookie, sealSession, sessionCookie, unsealState } from '@/lib/session';
import { NextResponse, type NextRequest } from 'next/server';
import { exchangeCode, fetchUser } from '@/lib/discord';
import { safeEqual } from '@/lib/seal';
import { env } from '@/lib/env';


const MAX_SESSION_SECONDS = 7 * 86_400;

export async function GET(request: NextRequest) {
  const { PUBLIC_URL } = env();
  const fail = (reason: 'cancelled' | 'expired' | 'failed') => {
    const response = NextResponse.redirect(`${PUBLIC_URL}/?error=${reason}`);
    response.cookies.set(oauthCookie(), '', cookieOptions(0));
    return response;
  };
  const params = request.nextUrl.searchParams;
  const saved = unsealState(request.cookies.get(oauthCookie())?.value);
  const code = params.get('code');
  const state = params.get('state');
  if (params.get('error')) return fail('cancelled');
  if (!saved || !code || !state || !safeEqual(state, saved.state)) return fail('expired');

  try {
    const token = await exchangeCode(code);
    const user = await fetchUser(token.accessToken);
    const maxAge = Math.min(token.expiresIn, MAX_SESSION_SECONDS);
    const response = NextResponse.redirect(`${PUBLIC_URL}${saved.returnTo}`);
    response.cookies.set(
      sessionCookie(),
      sealSession({
        userId: user.id,
        username: user.username,
        globalName: user.global_name,
        avatar: user.avatar,
        accessToken: token.accessToken,
        expiresAt: Date.now() + maxAge * 1000,
      }),
      cookieOptions(maxAge),
    );
    response.cookies.set(oauthCookie(), '', cookieOptions(0));
    return response;
  } catch (error) {
    console.error('Discord login failed.', error);
    return fail('failed');
  }
}
