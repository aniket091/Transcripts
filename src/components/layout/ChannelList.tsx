'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { groupTickets, type TicketSource } from '@/lib/grouping';
import { useHiddenTickets } from './HiddenTickets';
import { TicketIcon } from '@/components/ui/icons';
import type { TicketListItem } from '@/lib/types';
import { Bot, ChevronDown } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { useParams } from 'next/navigation';
import Link from 'next/link';


const REFRESH_MS = 30_000;
const PAGE = 100;

function statusOf(ticket: TicketListItem) {
  return ticket.deleted ? 'deleted' : ticket.open ? 'open' : 'closed';
}

interface Page extends TicketSource {
  more: boolean;
}

export function ChannelList({ guildId, ...initial }: Page & { guildId: string }) {
  const { ticketId } = useParams<{ ticketId?: string }>() ?? {};
  const [list, setList] = useState<Page>(initial);
  const { hidden } = useHiddenTickets();
  const [loadingMore, setLoadingMore] = useState(false);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const latest = useRef({ list, hidden });
  const loaded = useRef(hidden);
  useEffect(() => {
    latest.current = { list, hidden };
  }, [list, hidden]);

  const load = useCallback(
    async (params: string): Promise<Page | null> => {
      try {
        const response = await fetch(`/api/g/${guildId}/tickets?hide=${hidden.join('.')}&${params}`, {
          cache: 'no-store',
        });
        return response.ok ? ((await response.json()) as Page) : null;
      } catch {
        return null;
      }
    },
    [guildId, hidden],
  );

  useEffect(() => {
    let live = true;
    const refresh = async () => {
      if (document.visibilityState !== 'visible') return;
      const page = await load(`limit=${Math.max(latest.current.list.tickets.length, PAGE)}`);
      if (live && page) setList(page);
    };
    const run = () => void refresh();
    if (loaded.current !== hidden) {
      loaded.current = hidden;
      run();
    }
    const timer = setInterval(run, REFRESH_MS);
    document.addEventListener('visibilitychange', run);
    return () => {
      live = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', run);
    };
  }, [load, hidden]);

  const loadMore = async () => {
    setLoadingMore(true);
    const page = await load(`offset=${latest.current.list.tickets.length}`);
    setLoadingMore(false);
    if (!page || latest.current.hidden !== hidden) return;
    setList((current) => {
      const known = new Set(current.tickets.map((ticket) => ticket.id));
      return { ...page, tickets: [...current.tickets, ...page.tickets.filter((ticket) => !known.has(ticket.id))] };
    });
  };

  const sections = useMemo(() => {
    const shown = list.tickets.filter((ticket) => !hidden.some((status) => status === statusOf(ticket)));
    return groupTickets({ ...list, tickets: shown });
  }, [list, hidden]);
  const severalBots = list.bots.length > 1;

  const toggle = (key: string) =>
    setCollapsed((current) => {
      const next = new Set(current);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  const ticketLink = (ticket: TicketListItem) => {
    const current = ticket.id === ticketId;
    const status = statusOf(ticket);
    const priority = ticket.priority === 'none' ? '' : ` · ${ticket.priority} priority`;
    return (
      <Link
        key={ticket.id}
        href={`/g/${guildId}/${ticket.id}`}
        className={`channel${current ? ' active' : ''}${status === 'open' ? ' open' : ''}`}
        title={`#${ticket.number} · ${status}${priority}`}
        aria-current={current ? 'page' : undefined}
      >
        <TicketIcon ticket={ticket} />
        <span className="channel-name">{ticket.customName ?? ticket.name}</span>
        {status === 'open' && <span className="channel-dot" role="img" aria-label="Open" />}
      </Link>
    );
  };

  return (
    <nav className="channels" aria-label="Tickets">
      {!sections.length && (
        <div className="empty-list">
          {hidden.length
            ? `No tickets here. The ${hidden.join(' and ')} ones are hidden. Click your name below to show them.`
            : 'No tickets you can see here.'}
        </div>
      )}
      {sections.map(({ bot, groups }) => {
        const botKey = `bot:${bot.id}`;
        const botClosed = severalBots && collapsed.has(botKey);
        return (
          <section key={bot.id} className={botClosed ? 'bot-section collapsed' : 'bot-section'}>
            {severalBots && (
              <button type="button" className="bot-name" onClick={() => toggle(botKey)} aria-expanded={!botClosed}>
                {bot.avatar ? <Avatar src={bot.avatar} size={18} /> : <Bot size={16} />}
                <span>{bot.name}</span>
                <ChevronDown size={16} />
              </button>
            )}
            {groups.map((group) => {
              const closed = botClosed || collapsed.has(group.key);
              const tickets = closed ? group.tickets.filter((ticket) => ticket.id === ticketId) : group.tickets;
              if (botClosed && !tickets.length) return null;
              return (
                <div key={group.key} className={closed ? 'category collapsed' : 'category'}>
                  <button
                    type="button"
                    className="category-name"
                    onClick={() => toggle(botClosed ? botKey : group.key)}
                    aria-expanded={!closed}
                  >
                    <ChevronDown size={16} />
                    <span>{group.name}</span>
                  </button>
                  <div key={String(closed)} className="category-tickets">
                    {tickets.map(ticketLink)}
                  </div>
                </div>
              );
            })}
          </section>
        );
      })}
      {list.more && (
        <button type="button" className="load-more" onClick={loadMore} disabled={loadingMore}>
          {loadingMore ? 'Loading…' : 'Load more tickets'}
        </button>
      )}
    </nav>
  );
}
