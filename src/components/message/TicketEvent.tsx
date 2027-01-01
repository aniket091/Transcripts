'use client';

import type { TicketDTO, TicketEventDTO, TicketEventType } from '@/lib/types';
import { useTicket } from '@/components/ticket/TicketContext';
import { Avatar } from '@/components/ui/Avatar';
import { Time } from '@/components/ui/Time';
import { duration } from '@/lib/duration';
import { authorName, Name } from './Name';
import { finalClose } from '@/lib/grouping';
import { Notice } from './Message';
import type { ReactNode } from 'react';
import {
  Check,
  Flag,
  FolderInput,
  Hand,
  Lock,
  LockOpen,
  Pencil,
  UserMinus,
  UserPlus,
  X,
  type LucideIcon,
} from 'lucide-react';

const EVENTS: Record<TicketEventType, [LucideIcon, (user: ReactNode, detail: string | null) => ReactNode]> = {
  claimed: [Hand, (user) => <>{user} claimed the ticket.</>],
  released: [Hand, (user) => <>{user} no longer handles the ticket.</>],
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
        The ticket was moved to <b><i>{category}</i></b>.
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
};

/** What the bot posted no message about looks like one of its cards */
const CARDS: Record<TicketEventType, { accent: string; icon?: string; mark?: [LucideIcon, color: string] }> = {
  claimed: { accent: '#5865f2', mark: [Check, '#00e69b'] },
  released: { accent: '#f23f43', mark: [X, '#ff3d51'] },
  closed: { accent: '#f23f43', icon: '#ff3d51' },
  reopened: { accent: '#23a55a', icon: '#00e69b' },
  added: { accent: '#23a55a', icon: '#00e69b' },
  removed: { accent: '#f23f43', icon: '#ff3d51' },
  renamed: { accent: '#5865f2' },
  moved: { accent: '#5865f2' },
  priority: { accent: '#ffa54d', icon: '#ffa54d' },
};

export function TicketEvent({
  event,
  ticket,
  first,
  authorId,
  children,
}: {
  event: TicketEventDTO;
  ticket: TicketDTO;
  first: boolean;
  /** The bot a card is shown as a message of */
  authorId?: string;
  /** The bot's message about the final close */
  children?: ReactNode;
}) {
  const { members } = useTicket();
  const [Icon, text] = EVENTS[event.type];
  const final = !ticket.open && event.id === finalClose(ticket.events)?.id;
  const user = event.userId && (
    <Name id={event.userId} className={final ? '' : 'mention'}>
      {!final && '@'}
      {authorName(members.get(event.userId), event.userId)}
    </Name>
  );
  if (final) {
    const closes = ticket.events.filter(({ type }) => type === 'closed');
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
        {children && (
          <details className="event-card">
            <summary>Bot message</summary>
            {children}
          </details>
        )}
      </section>
    );
  }
  const { accent, icon, mark: [Mark, color] = [] } = CARDS[event.type];
  return (
    <Notice
      date={event.createdAt}
      accent={accent}
      tile={
        <>
          <Icon size={14} color={icon} />
          {Mark && <Mark className="event-mark" size={10} strokeWidth={4} color={color} />}
        </>
      }
      by={first ? authorId : undefined}
      below={
        event.type === 'closed' &&
        event.detail && (
          <div className="md">
            <pre>
              <code>{event.detail}</code>
            </pre>
          </div>
        )
      }
    >
      {text(user, event.detail)}
    </Notice>
  );
}
