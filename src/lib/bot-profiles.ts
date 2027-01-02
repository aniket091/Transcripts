import type { BotDTO } from './types';
import { TtlMap } from './ttl-map';
import { fileUrl } from './files';
import { db } from './db';


const profiles = new TtlMap<string, BotDTO>(5 * 60_000, 1_000);

async function botProfile(id: string): Promise<BotDTO> {
  const cached = profiles.get(id);
  if (cached) return cached;
  const member = await db().archivedMember.findFirst({
    where: { memberId: id, ticket: { bot: id } },
    orderBy: { ticket: { createdAt: 'desc' } },
    select: { displayName: true, avatar: true },
  });
  if (!member) return { id, name: `Bot ${id.slice(-4)}`, avatar: null };
  const profile = { id, name: member.displayName, avatar: fileUrl(member.avatar) };
  profiles.set(id, profile);
  return profile;
}

export async function botProfiles(ids: Iterable<string>): Promise<BotDTO[]> {
  return Promise.all([...new Set(ids)].map(botProfile));
}
