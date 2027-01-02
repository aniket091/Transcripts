import { botRoute, categoryBody, ids, ok, param } from '@/lib/bots';
import type { Prisma } from '@/generated/prisma/client';
import { db } from '@/lib/db';


type Params = { params: Promise<{ id: string }> };

export const PUT = (request: Request, { params }: Params) =>
  botRoute(request, categoryBody, async (bot, { questions, ...data }) => {
    const sourceId = param(ids.sourceId, (await params).id);
    await db().$transaction(async (tx) => {
      const { id } = await tx.guildTicketCat.upsert({
        where: { bot_sourceId: { bot, sourceId } },
        create: { ...data, bot, sourceId },
        update: data,
        select: { id: true },
      });
      await tx.catQuestion.deleteMany({ where: { categoryId: id } });
      await tx.catQuestion.createMany({
        data: questions.map((question) => ({
          categoryId: id,
          id: question.id,
          options: question.options as Prisma.InputJsonValue[],
        })),
      });
    });
    return ok();
  });

export const DELETE = (request: Request, { params }: Params) =>
  botRoute(request, null, async (bot) => {
    const sourceId = param(ids.sourceId, (await params).id);
    await db().guildTicketCat.deleteMany({ where: { bot, sourceId } });
    return ok();
  });
