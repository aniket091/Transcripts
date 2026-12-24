'use client';

import type { TicketDTO, TicketEventDTO, TicketEventType } from '@/lib/types';
import { useTicket } from '@/components/ticket/TicketContext';
import { Avatar } from '@/components/ui/Avatar';
import { Time } from '@/components/ui/Time';
import { duration } from '@/lib/duration';
import { authorName, Name } from './Name';
import type { ReactNode } from 'react';
import {
  Archive,
  Flag,
  FolderInput,
  Hand,
  Lock,
  LockOpen,
  Pencil,
  Undo2,
  UserMinus,
  UserPlus,
  type LucideIcon,
} from 'lucide-react';

const EVENTS: Record<TicketEventType, [LucideIcon, (user: ReactNode, detail: string | null) => ReactNode]> = {
  claimed: [Hand, (user) => <>{user} claimed the ticket.</>],
  released: [Undo2, (user) => <>{user} no longer handles the ticket.</>],
  closed: [Lock, (user) => (user ? <>{user} closed the ticket.</> : 'The ticket was closed.')],
  reopened: [LockOpen, () => 'The ticket was opened again.'],
  added: [UserPlus, (user) => <>{user} was added to the ticket.</>],
  removed: [UserMinus, (user) => <>{user} was removed from the ticket.</>],
  renamed: [
    Pencil,
    (_user, name) => (
      <>
        The ticket was renamed to <b>{name}</b>.
      </>
    ),
  ],
  moved: [
    FolderInput,
    (_user, category) => (
      <>
        The ticket was moved to <b>{category}</b>.
      </>
    ),
  ],
  priority: [
    Flag,
    (_user, priority) =>
      priority === 'none' ? (
        'The priority was removed.'
      ) : (
        <>
          The priority was set to <b>{priority}</b>.
        </>
      ),
  ],
  deleted: [Archive, () => 'The ticket was deleted.'],
};

export function TicketEvent({
  event,
  ticket,
  children,
}: {
  event: TicketEventDTO;
  ticket: TicketDTO;
  children?: ReactNode;
}) {
  const { members } = useTicket();
  const [Icon, text] = EVENTS[event.type];
  const user = event.userId && (
    <Name id={event.userId} className="system-author">
      {authorName(members.get(event.userId), event.userId)}
    </Name>
  );
  const card = children && (
    <details className="event-card">
      <summary>Bot message</summary>
      {children}
    </details>
  );
  const closes = ticket.events.filter(({ type }) => type === 'closed');
  if (!ticket.open && event.id === closes.at(-1)?.id) {
    const closer = event.userId ? members.get(event.userId) : undefined;
    return (
      <section className="close-card" aria-label="Ticket closed">
        <header>
          {event.userId ? (
            <Avatar src={closer?.avatar ?? null} size={40} />
          ) : (
            <span className="close-icon">
              <Lock size={20} />
            </span>
          )}
          <div>
            <h2>{text(user, null)}</h2>
            <p>
              <Time date={event.createdAt} style="calendar" /> · {duration(ticket.createdAt, event.createdAt)} after
              opening{closes.length > 1 && ` · closed ${closes.length} times`}
            </p>
          </div>
        </header>
        <div className="close-reason">
          <h3>Reason</h3>
          {event.detail || 'No reason given.'}
        </div>
        {card}
      </section>
    );
  }
  return (
    <>
      <div className="message system">
        <span className="system-icon">
          <Icon size={18} />
        </span>
        <div className="system-text">
          {text(user, event.detail)} <Time className="timestamp" date={event.createdAt} style="calendar" />
          {event.type === 'closed' && event.detail && <div className="event-reason">{event.detail}</div>}
        </div>
      </div>
      {card}
    </>
  );
}
