import type { BotDTO, CategoryDTO, MessageDTO, TicketEventDTO, TicketListItem } from './types';
import { mentionedIds } from './mentions';

const GROUP_GAP_MS = 7 * 60_000;
const CLOCK_DRIFT_MS = 5_000;
const BOT_MESSAGE_MS = 60_000;
export const PINNED_MESSAGE = 6;
export const POLL_RESULT = 46;

export const HIDDEN_COOKIE = 'hidden-tickets';
export type HiddenStatus = 'closed' | 'deleted';

export function hiddenStatuses(value: string | null | undefined): HiddenStatus[] {
  const parts = value?.split('.') ?? [];
  return (['closed', 'deleted'] as const).filter((status) => parts.includes(status));
}

export interface TicketSource {
  bots: BotDTO[];
  categories: CategoryDTO[];
  tickets: TicketListItem[];
}

interface TicketGroup {
  key: string;
  bot: string;
  name: string;
  tickets: TicketListItem[];
}

export function groupTickets({ bots, categories, tickets }: TicketSource): { bot: BotDTO; groups: TicketGroup[] }[] {
  const groups = new Map<string, TicketGroup>();
  for (const { id, bot, name } of categories) groups.set(String(id), { key: String(id), bot, name, tickets: [] });
  for (const { id: bot } of bots)
    groups.set(`none:${bot}`, { key: `none:${bot}`, bot, name: 'Deleted category', tickets: [] });
  for (const ticket of tickets)
    (groups.get(String(ticket.categoryId)) ?? groups.get(`none:${ticket.bot}`))?.tickets.push(ticket);
  const filled = [...groups.values()].filter((group) => group.tickets.length);
  return bots
    .map((bot) => ({ bot, groups: filled.filter((group) => group.bot === bot.id) }))
    .filter((section) => section.groups.length);
}

/** Discord's own lines: someone pinned a message, or a poll ended */
export const isNotice = ({ type }: MessageDTO) => type === PINNED_MESSAGE || type === POLL_RESULT;

/** The close the ticket ended with, if it wasn't opened again */
export function finalClose(events: TicketEventDTO[]): TicketEventDTO | undefined {
  const last = events.findLast(({ type }) => type === 'closed' || type === 'reopened');
  return last?.type === 'closed' ? last : undefined;
}

export function startsGroup(item: TimelineItem, previous: TimelineItem | undefined, newDay: boolean): boolean {
  return (
    !previous ||
    newDay ||
    previous.authorId !== item.authorId ||
    new Date(item.createdAt).valueOf() - new Date(previous.createdAt).valueOf() > GROUP_GAP_MS
  );
}

/** `authorId` of an event or a notice is the bot it is shown as a message of, and `action` marks a message about an event */
type TimelineItem = { createdAt: string; authorId?: string } & (
  | { message: MessageDTO; action: boolean; event?: undefined; card?: undefined }
  | { event: TicketEventDTO; action?: undefined; message?: undefined; card?: MessageDTO }
);

/** Whether a message was posted right after an event, or just before it by the bot's clock */
function follows(event: TicketEventDTO, message: MessageDTO): boolean {
  const after = Date.parse(message.createdAt) - Date.parse(event.createdAt);
  return after >= -CLOCK_DRIFT_MS && after <= BOT_MESSAGE_MS;
}

/** The bot's own messages about this. They also say who did it, so showing the event would only repeat it */
function announcements(event: TicketEventDTO, messages: MessageDTO[]): MessageDTO[] {
  const { type, userId, detail } = event;
  if (type === 'closed') return []; // has its own card
  return messages.filter((message) => {
    const { embeds, components } = message;
    if ((!embeds.length && !components.length) || !follows(event, message)) return false;
    const text = JSON.stringify([embeds, components]);
    return (
      new RegExp(`\\b${type}\\b`).test(text) &&
      (!userId || mentionedIds({ content: '', embeds, components }).includes(userId)) &&
      (!detail || text.includes(JSON.stringify(`**${detail}**`).slice(1, -1)))
    );
  });
}

function closeCard(
  event: TicketEventDTO,
  messages: MessageDTO[],
  used: Set<MessageDTO>,
  actions: ReadonlySet<MessageDTO>,
): MessageDTO | undefined {
  if (event.type !== 'closed') return undefined;
  const card = messages.find(
    (message) => follows(event, message) && message.components.length > 0 && !used.has(message) && !actions.has(message),
  );
  if (card) used.add(card);
  return card;
}

export function timeline(
  messages: MessageDTO[],
  events: TicketEventDTO[],
  more = false,
  isBot: (id: string) => boolean = () => false,
): TimelineItem[] {
  const start = more ? (messages[0]?.createdAt ?? '') : '';
  const cards = new Set<MessageDTO>();
  // shortcut: takes the first bot that posted a card, the API would have to send the ticket bot's user ID to be sure
  const botId = messages.find(
    ({ authorId, embeds, components }) => (embeds.length || components.length) && isBot(authorId),
  )?.authorId;
  const actions = new Set<MessageDTO>();
  const final = finalClose(events);
  const happened = events
    .filter((event) => {
      if (event.createdAt < start) return false;
      const about = announcements(event, messages);
      for (const message of about) actions.add(message);
      return !about.length;
    })
    .map((event) => ({
      createdAt: event.createdAt,
      authorId: event === final ? undefined : botId,
      event,
      card: closeCard(event, messages, cards, actions),
    }));
  return [
    ...happened,
    ...messages
      .filter((message) => !cards.has(message))
      .map((message) => ({
        createdAt: message.createdAt,
        authorId: isNotice(message) ? botId : message.authorId,
        message,
        action: actions.has(message),
      })),
  ].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}
