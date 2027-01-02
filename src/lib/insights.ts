import { isStaff, type GuildAccess } from './access';
import type { CategoryDTO } from './types';
import { db } from './db';


export interface InsightRow {
  categoryId: number | null;
  open: boolean;
  deleted: boolean;
  createdAt: Date;
  claimedAt: Date | null;
  firstResponseAt: Date | null;
  closedAt: Date | null;
  createdById: string;
  claimedById: string | null;
  closedById: string | null;
}

export interface Timing {
  median: number | null;
  average: number | null;
  count: number;
}

export interface Insights {
  total: number;
  open: number;
  firstResponse: Timing;
  claim: Timing;
  close: Timing;
  categories: {
    id: number | null;
    bot: string | null;
    name: string;
    total: number;
    open: number;
    firstResponse: Timing;
    close: Timing;
  }[];
  staff: { id: string; name: string | null; claimed: number; closed: number; firstResponse: Timing }[];
}

function timing(values: number[]): Timing {
  if (!values.length) return { median: null, average: null, count: 0 };
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
  return { median, average: values.reduce((sum, value) => sum + value, 0) / values.length, count: values.length };
}

const since = (from: Date, to: Date | null) => (to && to >= from ? [to.valueOf() - from.valueOf()] : []);

export function summarize(
  rows: readonly InsightRow[],
  categories: readonly CategoryDTO[],
  names: ReadonlyMap<string, string> = new Map(),
): Insights {
  const all = (pick: (row: InsightRow) => number[], list = rows) => timing(list.flatMap(pick));
  const firstResponse = (row: InsightRow) => since(row.createdAt, row.firstResponseAt);
  const close = (row: InsightRow) => since(row.createdAt, row.closedAt);
  const isOpen = (row: InsightRow) => row.open && !row.deleted;

  const byCategory = new Map<number | null, InsightRow[]>();
  for (const row of rows) {
    const key =
      row.categoryId !== null && categories.some((category) => category.id === row.categoryId) ? row.categoryId : null;
    const list = byCategory.get(key);
    if (list) list.push(row);
    else byCategory.set(key, [row]);
  }
  const people = new Map<string, { claimed: InsightRow[]; closed: number }>();
  const person = (id: string) => people.get(id) ?? people.set(id, { claimed: [], closed: 0 }).get(id)!;
  for (const row of rows) {
    if (row.claimedById) person(row.claimedById).claimed.push(row);
    if (row.closedById && row.closedById !== row.createdById) person(row.closedById).closed++;
  }

  return {
    total: rows.length,
    open: rows.filter(isOpen).length,
    firstResponse: all(firstResponse),
    claim: all((row) => since(row.createdAt, row.claimedAt)),
    close: all(close),
    categories: [...byCategory.entries()]
      .map(([id, list]) => {
        const category = categories.find((known) => known.id === id);
        return {
          id,
          bot: category?.bot ?? null,
          name: category?.name ?? 'Deleted category',
          total: list.length,
          open: list.filter(isOpen).length,
          firstResponse: all(firstResponse, list),
          close: all(close, list),
        };
      })
      .sort((a, b) => b.total - a.total),
    staff: [...people.entries()]
      .map(([id, { claimed, closed }]) => ({
        id,
        name: names.get(id) ?? null,
        claimed: claimed.length,
        closed,
        firstResponse: all(firstResponse, claimed),
      }))
      .sort((a, b) => b.claimed + b.closed - (a.claimed + a.closed)),
  };
}

export async function insightCategories(access: GuildAccess): Promise<CategoryDTO[] | null> {
  const categories = await db().guildTicketCat.findMany({
    where: { guildId: access.guild.id },
    select: { id: true, bot: true, name: true, supportRoles: true },
    orderBy: [{ bot: 'asc' }, { id: 'asc' }],
  });
  const mine = categories.filter((category) => isStaff(access, category));
  if (!access.admin && !mine.length) return null;
  return mine.map(({ id, bot, name }) => ({ id, bot, name }));
}

const NAMES_AT_ONCE = 1000;

export async function serverInsights(
  access: GuildAccess,
  categories: CategoryDTO[],
  days: number | null,
): Promise<Insights> {
  const rows = await db().guildTicket.findMany({
    where: {
      guildId: access.guild.id,
      ...(access.admin ? {} : { categoryId: { in: categories.map((category) => category.id) } }),
      ...(days ? { createdAt: { gte: new Date(Date.now() - days * 86_400_000) } } : {}),
    },
    select: {
      id: true,
      categoryId: true,
      open: true,
      deleted: true,
      createdAt: true,
      claimedAt: true,
      firstResponseAt: true,
      closedAt: true,
      createdById: true,
      claimedById: true,
      closedById: true,
    },
  });
  const where = new Map<string, string>();
  for (const row of rows)
    for (const id of [row.claimedById, row.closedById]) if (id && !where.has(id)) where.set(id, row.id);
  const pairs = [...where].map(([memberId, ticketId]) => ({ ticketId, memberId }));
  const names = new Map<string, string>();
  for (let i = 0; i < pairs.length; i += NAMES_AT_ONCE) {
    const known = await db().archivedMember.findMany({
      where: { OR: pairs.slice(i, i + NAMES_AT_ONCE) },
      select: { memberId: true, displayName: true },
    });
    for (const member of known) names.set(member.memberId, member.displayName);
  }
  return summarize(rows, categories, names);
}
