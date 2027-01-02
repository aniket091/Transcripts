import { CHANGES_LIMIT, changedMessages, ticketChanges } from '@/lib/tickets';
import { LiveHub, OVERLAP_MS, StreamLimit, type LiveBatch } from '@/lib/live';
import type { MessageDTO, TicketDTO } from '@/lib/types';
import type { NextRequest } from 'next/server';
import { apiTicket } from '@/lib/guard';


export const dynamic = 'force-dynamic';

const POLL_MS = 2_000;
const HEARTBEAT_MS = 15_000;
const RECHECK_MS = 60_000;
const LIFETIME_MS = 30 * 60_000;
const STREAMS_PER_USER = 6;

const hub = new LiveHub<MessageDTO, TicketDTO>(POLL_MS);
const limit = new StreamLimit(STREAMS_PER_USER);

const streams = new Set<() => void>();
process.once('SIGTERM', () => streams.forEach((close) => close()));

const HEADERS = {
  'Content-Type': 'text/event-stream; charset=utf-8',
  'Cache-Control': 'no-store, no-transform',
  Connection: 'keep-alive',
  'X-Accel-Buffering': 'no',
};

async function changesSince(
  ticketId: string,
  staff: boolean,
  answers: boolean,
  since: Date,
): Promise<LiveBatch<MessageDTO, TicketDTO>> {
  const [{ changed, removed }, ticket] = await Promise.all([
    changedMessages(ticketId, staff, since),
    ticketChanges(ticketId, since, answers),
  ]);
  return { changed, removed, ticket };
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ guildId: string; ticketId: string }> },
) {
  const { guildId, ticketId } = await params;
  const view = await apiTicket(guildId, ticketId);
  if (view instanceof Response)
    return view.status === 503 ? new Response('retry: 15000\n\n', { headers: HEADERS }) : view;
  if (request.method === 'HEAD') return new Response(null, { headers: HEADERS });
  if (!limit.acquire(view.userId)) return new Response('retry: 30000\n\n', { headers: HEADERS });

  const resumeFrom = new Date(request.headers.get('last-event-id') ?? request.nextUrl.searchParams.get('since') ?? '');
  const signal = request.signal;
  const encoder = new TextEncoder();
  const key = `${ticketId}:${view.staff ? 'staff' : 'member'}:${view.answers ? 'answers' : ''}`;
  const poll = (since: Date) => changesSince(ticketId, view.staff, view.answers, since);
  const cleanup: (() => void)[] = [() => limit.release(view.userId)];
  const stop = () => {
    while (cleanup.length) cleanup.pop()!();
  };
  signal.addEventListener('abort', stop, { once: true });

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const close = () => {
        if (closed) return;
        closed = true;
        stop();
        if (!signal.aborted) controller.close();
      };
      streams.add(close);
      cleanup.push(() => {
        closed = true;
        streams.delete(close);
      });
      const write = (text: string) => {
        if (!closed && !signal.aborted) controller.enqueue(encoder.encode(text));
      };
      const send = (event: string, data: unknown, id: string) =>
        write(`id: ${id}\nevent: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      if (signal.aborted) return close();
      write('retry: 5000\n\n');

      cleanup.push(
        hub.subscribe(key, poll, (event, data, id) => {
          send(event, data, id);
          if (event === 'ticket' && (data as TicketDTO).deleted) close();
        }),
      );

      if (!Number.isNaN(resumeFrom.valueOf())) {
        try {
          const { changed, removed, ticket } = await poll(new Date(resumeFrom.valueOf() - OVERLAP_MS));
          if (changed.length + removed.length >= CHANGES_LIMIT) {
            send('reload', null, new Date().toISOString());
            return close();
          }
          const id = new Date(
            Math.min(
              Date.now(),
              Math.max(
                resumeFrom.valueOf(),
                ...[...changed, ...removed, ...(ticket ? [ticket] : [])].map((row) =>
                  new Date(row.updatedAt).valueOf(),
                ),
              ),
            ),
          ).toISOString();
          if (changed.length) send('messages', changed, id);
          if (removed.length)
            send(
              'removed',
              removed.map((row) => row.id),
              id,
            );
          if (ticket) send('ticket', ticket, id);
          if (ticket?.deleted) return close();
        } catch (error) {
          console.error(`Catching up on ticket ${ticketId} failed.`, error);
          return close();
        }
      }

      if (closed) return;
      const heartbeat = setInterval(() => write(': ping\n\n'), HEARTBEAT_MS);
      const recheck = setInterval(async () => {
        try {
          const now = await apiTicket(guildId, ticketId);
          if (now instanceof Response) return close();
          if (now.staff !== view.staff || now.answers !== view.answers) {
            send('reload', null, new Date().toISOString());
            close();
          }
        } catch (error) {
          console.error(`Re-checking access to ticket ${ticketId} failed.`, error);
          close();
        }
      }, RECHECK_MS);
      const lifetime = setTimeout(close, LIFETIME_MS);
      cleanup.push(() => {
        clearInterval(heartbeat);
        clearInterval(recheck);
        clearTimeout(lifetime);
      });
    },
    cancel: stop,
  });

  return new Response(stream, { headers: HEADERS });
}
