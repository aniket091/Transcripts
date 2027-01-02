import { isDevLogin, type Session } from './session';
import { memberRoles, userGuilds } from './discord';
import type { GuildDTO } from './types';
import { db } from './db';


const ADMINISTRATOR = 0x8n;

export interface GuildAccess {
  guild: GuildDTO;
  userId: string;
  admin: boolean;
  roles: readonly string[];
}

interface TicketPeople {
  createdById: string;
  claimedById: string | null;
  addedMembers: readonly string[];
}

export function isParticipant(ticket: TicketPeople, userId: string): boolean {
  return ticket.createdById === userId || ticket.claimedById === userId || ticket.addedMembers.includes(userId);
}

export function isStaff(
  access: Pick<GuildAccess, 'admin' | 'roles' | 'userId'>,
  category: { supportRoles: readonly string[] } | null,
  ticket?: Pick<TicketPeople, 'createdById'>,
): boolean {
  if (access.admin) return true;
  if (ticket && ticket.createdById === access.userId) return false;
  return !!category && category.supportRoles.some((id) => access.roles.includes(id));
}

export function seesAnswers(
  access: Pick<GuildAccess, 'admin' | 'roles' | 'userId'>,
  ticket: TicketPeople,
  category: { supportRoles: readonly string[] } | null,
): boolean {
  return ticket.createdById === access.userId || isStaff(access, category, ticket);
}

export function canView(
  access: Pick<GuildAccess, 'admin' | 'roles' | 'userId'>,
  ticket: TicketPeople,
  category: { supportRoles: readonly string[] } | null,
): boolean {
  return isStaff(access, category) || isParticipant(ticket, access.userId);
}

export function isAdminOf(guild: { owner: boolean; permissions: string }): boolean {
  try {
    return guild.owner || (BigInt(guild.permissions) & ADMINISTRATOR) === ADMINISTRATOR;
  } catch {
    return guild.owner;
  }
}

async function guildIdsWithTickets(ids?: readonly string[]): Promise<Set<string>> {
  const rows = await db().guildTicket.groupBy({
    by: ['guildId'],
    where: ids ? { guildId: { in: [...ids] } } : {},
  });
  return new Set(rows.map((row) => row.guildId));
}

export async function guildsFor(session: Session): Promise<GuildDTO[]> {
  if (!session.accessToken) {
    if (!isDevLogin(session)) return [];
    return [...(await guildIdsWithTickets())].map((id) => ({ id, name: `Server ${id.slice(-4)}`, icon: null }));
  }
  const list = await userGuilds(session);
  const withTickets = await guildIdsWithTickets(list.map((guild) => guild.id));
  return list.filter((guild) => withTickets.has(guild.id)).map(({ id, name, icon }) => ({ id, name, icon }));
}

export async function guildAccess(session: Session, guildId: string): Promise<GuildAccess | null> {
  if (!/^\d{17,20}$/.test(guildId)) return null;
  if (!session.accessToken) {
    if (!isDevLogin(session)) return null;
    return {
      guild: { id: guildId, name: `Server ${guildId.slice(-4)}`, icon: null },
      userId: session.userId,
      admin: true,
      roles: [],
    };
  }
  const guild = (await userGuilds(session)).find((g) => g.id === guildId);
  if (!guild) return null;
  const admin = isAdminOf(guild);
  const roles = admin ? [] : await memberRoles(session, guildId);
  if (roles === null) return null;
  return { guild: { id: guild.id, name: guild.name, icon: guild.icon }, userId: session.userId, admin, roles };
}
