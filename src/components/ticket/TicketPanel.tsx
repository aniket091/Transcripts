'use client';

import type { CategoryDTO, MemberDTO, MessageDTO, TicketDTO } from '@/lib/types';
import { Name, authorName } from '@/components/message/Name';
import { previewText } from '@/components/message/preview';
import { LockOpen, Reply, UserRound } from 'lucide-react';
import { Markdown } from '@/components/message/Markdown';
import { Avatar } from '@/components/ui/Avatar';
import { useTicket } from './TicketContext';
import { Time } from '@/components/ui/Time';
import { duration } from '@/lib/duration';
import { oneLine } from '@/lib/markdown';
import type { ReactNode } from 'react';


interface Step {
  key: string;
  at: string | null;
  person?: string | null;
  title?: string;
  note: ReactNode;
}

function steps(ticket: TicketDTO): Step[] {
  const when = (what: string, date: string | null) => (
    <>
      {what}
      {date && (
        <>
          {' · '}
          <Time date={date} style="calendar" />
        </>
      )}
    </>
  );
  const done: Step[] = [
    { key: 'opened', at: ticket.createdAt, person: ticket.createdById, note: when('Opened', ticket.createdAt) },
  ];
  const open: Step[] = [];
  if (ticket.claimedById)
    done.push({
      key: 'claimed',
      at: ticket.claimedAt,
      person: ticket.claimedById,
      note: when('Claimed', ticket.claimedAt),
    });
  else open.push({ key: 'claimed', at: null, title: 'Nobody', note: ticket.open ? 'Not claimed yet' : 'Not claimed' });
  if (ticket.firstResponseAt)
    done.push({
      key: 'response',
      at: ticket.firstResponseAt,
      title: 'First response',
      note: `${duration(ticket.createdAt, ticket.firstResponseAt)} after opening`,
    });
  else if (ticket.open) open.push({ key: 'response', at: null, title: 'First response', note: 'Not yet' });
  const closes = ticket.events.filter(({ type }) => type === 'closed' || type === 'reopened');
  for (const { id, type, userId, createdAt } of closes)
    done.push(
      type === 'closed'
        ? { key: `closed-${id}`, at: createdAt, person: userId, note: when('Closed', createdAt) }
        : {
            key: `reopened-${id}`,
            at: createdAt,
            title: 'Opened again',
            note: <Time date={createdAt} style="calendar" />,
          },
    );
  const time = (step: Step) => new Date(step.at ?? ticket.createdAt).valueOf();
  return [...done.sort((a, b) => time(a) - time(b)), ...open];
}

function stepIcon(key: string) {
  if (key === 'response') return <Reply size={16} />;
  return key.startsWith('reopened') ? <LockOpen size={16} /> : <UserRound size={16} />;
}

export function TicketPanel({
  ticket,
  category,
  shown,
  pins,
}: {
  ticket: TicketDTO;
  category: CategoryDTO | null;
  shown: boolean;
  pins?: MessageDTO[];
}) {
  const { members, openUser } = useTicket();
  const roleOf = (member: MemberDTO) =>
    member.id === ticket.createdById
      ? 'Creator'
      : member.id === ticket.claimedById
        ? 'Claimed it'
        : ticket.addedMembers.includes(member.id)
          ? 'Added'
          : member.bot
            ? 'Bot'
            : null;
  const people = [...members.values()].sort(
    (a, b) =>
      Number(b.id === ticket.createdById) - Number(a.id === ticket.createdById) ||
      a.displayName.localeCompare(b.displayName),
  );

  return (
    <aside id="ticket-panel" className={shown ? 'panel shown' : 'panel'} aria-label="Ticket details">
      <div>
        <h2>Ticket #{ticket.number}</h2>
        <dl className="facts">
          <div>
            <dt>Category</dt>
            <dd>{category?.name ?? 'Deleted category'}</dd>
          </div>
          {ticket.priority !== 'none' && (
            <div>
              <dt>Priority</dt>
              <dd className={`priority ${ticket.priority}`}>{ticket.priority}</dd>
            </div>
          )}
        </dl>
      </div>
      <div>
        <h2>History</h2>
        <ol className="ticket-history">
          {steps(ticket).map(({ key, person, title, note }) => {
            const member = person ? members.get(person) : undefined;
            return (
              <li key={key}>
                {person ? (
                  <Avatar src={member?.avatar ?? null} size={32} />
                ) : (
                  <span className="step-icon">{stepIcon(key)}</span>
                )}
                <div>
                  {person ? <Name id={person}>{authorName(member, person)}</Name> : <b>{title ?? 'Unknown'}</b>}
                  <div className="step-note">{note}</div>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
      {ticket.topic && (
        <div>
          <h2>Topic</h2>
          <Markdown text={ticket.topic} />
        </div>
      )}
      {ticket.closeReason && (
        <div>
          <h2>Close reason</h2>
          <div className="reason">{ticket.closeReason}</div>
        </div>
      )}
      {!!pins?.length && (
        <div>
          <h2>Pinned ({pins.length})</h2>
          <div className="pin-links">
            {pins.map((message) => (
              <a key={message.id} className="pin-link" href={`#m-${message.id}`}>
                <b>{members.get(message.authorId)?.displayName ?? 'Unknown'}</b>
                <Markdown text={oneLine(previewText(message)) || 'No text'} inline plain />
              </a>
            ))}
          </div>
        </div>
      )}
      <div>
        <h2>People ({people.length})</h2>
        {people.map((member) => (
          <button
            type="button"
            key={member.id}
            className="member-row"
            title={`@${member.username}`}
            onClick={(event) => openUser(member.id, event.currentTarget)}
          >
            <Avatar src={member.avatar} size={32} />
            <div style={{ minWidth: 0 }}>
              <div className="member-name" style={{ color: member.color ?? undefined }}>
                {member.displayName}
              </div>
              {roleOf(member) && <div className="member-role">{roleOf(member)}</div>}
            </div>
          </button>
        ))}
      </div>
    </aside>
  );
}
