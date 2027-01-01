import { TicketContext, type TicketContextValue } from '@/components/ticket/TicketContext';
import type { GuildDTO, MemberDTO, MessageDTO } from '@/lib/types';
import { fullTicketDTO, messageDTO, people } from '@/lib/tickets';
import { mediaType, storedFile, storedPath } from '@/lib/files';
import { TicketEvent } from '@/components/message/TicketEvent';
import { TicketPanel } from '@/components/ticket/TicketPanel';
import { isAudio, isImage } from '@/components/message/media';
import { renderToStaticMarkup } from 'react-dom/server';
import { Message } from '@/components/message/Message';
import { startsGroup, timeline } from '@/lib/grouping';
import { readFile, stat } from 'node:fs/promises';
import { HashIcon } from '@/components/ui/icons';
import { TRANSCRIPT_SCRIPT } from './script';
import { createHash } from 'node:crypto';
import { Fragment } from 'react';
import { env } from '@/lib/env';
import { db } from '@/lib/db';
import path from 'node:path';

const VOICE_MESSAGE = 1 << 13;

const FILE_CSS = `
html, body { height: auto; }
.static-page { display: grid; grid-template: auto 1fr / minmax(0, 1fr) 300px; min-height: 100vh; }
.static-page .messages { overflow: visible; flex: none; }
.static-page .panel { display: flex; position: static; box-shadow: none; width: auto; height: auto; overflow: visible; }
.static-page .chat-header { grid-column: 1 / -1; position: sticky; top: 0; z-index: 2; background: var(--chat); }
.static-page .message-actions, .static-page .panel-toggle, .static-page .code-copy { display: none !important; }
.static-page .name, .static-page .avatar, .static-page .member-row, .static-page button.mention { cursor: default; }
.static-page .name:hover { text-decoration: none; }
.static-footer {
  margin: 24px 16px 32px; padding-top: 12px; border-top: 1px solid var(--divider); color: var(--muted); font-size: 13px;
  overflow-wrap: anywhere;
}
.static-viewer {
  position: fixed; inset: 0; z-index: 20; background: rgba(0,0,0,.88);
  display: grid; place-items: center; padding: 24px; cursor: zoom-out;
}
.static-viewer[hidden] { display: none; }
.static-viewer img { max-width: 100%; max-height: 100%; object-fit: contain; }
@media (max-width: 900px) {
  .static-page { display: block; }
  .static-page .panel { border-top: 1px solid var(--divider); }
}
`;

interface Options {
  ticketId: string;
  guild: GuildDTO;
  staff: boolean;
  maxBytes: number;
}

export type TranscriptFile = { html: string; fileName: string } | { tooBig: true };

const PICTURE_SHARES = [0.7, 0.4, 0.15, 0];

export async function renderTranscript(options: Options): Promise<TranscriptFile | null> {
  const data = await loadTicket(options);
  if (!data) return null;
  for (const share of PICTURE_SHARES) {
    const file = await renderFile(data, options, Math.floor(options.maxBytes * share * 0.75));
    if (Buffer.byteLength(file.html) <= options.maxBytes) return file;
  }
  return { tooBig: true };
}

async function loadTicket({ ticketId, staff }: Options) {
  const row = await db().guildTicket.findUnique({
    where: { id: ticketId },
    include: { category: { select: { id: true, bot: true, name: true } } },
  });
  if (!row) return null;
  const { category, ...ticketRow } = row;
  const [ticket, rows, everyone] = await Promise.all([
    fullTicketDTO(ticketRow, false),
    db().archivedMessage.findMany({
      where: { ticketId, isNote: false, ...(staff ? {} : { deleted: false }) },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    }),
    people(ticketId, staff),
  ]);
  return { ticket, category, messages: rows.map((message) => messageDTO(message, staff)), everyone };
}

type TicketData = NonNullable<Awaited<ReturnType<typeof loadTicket>>>;

