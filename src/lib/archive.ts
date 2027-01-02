import { Prisma } from '@/generated/prisma/client';
import { ApiError } from './bots';
import { db } from './db';


export async function ownTicket(bot: string, ticketId: string) {
  const ticket = await db().guildTicket.findUnique({ where: { id: ticketId }, select: { bot: true } });
  if (!ticket) throw new ApiError('No such ticket. Send it first.', 404);
  if (ticket.bot !== bot) throw new ApiError('This ticket belongs to another bot.', 403);
}

export async function notElsewhere(ticketId: string, messageId: string) {
  const saved = await db().archivedMessage.findUnique({ where: { id: messageId }, select: { ticketId: true } });
  if (saved && saved.ticketId !== ticketId) throw new ApiError('This message belongs to another ticket.', 403);
}

export async function ownMessage(bot: string, id: string) {
  const message = await db().archivedMessage.findUnique({
    where: { id },
    include: { ticket: { select: { bot: true } } },
  });
  if (!message || message.ticket.bot !== bot) throw new ApiError('No such message.', 404);
  const { ticket: _ticket, ...row } = message;
  return row;
}

type MessageJson = { poll?: unknown; interaction?: unknown; [key: string]: unknown };

export function messageData<T extends MessageJson>(fields: T) {
  return {
    ...fields,
    ...('poll' in fields ? { poll: fields.poll ?? Prisma.DbNull } : {}),
    ...('interaction' in fields ? { interaction: fields.interaction ?? Prisma.DbNull } : {}),
  } as unknown as Omit<Prisma.ArchivedMessageUncheckedCreateInput, 'ticketId'>;
}
