import { ApiError, botRoute, ids, ok, param, ticketBody } from '@/lib/bots';
import type { Prisma } from '@/generated/prisma/client';
import { ticketEvents } from '@/lib/events';
import { env } from '@/lib/env';
import { db } from '@/lib/db';


type Params = { params: Promise<{ id: string }> };

export const PUT = (request: Request, { params }: Params) =>
  botRoute(request, ticketBody, async (bot, { categoryId: sourceId, formAnswers, ...data }) => {
    const id = param(ids.snowflake, (await params).id);
    const category =
      sourceId === null
        ? null
        : await db().guildTicketCat.findUnique({
            where: { bot_sourceId: { bot, sourceId } },
            select: { id: true, name: true },
          });
    if (sourceId !== null && !category) throw new ApiError('Send the ticket category first.', 409);
    const row = { ...data, categoryId: category?.id ?? null, formAnswers: formAnswers as Prisma.InputJsonValue[] };
    await db().$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${id}, 0))`;
      const saved = await tx.guildTicket.findUnique({
        where: { id },
        include: { category: { select: { name: true } } },
      });
      if (saved && saved.bot !== bot) throw new ApiError('This ticket belongs to another bot.', 403);
      const before = saved && { ...saved, category: saved.category?.name ?? null };
      const events = ticketEvents(before, { ...data, category: category?.name ?? null });
      await tx.guildTicket.upsert({ where: { id }, create: { ...row, id, bot }, update: row });
      await tx.ticketEvent.createMany({ data: events.map((event) => ({ ...event, ticketId: id })) });
    });
    return ok({ url: `${env().PUBLIC_URL}/g/${data.guildId}/${id}` });
  });
