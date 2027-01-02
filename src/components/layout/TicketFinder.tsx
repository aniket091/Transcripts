'use client';

import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import type { BotDTO, CategoryDTO, TicketListItem } from '@/lib/types';
import { useDialogFocus } from '@/components/ui/useDialogFocus';
import { SEARCH_INPUT } from '@/components/ui/searchInput';
import { usePresence } from '@/components/ui/usePresence';
import { useDismiss } from '@/components/ui/useDismiss';
import { Dropdown } from '@/components/ui/Dropdown';
import { TicketIcon } from '@/components/ui/icons';
import { useRouter } from 'next/navigation';
import { Time } from '@/components/ui/Time';
import { createPortal } from 'react-dom';
import { Search } from 'lucide-react';
import Link from 'next/link';


const PAGE = 25;
const NO_FILTERS = { bot: '', status: '', category: '', priority: '', claimed: '' };

interface Source {
  guildId: string;
  staff: boolean;
  bots: BotDTO[];
  categories: CategoryDTO[];
}

interface Found {
  query?: string;
  tickets: TicketListItem[];
  more: boolean;
}

export function TicketFinder(source: Source) {
  const [open, setOpen] = useState(false);
  const { shown, leaving } = usePresence(open || null);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'k' || !(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey)
        return;
      event.preventDefault();
      setOpen((current) => !current);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <>
      <button
        type="button"
        className="icon-button finder-button"
        onClick={() => setOpen(true)}
        title="Find a ticket (Ctrl+K or ⌘K)"
        aria-label="Find a ticket"
        aria-haspopup="dialog"
      >
        <Search size={18} />
      </button>
      {shown && createPortal(<Finder {...source} leaving={leaving} onClose={close} />, document.body)}
    </>
  );
}

