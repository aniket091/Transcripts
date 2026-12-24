import type { Priority, TicketEventType } from './types';

interface TicketState {
  open: boolean;
  deleted: boolean;
  name: string;
  customName: string | null;
  priority: Priority;
  claimedAt: Date | null;
  claimedById: string | null;
  closedAt: Date | null;
  closedById: string | null;
  closeReason: string | null;
  addedMembers: readonly string[];
  category: string | null;
}

interface TicketEvent {
  type: TicketEventType;
  userId: string | null;
  detail: string | null;
  createdAt: Date;
}

export function ticketEvents(before: TicketState | null, after: TicketState, now = new Date()): TicketEvent[] {
  const events: TicketEvent[] = [];
  const add = (type: TicketEventType, userId: string | null, detail: string | null = null, createdAt = now) =>
    events.push({ type, userId, detail, createdAt });

  if (before && !before.open && after.open) add('reopened', null);
  if (before?.claimedById !== after.claimedById) {
    if (after.claimedById) add('claimed', after.claimedById, null, after.claimedAt ?? now);
    else if (before?.claimedById) add('released', before.claimedById);
  }
  if (before) {
    for (const id of after.addedMembers) if (!before.addedMembers.includes(id)) add('added', id);
    for (const id of before.addedMembers) if (!after.addedMembers.includes(id)) add('removed', id);
    if (before.customName !== after.customName) add('renamed', null, after.customName ?? after.name);
    if (after.category !== null && before.category !== after.category) add('moved', null, after.category);
    if (before.priority !== after.priority) add('priority', null, after.priority);
  }
  if ((before?.open ?? true) && !after.open) add('closed', after.closedById, after.closeReason, after.closedAt ?? now);
  if (before && !before.deleted && after.deleted) add('deleted', null);
  return events;
}
