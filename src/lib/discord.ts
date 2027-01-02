import type { Session } from './session';
import { TtlMap } from './ttl-map';
import { env } from './env';


const API = 'https://discord.com/api/v10';
const SCOPES = 'identify guilds guilds.members.read';
const CACHE_MS = 5 * 60_000;

export class DiscordAuthError extends Error {}
export class DiscordBusyError extends Error {}

interface DiscordUser {
  id: string;
  username: string;
  global_name: string | null;
  avatar: string | null;
}

interface UserGuild {
  id: string;
  name: string;
  icon: string | null;
  owner: boolean;
  permissions: string;
}

export function authorizeUrl(state: string): string {
  const { DISCORD_CLIENT_ID, PUBLIC_URL } = env();
  const params = new URLSearchParams({
    client_id: DISCORD_CLIENT_ID,
    response_type: 'code',
    redirect_uri: `${PUBLIC_URL}/auth/callback`,
    scope: SCOPES,
    state,
    prompt: 'none',
  });
  return `https://discord.com/oauth2/authorize?${params}`;
}

export async function exchangeCode(code: string): Promise<{ accessToken: string; expiresIn: number }> {
  const { DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET, PUBLIC_URL } = env();
  const response = await fetch(`${API}/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: `${PUBLIC_URL}/auth/callback`,
      client_id: DISCORD_CLIENT_ID,
      client_secret: DISCORD_CLIENT_SECRET,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new DiscordAuthError(`Discord refused the login (${response.status}).`);
  const body = (await response.json()) as { access_token?: string; expires_in?: number; scope?: string };
  if (!body.access_token || !body.scope?.includes('guilds.members.read'))
    throw new DiscordAuthError("Discord didn't grant the permissions the site needs.");
  return { accessToken: body.access_token, expiresIn: body.expires_in ?? 604_800 };
}

export async function revokeToken(token: string): Promise<void> {
  const { DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET } = env();
  await fetch(`${API}/oauth2/token/revoke`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      token,
      token_type_hint: 'access_token',
      client_id: DISCORD_CLIENT_ID,
      client_secret: DISCORD_CLIENT_SECRET,
    }),
    signal: AbortSignal.timeout(5_000),
  }).catch((error: unknown) => console.error('Revoking the Discord token failed.', error));
}

async function get<T>(path: string, token: string): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(10_000),
    cache: 'no-store',
  });
  if (response.status === 401) throw new DiscordAuthError('The Discord login expired.');
  if (response.status === 429)
    throw new DiscordBusyError('Discord is rate limiting requests: try again in a few seconds.');
  if (!response.ok) throw new Error(`Discord answered ${response.status} for ${path}.`);
  return (await response.json()) as T;
}

export function fetchUser(token: string): Promise<DiscordUser> {
  return get<DiscordUser>('/users/@me', token);
}

const guilds = new TtlMap<string, UserGuild[]>(CACHE_MS, 10_000);
const members = new TtlMap<string, string[] | null>(CACHE_MS, 50_000);
const pending = new Map<string, Promise<unknown>>();

function once<T>(key: string, load: () => Promise<T>): Promise<T> {
  const running = pending.get(key) as Promise<T> | undefined;
  if (running) return running;
  const promise = load().finally(() => pending.delete(key));
  pending.set(key, promise);
  return promise;
}

export async function userGuilds(session: Session): Promise<UserGuild[]> {
  if (!session.accessToken) return [];
  const cached = guilds.get(session.userId);
  if (cached) return cached;
  return once(`guilds:${session.userId}`, async () => {
    const list = await get<UserGuild[]>('/users/@me/guilds', session.accessToken!);
    guilds.set(session.userId, list);
    return list;
  });
}

export async function memberRoles(session: Session, guildId: string): Promise<string[] | null> {
  if (!session.accessToken) return [];
  const key = `${session.userId}:${guildId}`;
  const cached = members.get(key);
  if (cached !== undefined) return cached;
  return once(`member:${key}`, async () => {
    let roles: string[] | null;
    try {
      roles = (await get<{ roles: string[] }>(`/users/@me/guilds/${guildId}/member`, session.accessToken!)).roles;
    } catch (error) {
      if (!(error instanceof Error) || !error.message.includes('answered 404')) throw error;
      roles = null;
    }
    members.set(key, roles);
    return roles;
  });
}

export function avatarUrl(user: { id: string; avatar: string | null }, size = 64): string {
  if (!user.avatar) return `https://cdn.discordapp.com/embed/avatars/${Number((BigInt(user.id) >> 22n) % 6n)}.png`;
  const extension = user.avatar.startsWith('a_') ? 'gif' : 'png';
  return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${extension}?size=${size}`;
}

export function guildIconUrl(guild: { id: string; icon: string | null }, size = 96): string | null {
  if (!guild.icon) return null;
  const extension = guild.icon.startsWith('a_') ? 'gif' : 'png';
  return `https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.${extension}?size=${size}`;
}