function Finder({
  guildId,
  staff,
  bots,
  categories,
  leaving,
  onClose,
}: Source & { leaving: boolean; onClose: () => void }) {
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const [text, setText] = useState('');
  const [filters, setFilters] = useState(NO_FILTERS);
  const [found, setFound] = useState<Found | null>(null);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState(0);
  useDialogFocus(box, true);
  useDismiss(box, onClose);

  const params = new URLSearchParams({ limit: String(PAGE) });
  if (text.trim()) params.set('q', text.trim());
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
  const query = params.toString();
  const latest = useRef(query);

  const load = useCallback(
    async (asked: string, signal?: AbortSignal): Promise<Found | null> => {
      try {
        const response = await fetch(`/api/g/${guildId}/tickets?${asked}`, { cache: 'no-store', signal });
        return response.ok ? ((await response.json()) as Found) : null;
      } catch {
        return null;
      }
    },
    [guildId],
  );

  useEffect(() => {
    latest.current = query;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const page = await load(query, controller.signal);
      if (controller.signal.aborted) return;
      setFailed(!page);
      if (page) setFound({ ...page, query });
      setActive(0);
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [load, query]);

  const loadMore = async () => {
    if (!found) return;
    const page = await load(`${query}&offset=${found.tickets.length}`);
    if (latest.current !== query) return;
    setFailed(!page);
    if (!page) return;
    const known = new Set(found.tickets.map((ticket) => ticket.id));
    setFound({
      query,
      more: page.more,
      tickets: [...found.tickets, ...page.tickets.filter(({ id }) => !known.has(id))],
    });
  };

  const tickets = failed ? [] : (found?.tickets ?? []);
  const move = (index: number) => {
    setActive(index);
    document.getElementById(`finder-${tickets[index]?.id}`)?.scrollIntoView({ block: 'nearest' });
  };
  const onKeyDown = (event: ReactKeyboardEvent) => {
    const ticket = tickets[active];
    if (!ticket || event.nativeEvent.isComposing) return;
    if (event.key === 'Enter') {
      if (found?.query !== query) return;
      router.push(`/g/${guildId}/${ticket.id}`);
      onClose();
    } else if (event.key === 'ArrowDown') move((active + 1) % tickets.length);
    else if (event.key === 'ArrowUp') move((active - 1 + tickets.length) % tickets.length);
    else return;
    event.preventDefault();
  };

  const severalBots = bots.length > 1;
  const botName = (id: string) => bots.find((bot) => bot.id === id)?.name;
  const place = (ticket: TicketListItem) =>
    [
      categories.find((category) => category.id === ticket.categoryId)?.name ?? 'Deleted category',
      severalBots && botName(ticket.bot),
    ]
      .filter(Boolean)
      .join(' · ');
  const select = (key: keyof typeof NO_FILTERS, label: string, options: [string, string][]) => (
    <Dropdown
      label={label}
      value={filters[key]}
      options={options}
      onChange={(value) =>
        setFilters((current) => ({ ...current, [key]: value, ...(key === 'bot' ? { category: '' } : {}) }))
      }
    />
  );

  return (
    <div className={leaving ? 'finder leaving' : 'finder'}>
      <div ref={box} className="finder-box" role="dialog" aria-modal="true" aria-label="Find a ticket" tabIndex={-1}>
        <input
          data-autofocus
          {...SEARCH_INPUT}
          name="ticket-search"
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Which ticket are you looking for?"
          aria-label="Search tickets"
          role="combobox"
          aria-expanded={!!tickets.length}
          aria-controls="finder-list"
          aria-autocomplete="list"
          aria-activedescendant={tickets[active] ? `finder-${tickets[active].id}` : undefined}
          enterKeyHint="go"
        />
        <div className="finder-filters">
          {select('status', 'Status', [
            ['open', 'Open'],
            ['closed', 'Closed'],
            ['deleted', 'Deleted'],
          ])}
          {severalBots &&
            select(
              'bot',
              'Bot',
              bots.map((bot) => [bot.id, bot.name]),
            )}
          {select(
            'category',
            'Category',
            categories
              .filter((category) => !filters.bot || category.bot === filters.bot)
              .map(({ id, name, bot }) => [
                String(id),
                severalBots && !filters.bot ? `${name} (${botName(bot)})` : name,
              ]),
          )}
          {select('priority', 'Priority', [
            ['high', 'High'],
            ['medium', 'Medium'],
            ['low', 'Low'],
            ['none', 'None'],
          ])}
          {staff && (
            <button
              type="button"
              className={filters.claimed ? 'range active' : 'range'}
              aria-pressed={!!filters.claimed}
              onClick={() => setFilters((current) => ({ ...current, claimed: current.claimed ? '' : 'me' }))}
            >
              Claimed by me
            </button>
          )}
          {Object.values(filters).some(Boolean) && (
            <button type="button" className="finder-link" onClick={() => setFilters(NO_FILTERS)}>
              Clear
            </button>
          )}
        </div>
        <div className="finder-results">
          <div id="finder-list" role="listbox" aria-label="Tickets">
            {tickets.map((ticket, index) => (
              <Link
                key={ticket.id}
                id={`finder-${ticket.id}`}
                role="option"
                aria-selected={index === active}
                tabIndex={-1}
                href={`/g/${guildId}/${ticket.id}`}
                className={index === active ? 'search-option active' : 'search-option'}
                onPointerMove={() => index !== active && setActive(index)}
                onClick={onClose}
              >
                <TicketIcon ticket={ticket} />
                <span className="search-query">{ticket.customName ?? ticket.name}</span>
                <span className="finder-place">{place(ticket)}</span>
                <Time className="search-example" date={ticket.createdAt} style="R" />
              </Link>
            ))}
          </div>
          {!tickets.length && (
            <p role="status">
              {failed ? "The tickets couldn't be loaded. Please try again." : found ? 'No tickets match.' : 'Loading…'}
            </p>
          )}
          {!failed && found?.more && (
            <button type="button" className="finder-link" onClick={loadMore}>
              Load more tickets
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
