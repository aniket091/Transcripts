import { renderTranscript, type TranscriptFile } from '@/transcript/render';
import { canView, guildAccess, isStaff, seesAnswers } from '@/lib/access';
import { RenderQueue, type Requester } from '@/lib/render-queue';
import type { NextApiRequest, NextApiResponse } from 'next';
import { sessionCookie, sessionFrom } from '@/lib/session';
import { DiscordAuthError } from '@/lib/discord';
import type { GuildDTO } from '@/lib/types';
import { botFrom } from '@/lib/bots';
import { db } from '@/lib/db';

const MIB = 1024 * 1024;

export const config = { api: { responseLimit: false } };

const DOWNLOAD_BYTES = 25 * MIB;
const queue = new RenderQueue<TranscriptFile | null>({
  bot: 1,
  viewers: 2,
  viewersWaiting: 8,
  cacheMs: 5 * 60_000,
  cacheSize: 6,
  cacheable: (file) => !!file && 'html' in file && file.html.length <= DOWNLOAD_BYTES,
});

export default async function handler(request: NextApiRequest, response: NextApiResponse) {
  response.setHeader('Cache-Control', 'private, no-store');
  if (request.method !== 'GET') return response.status(405).json({ error: 'GET only.' });
  const ticketId = typeof request.query.ticket === 'string' ? request.query.ticket : '';
  if (!/^\d{17,20}$/.test(ticketId)) return response.status(400).json({ error: "Send the ticket's id." });
  const ticket = await db().guildTicket.findUnique({
    where: { id: ticketId },
    select: {
      bot: true,
      guildId: true,
      updatedAt: true,
      createdById: true,
      claimedById: true,
      addedMembers: true,
      category: { select: { supportRoles: true } },
    },
  });

  let guild: GuildDTO;
  let staff: boolean;
  let answers: boolean;
  const authorization = request.headers.authorization ?? '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice('Bearer '.length) : null;
  let maxBytes = DOWNLOAD_BYTES;
  let requester: Requester;
  if (token !== null) {
    const bot = botFrom(authorization);
    if (!bot) return response.status(401).json({ error: 'Unauthorized.' });
    if (!ticket || ticket.bot !== bot) return response.status(404).json({ error: 'No such ticket.' });
    const name = typeof request.query.guildName === 'string' ? request.query.guildName.slice(0, 100) : '';
    guild = { id: ticket.guildId, name: name || `Server ${ticket.guildId.slice(-4)}`, icon: null };
    staff = request.query.view !== 'member';
    answers = staff;
    const asked = Number(request.query.maxBytes);
    if (Number.isFinite(asked) && asked > 0) maxBytes = Math.min(Math.max(asked, MIB), 100 * MIB);
    requester = { kind: 'bot' };
  } else {
    const session = sessionFrom(request.cookies[sessionCookie()]);
    if (!session) return response.status(401).json({ error: 'Log in first.' });
    if (!ticket) return response.status(404).json({ error: 'Not found.' });
    const access = await guildAccess(session, ticket.guildId).catch((error: unknown) =>
      error instanceof DiscordAuthError ? ('login' as const) : ('busy' as const),
    );
    if (access === 'login') return response.status(401).json({ error: 'Log in again.' });
    if (access === 'busy') return response.status(503).json({ error: 'Discord is busy: try again in a few seconds.' });
    if (!access || !canView(access, ticket, ticket.category)) return response.status(404).json({ error: 'Not found.' });
    guild = access.guild;
    staff = isStaff(access, ticket.category, ticket);
    answers = seesAnswers(access, ticket, ticket.category);
    requester = { kind: 'viewer', userId: session.userId };
  }

  const latest = await db().archivedMessage.aggregate({ where: { ticketId }, _max: { updatedAt: true }, _count: true });
  const key = [
    ticketId,
    staff ? 'staff' : 'member',
    answers,
    maxBytes,
    guild.name,
    ticket.updatedAt.valueOf(),
    latest._max.updatedAt?.valueOf() ?? 0,
    latest._count,
  ].join('|');
  const file = await queue.run(requester, key, () => renderTranscript({ ticketId, guild, staff, answers, maxBytes }));
  if (file === 'duplicate')
    return response
      .status(429)
      .setHeader('Retry-After', '10')
      .json({ error: 'Your other transcript download is still being made: wait for it first.' });
  if (file === 'busy')
    return response
      .status(503)
      .setHeader('Retry-After', '10')
      .json({ error: 'Busy making other transcripts: try again in a moment.' });
  if (!file) return response.status(404).json({ error: 'Not found.' });
  if ('tooBig' in file)
    return response
      .status(413)
      .json({ error: 'The transcript is too big for the file size asked for, even without pictures.' });
  response.setHeader('Content-Type', 'text/html; charset=utf-8');
  response.setHeader('Content-Disposition', `attachment; filename="${file.fileName}"`);
  response.setHeader('Content-Security-Policy', 'sandbox');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  return response.status(200).send(file.html);
}
