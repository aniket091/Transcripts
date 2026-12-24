import type { BotDTO, CategoryDTO, MessageDTO, TicketEventDTO, TicketListItem } from './types';

const GROUP_GAP_MS = 7 * 60_000;
const CLOCK_DRIFT_MS = 5_000;
const CLOSE_CARD_MS = 60_000;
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

export function startsGroup(message: MessageDTO, previous: MessageDTO | undefined, newDay: boolean): boolean {
  return (
    !previous ||
    newDay ||
    previous.authorId !== message.authorId ||
    previous.type === PINNED_MESSAGE ||
    previous.type === POLL_RESULT ||
    new Date(message.createdAt).valueOf() - new Date(previous.createdAt).valueOf() > GROUP_GAP_MS
  );
}

type TimelineItem = { createdAt: string } & (
  | { message: MessageDTO; event?: undefined; card?: undefined }
  | { event: TicketEventDTO; message?: undefined; card?: MessageDTO }
);

function closeCard(event: TicketEventDTO, messages: MessageDTO[], used: Set<MessageDTO>): MessageDTO | undefined {
  if (event.type !== 'closed') return undefined;
  const closed = Date.parse(event.createdAt);
  const card = messages.find((message) => {
    const after = Date.parse(message.createdAt) - closed;
    return after >= -CLOCK_DRIFT_MS && after <= CLOSE_CARD_MS && message.components.length > 0 && !used.has(message);
  });
  if (card) used.add(card);
  return card;
}

export function timeline(messages: MessageDTO[], events: TicketEventDTO[], more = false): TimelineItem[] {
  const start = more ? (messages[0]?.createdAt ?? '') : '';
  const cards = new Set<MessageDTO>();
  const happened = events
    .filter((event) => event.createdAt >= start)
    .map((event) => ({ createdAt: event.createdAt, event, card: closeCard(event, messages, cards) }));
  return [
    ...happened,
    ...messages.filter((message) => !cards.has(message)).map((message) => ({ createdAt: message.createdAt, message })),
  ].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}