async function renderFile(
  { ticket, category, messages: archived, everyone }: TicketData,
  { guild, staff }: Options,
  pictureBytes: number,
): Promise<{ html: string; fileName: string }> {
  const files = new FileInliner(pictureBytes);
  const members: MemberDTO[] = [];
  for (const member of everyone.members)
    members.push({ ...member, avatar: await files.inline(member.avatar, null, true) });
  const messages: MessageDTO[] = [];
  for (const message of archived) {
    const voice = !!(message.flags & VOICE_MESSAGE);
    const attachments = [];
    for (const attachment of message.attachments) {
      attachments.push({
        ...attachment,
        url:
          (await files.inline(attachment.url, message.id, isImage(attachment) || (voice && isAudio(attachment)))) ??
          attachment.url,
      });
    }
    messages.push({ ...message, attachments });
  }

  const ticketId = ticket.id;
  const name = ticket.customName ?? ticket.name;
  const status = ticket.deleted ? 'deleted' : ticket.open ? 'open' : 'closed';
  const context: TicketContextValue = {
    guildId: guild.id,
    ticketId,
    ticketName: name,
    members: new Map(members.map((member) => [member.id, member])),
    roles: new Map(everyone.roles.map((role) => [role.id, role])),
    openImage: () => undefined,
    openUser: () => undefined,
    notify: () => undefined,
    offline: true,
  };
  const byId = new Map(messages.map((message) => [message.id, message]));
  const { PUBLIC_URL } = env();
  const link = `${PUBLIC_URL}/g/${guild.id}/${ticketId}`;
  const css = await siteCss();
  const now = new Date();
  const copyNote = staff ? 'Staff copy: deleted messages and edit history included.' : "Copy for the ticket's members.";

  const body = renderToStaticMarkup(
    <TicketContext.Provider value={context}>
      <div className="static-page">
        <header className="chat-header">
          <HashIcon className="channel-icon" />
          <span className="title">{name}</span>
          <span className={`badge ${status}`}>{status}</span>
          <span className="topic">
            {guild.name} · {category?.name ?? 'Deleted category'} · #{ticket.number}
          </span>
        </header>
        <section className="chat">
          <div className="messages">
            <div className="welcome">
              <div className="welcome-icon">
                <HashIcon size={42} />
              </div>
              <h1>Welcome to #{name}!</h1>
              <p>This is the start of the ticket.</p>
            </div>
            {timeline(messages, ticket.events, false, (id) => !!context.members.get(id)?.bot).map((item, i, items) => {
              const { message, event, card, createdAt } = item;
              const previous = items[i - 1];
              const day = createdAt.slice(0, 10);
              const newDay = !previous || previous.createdAt.slice(0, 10) !== day;
              return (
                <Fragment key={message?.id ?? `event-${event?.id}`}>
                  {newDay && (
                    <div className="day">
                      <span>
                        <time dateTime={createdAt} data-style="D">
                          {day}
                        </time>
                      </span>
                    </div>
                  )}
                  {event && (
                    <TicketEvent
                      event={event}
                      ticket={ticket}
                      first={startsGroup(item, previous, newDay)}
                      authorId={item.authorId}
                    >
                      {card && <Message message={card} replyTo={undefined} first />}
                    </TicketEvent>
                  )}
                  {message && (
                    <Message
                      message={message}
                      first={startsGroup(item, previous, newDay)}
                      action={item.action}
                      noticeBy={item.authorId}
                      replyTo={message.reference ? (byId.get(message.reference) ?? null) : undefined}
                    />
                  )}
                </Fragment>
              );
            })}
            {!messages.length && (
              <div className="placeholder" style={{ padding: 32 }}>
                No messages were archived in this ticket.
              </div>
            )}
          </div>
          <footer className="static-footer">
            {copyNote} Saved{' '}
            <time dateTime={now.toISOString()} data-style="f">
              {now.toISOString().slice(0, 16).replace('T', ' ')} UTC
            </time>
            . Online, with live updates while the ticket is open: <a href={link}>{link}</a>
            {files.skipped > 0 && (
              <>
                {' '}
                · {files.skipped} {files.skipped > 1 ? 'files are' : 'file is'} too big to include: open{' '}
                {files.skipped > 1 ? 'them' : 'it'} online.
              </>
            )}
          </footer>
        </section>
        <TicketPanel
          ticket={ticket}
          category={category}
          shown
          pins={messages.filter((message) => message.pinned).reverse()}
        />
      </div>
    </TicketContext.Provider>,
  );

  const assets: string[] = [];
  const numbers = new Map<string, number>();
  const markup = body.replace(
    / (src|href|data-lightbox)="(data:[\w/.+-]+;base64,[A-Za-z0-9+/=]+)"/g,
    (_match, attribute: string, uri: string) => {
      let number = numbers.get(uri);
      if (number === undefined) {
        number = assets.length;
        assets.push(uri);
        numbers.set(uri, number);
      }
      return attribute === 'data-lightbox' ? ' data-lightbox=""' : ` data-asset-${attribute}="${number}"`;
    },
  );

  const head = renderToStaticMarkup(
    <head>
      <meta charSet="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <meta httpEquiv="Content-Security-Policy" content={CSP} />
      <meta name="robots" content="noindex" />
      <meta name="referrer" content="no-referrer" />
      <title>{`#${name} · ${guild.name} · Transcript`}</title>
      <style dangerouslySetInnerHTML={{ __html: css + FILE_CSS }} />
    </head>,
  );
  const html =
    `<!doctype html><html lang="en">${head}<body>${markup}` +
    `<script type="application/json" id="transcript-assets">${JSON.stringify(assets)}</script>` +
    `<script>${TRANSCRIPT_SCRIPT}</script></body></html>`;
  const fileName = `transcript-${name.replace(/[^\w-]+/g, '-').slice(0, 60)}-${ticket.number}.html`;
  return { html, fileName };
}

const CSP = [
  "default-src 'none'",
  `script-src 'sha256-${createHash('sha256').update(TRANSCRIPT_SCRIPT).digest('base64')}'`,
  "style-src 'unsafe-inline' https://fonts.googleapis.com",
  'font-src https://fonts.gstatic.com',
  'img-src data: https:',
  'media-src data: https:',
  "connect-src 'none'",
  "form-action 'none'",
  "base-uri 'none'",
].join('; ');

let css: Promise<string> | undefined;
function siteCss(): Promise<string> {
  css ??= readFile(path.join(process.cwd(), 'src/app/globals.css'), 'utf8').catch((error: unknown) => {
    css = undefined;
    throw error;
  });
  return css;
}

class FileInliner {
  private used = 0;
  private readonly done = new Map<string, string>();
  skipped = 0;

  constructor(private readonly budget: number) {}

  async inline(url: string | null, messageId: string | null, embeddable: boolean): Promise<string | null> {
    if (!url?.startsWith('/files/')) return url;
    const known = this.done.get(url);
    if (known) return known;
    const online = `${env().PUBLIC_URL}${url}`;
    const stored = storedFile(url.slice('/files/'.length).split('/').map(decodeURIComponent));
    const file = stored && storedPath(env().STORAGE_DIR, stored);
    const type = stored && mediaType(stored.name);
    let result = online;
    if (embeddable && file && type && stored.messageId === messageId) {
      const info = await stat(file).catch(() => null);
      if (info?.isFile() && this.used + info.size <= this.budget) {
        this.used += info.size;
        result = `data:${type};base64,${(await readFile(file)).toString('base64')}`;
      } else if (info) {
        this.skipped++;
      }
    }
    this.done.set(url, result);
    return result;
  }
}
