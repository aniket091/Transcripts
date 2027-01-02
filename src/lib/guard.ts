import { DiscordAuthError, DiscordBusyError } from './discord';
import { guildAccess, type GuildAccess } from './access';
import { getSession, type Session } from './session';
import { notFound, redirect } from 'next/navigation';
import { viewTicket } from './tickets';


export async function requireGuild(
  guildId: string,
  returnTo: string,
): Promise<{ session: Session; access: GuildAccess }> {
  const session = await getSession();
  if (!session) redirect(`/auth/login?returnTo=${encodeURIComponent(returnTo)}`);
  let access: GuildAccess | null;
  try {
    access = await guildAccess(session, guildId);
  } catch (error) {
    if (error instanceof DiscordAuthError) redirect(`/auth/login?returnTo=${encodeURIComponent(returnTo)}`);
    if (error instanceof DiscordBusyError) redirect(`/busy?returnTo=${encodeURIComponent(returnTo)}`);
    throw error;
  }
  if (!access) notFound();
  return { session, access };
}

const json = (status: number, error: string) =>
  Response.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });

export async function apiGuild(guildId: string): Promise<GuildAccess | Response> {
  const session = await getSession();
  if (!session) return json(401, 'Log in first.');
  try {
    return (await guildAccess(session, guildId)) ?? json(404, 'Not found.');
  } catch (error) {
    if (error instanceof DiscordAuthError) return json(401, 'Log in again.');
    if (!(error instanceof DiscordBusyError)) console.error(`Checking access to server ${guildId} failed.`, error);
    return json(503, "Discord didn't answer: try again in a few seconds.");
  }
}

export async function apiTicket(guildId: string, ticketId: string) {
  const access = await apiGuild(guildId);
  if (access instanceof Response) return access;
  const view = await viewTicket(access, ticketId);
  return view ? { ...view, userId: access.userId } : json(404, 'Not found.');
}
