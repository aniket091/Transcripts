import { canView, isStaff, seesAnswers, type GuildAccess } from './access';
import { isAudio, isImage, isVideo } from '@/components/message/media';
import { hiddenStatuses, type HiddenStatus } from './grouping';
import type { Prisma } from '@/generated/prisma/client';
import type { Has, MessageSearch } from './search';
import { botProfiles } from './bot-profiles';
import { fileUrl } from './files';
import { db } from './db';
import type {
  AttachmentDTO,
  BotDTO,
  CategoryDTO,
  FormAnswer,
  MemberDTO,
  MessageDTO,
  PollDTO,
  Priority,
  ReactionDTO,
  RoleDTO,
  StickerDTO,
  TicketDTO,
  TicketListItem,
} from './types';

const LIST_PAGE = 100;
const LIST_MAX = 1000;
const PAGE_SIZE = 100;

type TicketRow = Prisma.GuildTicketGetPayload<object>;
type MessageRow = Prisma.ArchivedMessageGetPayload<object>;

const str = (value: unknown) => (typeof value === 'string' ? value : null);
const num = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : null);
const record = (value: unknown) =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;

const strings = (value: unknown) =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];

const TEXT_FIELDS = new Set(
  (
    'title description url timestamp name value text icon_url proxy_icon_url proxy_url content label placeholder ' +
    'id sku_id attachment_id content_type'
  ).split(' '),
);
const OBJECT_FIELDS = new Set('provider author footer image thumbnail video media file accessory emoji'.split(' '));
const LIST_FIELDS = new Set('fields items options default_values components'.split(' '));

function tidy(value: unknown): Record<string, unknown>[] {
  const raw = record(value);
  if (!raw) return [];
  const fields = Object.entries(raw).flatMap(([key, field]): [string, unknown][] => {
    if (TEXT_FIELDS.has(key)) return typeof field === 'string' ? [[key, field]] : [];
    if (OBJECT_FIELDS.has(key)) return tidy(field).map((inner) => [key, inner]);
    if (LIST_FIELDS.has(key)) return Array.isArray(field) ? [[key, field.flatMap(tidy)]] : [];
    return [[key, field]];
  });
  return [Object.fromEntries(fields)];
}

function answerDTO(value: unknown): FormAnswer[] {
  const raw = record(value);
  if (!raw || typeof raw.question !== 'string') return [];
  return [
    {
      id: num(raw.id) ?? 0,
      question: raw.question,
      questionStyle: str(raw.questionStyle) ?? 'TextInput',
      answer: str(raw.answer),
      selectedOptions: strings(raw.selectedOptions),
    },
  ];
}

function listItem(row: TicketRow): TicketListItem {
  return {
    id: row.id,
    bot: row.bot,
    name: row.name,
    customName: row.customName,
    number: row.number,
    open: row.open,
    deleted: row.deleted,
    priority: row.priority as Priority,
    categoryId: row.categoryId,
    createdAt: row.createdAt.toISOString(),
    createdById: row.createdById,
    claimedById: row.claimedById,
  };
}

function ticketDTO(row: TicketRow, answers: boolean): Omit<TicketDTO, 'events'> {
  return {
    ...listItem(row),
    guildId: row.guildId,
    claimedById: row.claimedById,
    claimedAt: row.claimedAt?.toISOString() ?? null,
    closedById: row.closedById,
    closedAt: row.closedAt?.toISOString() ?? null,
    closeReason: row.closeReason,
    topic: row.ticketTopic,
    firstResponseAt: row.firstResponseAt?.toISOString() ?? null,
    formAnswers: answers ? row.formAnswers.flatMap(answerDTO) : [],
    addedMembers: row.addedMembers,
    updatedAt: row.updatedAt.toISOString(),
  };
}

