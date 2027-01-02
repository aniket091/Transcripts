import { messageData, notElsewhere, ownTicket } from '@/lib/archive';
import { archiveBody, botRoute, ids, ok, param } from '@/lib/bots';
import { db } from '@/lib/db';


type Params = { params: Promise<{ id: string }> };

export const POST = (request: Request, { params }: Params) =>
  botRoute(request, archiveBody, async (bot, { roles, members, message }) => {
    const ticketId = param(ids.snowflake, (await params).id);
    await ownTicket(bot, ticketId);
    await notElsewhere(ticketId, message.id);
    const row = messageData(message);
    await db().$transaction([
      db().$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${ticketId}, 0))`,
      ...roles.map(({ roleId, ...role }) =>
        db().archivedRole.upsert({
          where: { ticketId_roleId: { ticketId, roleId } },
          create: { ...role, roleId, ticketId },
          update: role,
          select: { roleId: true },
        }),
      ),
      ...members.map(({ memberId, ...member }) =>
        db().archivedMember.upsert({
          where: { ticketId_memberId: { ticketId, memberId } },
          create: { ...member, memberId, ticketId },
          update: member,
          select: { memberId: true },
        }),
      ),
      db().archivedMessage.upsert({
        where: { id: message.id },
        create: { ...row, ticketId },
        update: row,
        select: { id: true },
      }),
    ]);
    return ok();
  });
