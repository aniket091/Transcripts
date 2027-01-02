import { byteRange, memberMayGet, mediaType, storedFile, storedPath } from '@/lib/files';
import { canView, guildAccess, isStaff } from '@/lib/access';
import { DiscordAuthError } from '@/lib/discord';
import { ReadableStream } from 'node:stream/web';
import { createReadStream } from 'node:fs';
import { getSession } from '@/lib/session';
import { stat } from 'node:fs/promises';
import { env } from '@/lib/env';
import { db } from '@/lib/db';


const notFound = () => new Response('Not found.', { status: 404 });

export async function GET(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const stored = storedFile((await params).path);
  if (!stored) return notFound();
  const session = await getSession();
  if (!session) return new Response('Log in first.', { status: 401 });

  if (stored.messageId) {
    const message = await db().archivedMessage.findUnique({
      where: { id: stored.messageId },
      select: {
        deleted: true,
        isNote: true,
        attachments: true,
        ticket: {
          select: {
            guildId: true,
            createdById: true,
            claimedById: true,
            addedMembers: true,
            category: { select: { supportRoles: true } },
          },
        },
      },
    });
    if (!message) return notFound();
    let access;
    try {
      access = await guildAccess(session, message.ticket.guildId);
    } catch (error) {
      if (error instanceof DiscordAuthError) return new Response('Log in again.', { status: 401 });
      return new Response("Discord didn't answer: try again in a few seconds.", {
        status: 503,
        headers: { 'Retry-After': '10', 'Cache-Control': 'no-store' },
      });
    }
    if (!access || !canView(access, message.ticket, message.ticket.category)) return notFound();
    if (!isStaff(access, message.ticket.category, message.ticket) && !memberMayGet(message, stored.name))
      return notFound();
  }

  const file = storedPath(env().STORAGE_DIR, stored);
  const info = file ? await stat(file).catch(() => null) : null;
  if (!file || !info?.isFile()) return notFound();

  const { name } = stored;
  const type = mediaType(name);
  const modified = new Date(Math.floor(info.mtimeMs / 1000) * 1000);
  const since = new Date(request.headers.get('if-modified-since') ?? '');
  const cache = { 'Cache-Control': 'private, no-cache', 'Last-Modified': modified.toUTCString() };
  if (!Number.isNaN(since.valueOf()) && since >= modified) return new Response(null, { status: 304, headers: cache });
  const headers: Record<string, string> = {
    ...cache,
    'Content-Type': type ?? 'application/octet-stream',
    'Content-Disposition': type ? 'inline' : `attachment; filename="${name}"`,
    'Content-Security-Policy': "default-src 'none'; sandbox",
    'X-Content-Type-Options': 'nosniff',
    'Accept-Ranges': 'bytes',
  };
  const range = byteRange(request.headers.get('range'), info.size);
  if (range === 'invalid')
    return new Response(null, { status: 416, headers: { ...headers, 'Content-Range': `bytes */${info.size}` } });
  const { start, end } = range ?? { start: 0, end: info.size - 1 };
  const body =
    info.size && request.method !== 'HEAD' ? ReadableStream.from(createReadStream(file, { start, end })) : null;
  return new Response(body as BodyInit | null, {
    status: range ? 206 : 200,
    headers: {
      ...headers,
      'Content-Length': String(info.size ? end - start + 1 : 0),
      ...(range ? { 'Content-Range': `bytes ${start}-${end}/${info.size}` } : {}),
    },
  });
}