function pollDTO(value: unknown): PollDTO | null {
  const poll = record(value);
  if (!poll || !Array.isArray(poll.answers)) return null;
  return {
    question: str(poll.question) ?? '',
    answers: poll.answers.flatMap((raw) => {
      const answer = record(raw);
      if (!answer || num(answer.id) === null) return [];
      const emoji = record(answer.emoji);
      return [
        {
          id: num(answer.id)!,
          text: str(answer.text) ?? '',
          emoji: emoji ? { id: str(emoji.id), name: str(emoji.name), animated: emoji.animated === true } : null,
          votes: num(answer.votes) ?? 0,
        },
      ];
    }),
    multiselect: poll.multiselect === true,
    expiresAt: str(poll.expiresAt),
    finalized: poll.finalized === true,
  };
}

export function messageDTO(row: MessageRow, staff: boolean): MessageDTO {
  const attachments = (row.attachments as unknown[]).flatMap((value): AttachmentDTO[] => {
    const raw = record(value);
    const url = fileUrl(str(raw?.url));
    if (!raw || !url || typeof raw.id !== 'string') return [];
    return [
      {
        id: raw.id,
        name: str(raw.name) ?? 'file',
        contentType: str(raw.contentType),
        size: num(raw.size),
        width: num(raw.width),
        height: num(raw.height),
        url,
        saved: url.startsWith('/files/'),
        description: str(raw.description),
        duration: num(raw.duration),
        waveform: str(raw.waveform),
      },
    ];
  });
  const reactions = (row.reactions as unknown[]).flatMap((value): ReactionDTO[] => {
    const raw = record(value);
    const users = strings(raw?.users);
    return raw && typeof raw.emoji === 'string' && users.length
      ? [{ emoji: raw.emoji, name: str(raw.name), animated: raw.animated === true, users }]
      : [];
  });
  const stickers = (row.stickers as unknown[]).flatMap((value): StickerDTO[] => {
    const raw = record(value);
    return raw && typeof raw.id === 'string'
      ? [{ id: raw.id, name: str(raw.name) ?? 'Sticker', format: num(raw.format) ?? 1 }]
      : [];
  });
  const interaction = record(row.interaction);
  return {
    id: row.id,
    authorId: row.authorId,
    content: row.content.at(-1) ?? '',
    history: staff ? row.content.slice(0, -1) : [],
    attachments,
    embeds: row.embeds.flatMap(tidy),
    components: row.components.flatMap(tidy),
    reactions,
    reference: row.reference,
    edited: row.edited,
    deleted: row.deleted,
    pinned: row.pinned,
    forward: row.forward,
    type: row.type,
    flags: row.flags,
    stickers,
    poll: pollDTO(row.poll),
    interaction:
      interaction && typeof interaction.userId === 'string'
        ? { userId: interaction.userId, type: num(interaction.type), name: str(interaction.name) }
        : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export interface Standing {
  kind: 'admin' | 'staff' | 'member';
  categories: string[];
}

async function visibility(access: GuildAccess) {
  const categories = await db().guildTicketCat.findMany({
    where: { guildId: access.guild.id },
    select: { id: true, bot: true, name: true, supportRoles: true },
    orderBy: [{ bot: 'asc' }, { id: 'asc' }],
  });
  const staffOf = categories.filter((category) => isStaff(access, category));
  const where: Prisma.GuildTicketWhereInput = access.admin
    ? {}
    : {
        OR: [
          { createdById: access.userId },
          { claimedById: access.userId },
          { addedMembers: { has: access.userId } },
          { categoryId: { in: staffOf.map((category) => category.id) } },
        ],
      };
  const standing: Standing = access.admin
    ? { kind: 'admin', categories: [] }
    : staffOf.length
      ? { kind: 'staff', categories: [...new Set(staffOf.map((category) => category.name))] }
      : { kind: 'member', categories: [] };
  return { categories, where, standing };
}

async function sources(
  guildId: string,
  visible: Prisma.GuildTicketWhereInput,
  all: readonly CategoryDTO[],
): Promise<{ bots: BotDTO[]; categories: CategoryDTO[] }> {
  const rows = await db().guildTicket.groupBy({
    by: ['bot', 'categoryId'],
    where: { guildId, AND: [visible] },
    orderBy: { bot: 'asc' },
  });
  const used = new Set(rows.map((row) => row.categoryId));
  return {
    bots: await botProfiles(rows.map((row) => row.bot)),
    categories: all.filter((category) => used.has(category.id)).map(({ id, bot, name }) => ({ id, bot, name })),
  };
}

export interface TicketList {
  bots: BotDTO[];
  categories: CategoryDTO[];
  tickets: TicketListItem[];
  more: boolean;
  standing: Standing;
}

interface ListQuery {
  bot?: string;
  search?: string;
  status?: 'open' | 'closed' | 'deleted';
  hide?: HiddenStatus[];
  categoryId?: number;
  priority?: Priority;
  claimedByMe?: boolean;
  offset?: number;
  limit?: number;
}

export function listQuery(params: URLSearchParams): ListQuery {
  const status = params.get('status');
  const priority = params.get('priority');
  const category = Number(params.get('category'));
  const offset = Number(params.get('offset'));
  const limit = Number(params.get('limit'));
  const hide = hiddenStatuses(params.get('hide'));
  return {
    bot: params.get('bot')?.slice(0, 32) || undefined,
    search: params.get('q')?.slice(0, 100) || undefined,
    status: status === 'open' || status === 'closed' || status === 'deleted' ? status : undefined,
    hide: hide.length ? hide : undefined,
    categoryId: params.get('category') && Number.isSafeInteger(category) ? category : undefined,
    priority:
      priority === 'low' || priority === 'medium' || priority === 'high' || priority === 'none' ? priority : undefined,
    claimedByMe: params.get('claimed') === 'me' || undefined,
    offset: Number.isSafeInteger(offset) && offset > 0 ? offset : undefined,
    limit: Number.isSafeInteger(limit) && limit > 0 ? Math.min(limit, LIST_MAX) : undefined,
  };
}

export async function listTickets(access: GuildAccess, list: ListQuery = {}): Promise<TicketList> {
  const guildId = access.guild.id;
  const { categories, where: visible, standing } = await visibility(access);
  const query = list.search?.trim();
  const matches: Prisma.GuildTicketWhereInput = !query
    ? {}
    : {
        OR: [
          { name: { contains: query, mode: 'insensitive' } },
          { customName: { contains: query, mode: 'insensitive' } },
          ...(/^\d{1,9}$/.test(query) ? [{ number: Number(query) }] : []),
          ...(/^\d{17,20}$/.test(query) ? [{ createdById: query }] : []),
        ],
      };
  const filters: Prisma.GuildTicketWhereInput = {
    ...(list.status === 'open'
      ? { open: true, deleted: false }
      : list.status === 'closed'
        ? { open: false, deleted: false }
        : list.status === 'deleted'
          ? { deleted: true }
          : {}),
    ...(list.bot ? { bot: list.bot } : {}),
    ...(list.categoryId !== undefined ? { categoryId: list.categoryId } : {}),
    ...(list.priority ? { priority: list.priority } : {}),
    ...(list.claimedByMe ? { claimedById: access.userId } : {}),
  };
  const shown: Prisma.GuildTicketWhereInput[] = [
    ...(list.hide?.includes('closed') ? [{ OR: [{ open: true }, { deleted: true }] }] : []),
    ...(list.hide?.includes('deleted') ? [{ deleted: false }] : []),
  ];
  const take = list.limit ?? LIST_PAGE;
  const [source, rows] = await Promise.all([
    sources(guildId, visible, categories),
    db().guildTicket.findMany({
      where: { guildId, AND: [visible, matches, filters, ...shown] },
      orderBy: [{ open: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
      skip: list.offset ?? 0,
      take: take + 1,
    }),
  ]);
  return {
    ...source,
    tickets: rows.slice(0, take).map(listItem),
    more: rows.length > take,
    standing,
  };
}

interface ServerSummary {
  bots: BotDTO[];
  standing: Standing;
  counts: { open: number; closed: number; deleted: number };
  recent: TicketListItem[];
  categories: CategoryDTO[];
}

export async function serverSummary(access: GuildAccess): Promise<ServerSummary> {
  const { categories, where, standing } = await visibility(access);
  const base: Prisma.GuildTicketWhereInput = { guildId: access.guild.id, AND: [where] };
  const [source, open, closed, deleted, recent] = await Promise.all([
    sources(access.guild.id, where, categories),
    db().guildTicket.count({ where: { ...base, open: true, deleted: false } }),
    db().guildTicket.count({ where: { ...base, open: false, deleted: false } }),
    db().guildTicket.count({ where: { ...base, deleted: true } }),
    db().guildTicket.findMany({ where: base, orderBy: { createdAt: 'desc' }, take: 10 }),
  ]);
  return {
    ...source,
    standing,
    counts: { open, closed, deleted },
    recent: recent.map(listItem),
  };
}

const OPTION_STYLES = new Set(['StringSelect', 'RadioGroup', 'CheckboxGroup']);

export function optionLabels(answers: FormAnswer[], questions: { id: number; options: unknown[] }[]): FormAnswer[] {
  return answers.map((answer) => {
    if (!OPTION_STYLES.has(answer.questionStyle)) return answer;
    const options = questions.find((question) => question.id === answer.id)?.options.map(record) ?? [];
    const label = (value: string) => str(options.find((option) => option?.value === value)?.label) ?? value;
    return { ...answer, labels: (answer.selectedOptions ?? []).map(label) };
  });
}

async function withOptionLabels(categoryId: number | null, answers: FormAnswer[]): Promise<FormAnswer[]> {
  if (categoryId === null || !answers.some((answer) => OPTION_STYLES.has(answer.questionStyle))) return answers;
  return optionLabels(
    answers,
    await db().catQuestion.findMany({ where: { categoryId }, select: { id: true, options: true } }),
  );
}

export async function fullTicketDTO(row: TicketRow, answers: boolean): Promise<TicketDTO> {
  const ticket = ticketDTO(row, answers);
  const [formAnswers, events] = await Promise.all([
    withOptionLabels(row.categoryId, ticket.formAnswers),
    db().ticketEvent.findMany({ where: { ticketId: row.id }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] }),
  ]);
  return {
    ...ticket,
    formAnswers,
    // tickets archived before 2027 can still have a "deleted" event, which isn't shown
    events: events.flatMap(({ id, type, userId, detail, createdAt }) =>
      type === 'deleted' ? [] : [{ id, type, userId, detail, createdAt: createdAt.toISOString() }],
    ),
  };
}

export async function viewTicket(
  access: GuildAccess,
  ticketId: string,
): Promise<{ ticket: TicketDTO; category: CategoryDTO | null; staff: boolean; answers: boolean } | null> {
  if (!/^\d{17,20}$/.test(ticketId)) return null;
  const row = await db().guildTicket.findUnique({
    where: { id: ticketId },
    include: { category: { select: { id: true, bot: true, name: true, supportRoles: true } } },
  });
  if (!row || row.guildId !== access.guild.id || !canView(access, row, row.category)) return null;
  const { category, ...ticket } = row;
  const answers = seesAnswers(access, row, category);
  return {
    ticket: await fullTicketDTO(ticket, answers),
    category: category && { id: category.id, bot: category.bot, name: category.name },
    staff: isStaff(access, category, row),
    answers,
  };
}

interface PageCursor {
  createdAt: Date;
  id: string;
}

export async function messagePage(
  ticketId: string,
  staff: boolean,
  before?: PageCursor,
): Promise<{ messages: MessageDTO[]; more: boolean }> {
  const rows = await db().archivedMessage.findMany({
    where: {
      ticketId,
      isNote: false,
      ...(staff ? {} : { deleted: false }),
      ...(before
        ? { OR: [{ createdAt: { lt: before.createdAt } }, { createdAt: before.createdAt, id: { lt: before.id } }] }
        : {}),
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: PAGE_SIZE + 1,
  });
  const more = rows.length > PAGE_SIZE;
  return {
    messages: rows
      .slice(0, PAGE_SIZE)
      .reverse()
      .map((row) => messageDTO(row, staff)),
    more,
  };
}

const CHANGES_PAGE = 200;
const CHANGES_PAGES = 5;
export const CHANGES_LIMIT = CHANGES_PAGE * CHANGES_PAGES;

interface MessageChanges {
  changed: MessageDTO[];
  removed: { id: string; updatedAt: string }[];
}

export async function changedMessages(ticketId: string, staff: boolean, since: Date): Promise<MessageChanges> {
  const rows: MessageRow[] = [];
  let after: { updatedAt: Date; id: string } | null = null;
  for (let page = 0; page < CHANGES_PAGES; page++) {
    const batch: MessageRow[] = await db().archivedMessage.findMany({
      where: {
        ticketId,
        isNote: false,
        ...(after
          ? { OR: [{ updatedAt: { gt: after.updatedAt } }, { updatedAt: after.updatedAt, id: { gt: after.id } }] }
          : { updatedAt: { gte: since } }),
      },
      orderBy: [{ updatedAt: 'asc' }, { id: 'asc' }],
      take: CHANGES_PAGE,
    });
    rows.push(...batch);
    const last = batch.at(-1);
    if (batch.length < CHANGES_PAGE || !last) break;
    after = { updatedAt: last.updatedAt, id: last.id };
  }
  const changes: MessageChanges = { changed: [], removed: [] };
  for (const row of rows) {
    if (row.deleted && !staff) changes.removed.push({ id: row.id, updatedAt: row.updatedAt.toISOString() });
    else changes.changed.push(messageDTO(row, staff));
  }
  return changes;
}

const PIN_LIMIT = 50;

export async function pinnedMessages(ticketId: string, staff: boolean): Promise<MessageDTO[]> {
  const rows = await db().archivedMessage.findMany({
    where: { ticketId, pinned: true, isNote: false, ...(staff ? {} : { deleted: false }) },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: PIN_LIMIT,
  });
  return rows.map((row) => messageDTO(row, staff));
}

export async function staffNotes(ticketId: string): Promise<MessageDTO[]> {
  const rows = await db().archivedMessage.findMany({
    where: { ticketId, isNote: true },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: 500,
  });
  return rows.reverse().map((row) => messageDTO(row, true));
}

const SEARCH_RESULTS = 50;
const SEARCH_BATCH = 1000;

const MEDIA = { image: isImage, video: isVideo, sound: isAudio };

export async function searchMessages(
  ticketId: string,
  staff: boolean,
  { text, from, mentions, has, before: until, after, during, author, pinned }: MessageSearch,
): Promise<{ messages: MessageDTO[]; more: boolean }> {
  const needle = text.toLowerCase();
  const embeds = has.includes('embed');
  const files = has.some((kind) => kind !== 'embed' && kind !== 'link');
  const found: string[] = [];
  let before: PageCursor | null = null;
  for (;;) {
    const rows: {
      id: string;
      createdAt: Date;
      content: string[];
      attachments: Prisma.JsonValue[];
      embeds?: Prisma.JsonValue[];
    }[] = await db().archivedMessage.findMany({
      where: {
        ticketId,
        isNote: false,
        ...(staff ? {} : { deleted: false }),
        ...(from.length ? { authorId: { in: from } } : {}),
        ...(author.length === 1 ? { member: { bot: author[0] === 'bot' } } : {}),
        ...(pinned === null ? {} : { pinned }),
        AND: [
          until ? { createdAt: { lt: until } } : {},
          after ? { createdAt: { gte: after } } : {},
          during.length ? { OR: during.map(({ from, to }) => ({ createdAt: { gte: from, lt: to } })) } : {},
          has.length && !has.includes('link')
            ? {
                OR: [
                  ...(embeds ? [{ embeds: { isEmpty: false } }] : []),
                  ...(files ? [{ attachments: { isEmpty: false } }] : []),
                ],
              }
            : {},
        ],
        ...(before
          ? { OR: [{ createdAt: { lt: before.createdAt } }, { createdAt: before.createdAt, id: { lt: before.id } }] }
          : {}),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { id: true, createdAt: true, content: true, attachments: true, embeds },
      take: SEARCH_BATCH,
    });
    for (const row of rows) {
      const content = row.content.at(-1) ?? '';
      const attached = row.attachments.map((file) => {
        const raw = record(file);
        return { name: str(raw?.name) ?? '', contentType: str(raw?.contentType) };
      });
      const includes = (kind: Has) => {
        if (kind === 'link') return /https?:\/\//i.test(content);
        if (kind === 'embed') return !!row.embeds?.length;
        return kind === 'file' ? attached.length > 0 : attached.some(MEDIA[kind]);
      };
      if (
        [content, ...attached.map((file) => file.name)].join('\n').toLowerCase().includes(needle) &&
        (!has.length || has.some(includes)) &&
        (!mentions.length || mentions.some((id) => content.includes(`<@${id}>`) || content.includes(`<@!${id}>`)))
      )
        found.push(row.id);
      if (found.length > SEARCH_RESULTS) break;
    }
    const last = rows.at(-1);
    if (found.length > SEARCH_RESULTS || rows.length < SEARCH_BATCH || !last) break;
    before = { createdAt: last.createdAt, id: last.id };
  }
  const ids = found.slice(0, SEARCH_RESULTS);
  const rows = await db().archivedMessage.findMany({
    where: { id: { in: ids } },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  });
  return { messages: rows.map((row) => messageDTO(row, staff)), more: found.length > SEARCH_RESULTS };
}

export async function ticketChanges(ticketId: string, since: Date, answers: boolean): Promise<TicketDTO | null> {
  const row = await db().guildTicket.findFirst({ where: { id: ticketId, updatedAt: { gte: since } } });
  return row && fullTicketDTO(row, answers);
}

export async function people(ticketId: string, staff: boolean): Promise<{ members: MemberDTO[]; roles: RoleDTO[] }> {
  const [members, roles, visible] = await Promise.all([
    db().archivedMember.findMany({ where: { ticketId }, include: { hoistRole: { select: { hexColor: true } } } }),
    db().archivedRole.findMany({ where: { ticketId }, orderBy: [{ position: 'desc' }, { roleId: 'asc' }] }),
    staff ? null : visiblePeople(ticketId),
  ]);
  const color = (hex: string | null | undefined) => (hex && hex !== '#000000' ? hex : null);
  const seen = new Set(members.map((member) => member.memberId));
  const others = await elsewhere(ticketId, seen);
  return {
    members: [...members, ...others]
      .filter((member) => !visible || !seen.has(member.memberId) || visible.has(member.memberId))
      .map((member) => {
        const own = roles.filter((role) => member.roles.includes(role.roleId));
        return {
          id: member.memberId,
          username: member.username,
          displayName: member.displayName,
          bot: member.bot,
          avatar: fileUrl(member.avatar),
          color: own.map((role) => color(role.hexColor)).find(Boolean) ?? color(member.hoistRole?.hexColor),
          roles: own.map((role) => role.roleId),
          createdAt: snowflakeDate(member.memberId).toISOString(),
        };
      }),
    roles: roles.map((role) => ({ id: role.roleId, name: role.name, color: color(role.hexColor) })),
  };
}

async function elsewhere(ticketId: string, seen: ReadonlySet<string>) {
  const ticket = await db().guildTicket.findUnique({
    where: { id: ticketId },
    select: {
      guildId: true,
      createdById: true,
      claimedById: true,
      closedById: true,
      addedMembers: true,
      events: { select: { userId: true } },
    },
  });
  if (!ticket) return [];
  const ids = [
    ticket.createdById,
    ticket.claimedById,
    ticket.closedById,
    ...ticket.addedMembers,
    ...ticket.events.map((event) => event.userId),
  ].filter((id): id is string => !!id && !seen.has(id));
  if (!ids.length) return [];
  const found = await Promise.all(
    [...new Set(ids)].map((memberId) =>
      db().archivedMember.findFirst({
        where: { memberId, ticket: { guildId: ticket.guildId } },
        orderBy: { ticket: { createdAt: 'desc' } },
      }),
    ),
  );
  return found.flatMap((member) => (member ? [{ ...member, roles: [], hoistRole: null }] : []));
}

export function snowflakeDate(id: string): Date {
  return new Date(Number((BigInt(id) >> 22n) + 1_420_070_400_000n));
}

const MENTIONED = /<@!?(\d{17,20})>/g;

type PeopleRow = Pick<MessageRow, 'authorId' | 'content' | 'interaction' | 'reactions'>;

function peopleOf(row: PeopleRow, versions: 'latest' | 'all', into: Set<string>) {
  into.add(row.authorId);
  for (const text of versions === 'all' ? row.content : [row.content.at(-1) ?? ''])
    for (const [, id] of text.matchAll(MENTIONED)) if (id) into.add(id);
  const user = record(row.interaction)?.userId;
  if (typeof user === 'string') into.add(user);
  for (const reaction of row.reactions as unknown[]) {
    const users = record(reaction)?.users;
    if (Array.isArray(users)) for (const id of users) if (typeof id === 'string') into.add(id);
  }
}

const PEOPLE_FIELDS = { authorId: true, content: true, interaction: true, reactions: true } as const;

async function visiblePeople(ticketId: string): Promise<Set<string>> {
  const [ticket, hiding, authors] = await Promise.all([
    db().guildTicket.findUnique({
      where: { id: ticketId },
      select: {
        createdById: true,
        claimedById: true,
        closedById: true,
        addedMembers: true,
        events: { select: { userId: true } },
      },
    }),
    db().archivedMessage.findMany({
      where: { ticketId, OR: [{ deleted: true }, { edited: true }, { isNote: true }] },
      select: { ...PEOPLE_FIELDS, deleted: true, isNote: true },
    }),
    db().archivedMessage.findMany({
      where: { ticketId, deleted: false, isNote: false },
      distinct: ['authorId'],
      select: { authorId: true },
    }),
  ]);
  const visible = new Set<string>(
    [
      ticket?.createdById,
      ticket?.claimedById,
      ticket?.closedById,
      ...(ticket?.addedMembers ?? []),
      ...(ticket?.events.map((event) => event.userId) ?? []),
      ...authors.map((row) => row.authorId),
    ].filter((id): id is string => !!id),
  );
  const suspects = new Set<string>();
  for (const row of hiding) {
    if (!row.deleted && !row.isNote) peopleOf(row, 'latest', visible);
    peopleOf(row, 'all', suspects);
  }
  for (const id of visible) suspects.delete(id);
  const members = await db().archivedMember.findMany({ where: { ticketId }, select: { memberId: true } });
  for (const { memberId } of members) if (!suspects.has(memberId)) visible.add(memberId);
  if (!suspects.size) return visible;
  const shown = new Set<string>();
  for (const row of await db().archivedMessage.findMany({
    where: { ticketId, deleted: false, isNote: false },
    select: PEOPLE_FIELDS,
  }))
    peopleOf(row, 'latest', shown);
  for (const id of suspects) if (shown.has(id)) visible.add(id);
  return visible;
}
