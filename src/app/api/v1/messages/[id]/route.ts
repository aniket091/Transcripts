import { botRoute, ids, messagePatch, ok, param } from '@/lib/bots';
import { messageData, ownMessage } from '@/lib/archive';
import { db } from '@/lib/db';


type Params = { params: Promise<{ id: string }> };

export const GET = (request: Request, { params }: Params) =>
  botRoute(request, null, async (bot) =>
    ok({ message: await ownMessage(bot, param(ids.snowflake, (await params).id)) }),
  );

export const PATCH = (request: Request, { params }: Params) =>
  botRoute(request, messagePatch, async (bot, patch) => {
    const id = param(ids.snowflake, (await params).id);
    await ownMessage(bot, id);
    await db().archivedMessage.update({ where: { id }, data: messageData(patch) });
    return ok();
  });

export const DELETE = (request: Request, { params }: Params) =>
  botRoute(request, null, async (bot) => {
    const id = param(ids.snowflake, (await params).id);
    await ownMessage(bot, id);
    await db().archivedMessage.delete({ where: { id } });
    return ok();
  });
