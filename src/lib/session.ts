import { env, isDevelopment } from './env';
import { cookies } from 'next/headers';
import { seal, unseal } from './seal';


const secure = () => env().PUBLIC_URL.startsWith('https://');
export const sessionCookie = () => (secure() ? '__Host-transcripts_session' : 'transcripts_session');
export const oauthCookie = () => (secure() ? '__Host-transcripts_oauth' : 'transcripts_oauth');
export const SESSION_COOKIE_NAMES = ['__Host-transcripts_session', 'transcripts_session'] as const;

export interface Session {
  userId: string;
  username: string;
  globalName: string | null;
  avatar: string | null;
  accessToken: string | null;
  expiresAt: number;
}

interface OAuthState {
  state: string;
  returnTo: string;
}

export async function getSession(): Promise<Session | null> {
  return sessionFrom((await cookies()).get(sessionCookie())?.value);
}

export function sessionFrom(cookie: string | undefined): Session | null {
  const { SESSION_SECRET, DEV_LOGIN_USER_ID } = env();
  if (isDevelopment && DEV_LOGIN_USER_ID) {
    return {
      userId: DEV_LOGIN_USER_ID,
      username: 'developer',
      globalName: 'Developer',
      avatar: null,
      accessToken: null,
      expiresAt: Number.MAX_SAFE_INTEGER,
    };
  }
  const session = unseal<Session>(cookie, SESSION_SECRET);
  return session && session.expiresAt > Date.now() ? session : null;
}

export function isDevLogin(session: Session): boolean {
  return isDevelopment && !!env().DEV_LOGIN_USER_ID && session.accessToken === null;
}

export function sealSession(session: Session): string {
  return seal(session, env().SESSION_SECRET);
}

export function cookieOptions(maxAgeSeconds: number) {
  return { httpOnly: true, secure: secure(), sameSite: 'lax' as const, path: '/', maxAge: maxAgeSeconds };
}

export function safeReturnTo(value: string | null | undefined): string {
  if (!value?.startsWith('/')) return '/';
  const base = 'http://this.invalid';
  try {
    const url = new URL(value, base);
    const path = `${url.pathname}${url.search}${url.hash}`;
    return url.origin === base && !path.startsWith('//') ? path : '/';
  } catch {
    return '/';
  }
}

export function sealState(state: OAuthState): string {
  return seal(state, env().SESSION_SECRET);
}

export function unsealState(value: string | undefined): OAuthState | null {
  return unseal<OAuthState>(value, env().SESSION_SECRET);
}
