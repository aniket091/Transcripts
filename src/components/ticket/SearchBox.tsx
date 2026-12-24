'use client';

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { filterText, SEARCH_KEYS, SEARCH_WORDS, type SearchKey } from '@/lib/search';
import { SEARCH_INPUT } from '@/components/ui/searchInput';
import { usePresence } from '@/components/ui/usePresence';
import { useDismiss } from '@/components/ui/useDismiss';
import { SearchFilters } from './SearchFilters';
import { Avatar } from '@/components/ui/Avatar';
import { useTicket } from './TicketContext';
import { dayText } from '@/lib/days';
import {
  AtSign,
  Bot,
  CalendarArrowDown,
  CalendarArrowUp,
  CalendarDays,
  Paperclip,
  Pin,
  Search,
  SlidersHorizontal,
  UserRound,
  X,
  type LucideIcon,
} from 'lucide-react';

const MAX_PEOPLE = 8;

const FILTERS: Record<SearchKey, { Icon: LucideIcon; title: string; example: string; heading: string }> = {
  from: { Icon: UserRound, title: 'From a specific user', example: 'user', heading: 'From' },
  has: { Icon: Paperclip, title: 'Includes a specific type of data', example: 'link, embed or file', heading: 'Has' },
  mentions: { Icon: AtSign, title: 'Mentions a specific user', example: 'user', heading: 'Mentions' },
  before: { Icon: CalendarArrowDown, title: 'Sent before a day', example: '2026-01-31', heading: 'Before' },
  after: { Icon: CalendarArrowUp, title: 'Sent after a day', example: '2026-01-31', heading: 'After' },
  during: { Icon: CalendarDays, title: 'Sent on a day', example: '2026-01-31', heading: 'During' },
  author: { Icon: Bot, title: 'Sent by a type of author', example: 'user or bot', heading: 'Author type' },
  pinned: { Icon: Pin, title: 'Is pinned or not', example: 'true or false', heading: 'Pinned' },
};
const FIRST: SearchKey[] = ['from', 'has', 'mentions'];
const TYPING = new RegExp(`(?<!\\S)(${SEARCH_KEYS.join('|')}):("[^"]*|[^\\s"]*)$`, 'i');

const DAYS = [
  { label: 'Today', ago: 0 },
  { label: 'Yesterday', ago: 1 },
  { label: 'A week ago', ago: 7 },
  { label: 'A month ago', ago: 30 },
];

interface Option {
  id: string;
  content: ReactNode;
  run: () => void;
}

function day(ago: number): string {
  const date = new Date();
  date.setDate(date.getDate() - ago);
  return dayText(date);
}

export function SearchBox({
  expanded,
  onSearch,
  onClear,
}: {
  expanded: boolean;
  onSearch: (query: string) => void;
  onClear: () => void;
}) {
  const { members } = useTicket();
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [filtering, setFiltering] = useState(false);
  const filterWindow = usePresence(filtering ? text : null);
  const [moved, setMoved] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const close = useCallback(() => setOpen(false), []);
  const closeFilters = useCallback(() => setFiltering(false), []);
  useDismiss(box, close);

  useEffect(() => {
    if (!expanded) return;
    input.current?.focus();
    setOpen(true);
  }, [expanded]);

  const change = (value: string) => {
    setText(value);
    setMoved(null);
    setOpen(true);
    input.current?.focus();
  };
  const submit = () => {
    if (!text.trim()) return;
    setOpen(false);
    onSearch(text.trim());
  };
  const clear = () => {
    setText('');
    setOpen(false);
    onClear();
  };

  const typing = TYPING.exec(text);
  const key = typing?.[1]?.toLowerCase() as SearchKey | undefined;
  const start = (typing?.[2] ?? '').replace('"', '').toLowerCase();
  const finish = (value: string) => change(`${text.slice(0, typing!.index)}${filterText(key!, value)} `);
  const apply = (query: string) => {
    setText(query && `${query} `);
    setFiltering(false);
    if (query) onSearch(query);
    else onClear();
  };

  const values = (): Option[] => {
    if (key === 'has' || key === 'author' || key === 'pinned')
      return SEARCH_WORDS[key]
        .filter((word) => word.startsWith(start))
        .map((word) => ({ id: word, content: word, run: () => finish(word) }));
    if (key === 'before' || key === 'after' || key === 'during')
      return DAYS.map(({ label, ago }) => ({ label, value: day(ago) }))
        .filter(({ value }) => value.startsWith(start))
        .map(({ label, value }) => ({
          id: value,
          content: (
            <>
              {label}
              <span className="search-example">{value}</span>
            </>
          ),
          run: () => finish(value),
        }));
    return [...members.values()]
      .filter((member) => `${member.username}\n${member.displayName}`.toLowerCase().includes(start))
      .slice(0, MAX_PEOPLE)
      .map((member) => ({
        id: member.id,
        content: (
          <>
            <Avatar src={member.avatar} size={20} />
            {member.displayName}
            <span className="search-example">{member.username}</span>
          </>
        ),
        run: () => finish(member.username),
      }));
  };

  const filterOption = (id: string, Icon: LucideIcon, title: string, example: ReactNode, run: () => void): Option => ({
    id,
    content: (
      <>
        <Icon size={20} />
        <span className="search-filter">
          <span>{title}</span>
          <span>{example}</span>
        </span>
      </>
    ),
    run,
  });
  const filters = (): Option[] => {
    const word = /\S*$/.exec(text)![0].toLowerCase();
    const matching = SEARCH_KEYS.filter((name) => word && name.startsWith(word));
    const before = matching.length ? text.slice(0, text.length - word.length) : text && `${text.trimEnd()} `;
    return [
      ...(matching.length ? matching : FIRST).map((name) => {
        const { Icon, title, example } = FILTERS[name];
        const hint = (
          <>
            <b>{name}:</b> {example}
          </>
        );
        return filterOption(name, Icon, title, hint, () => change(`${before}${name}:`));
      }),
      filterOption('more', SlidersHorizontal, 'More filters', 'dates, author type, and more', () => {
        setOpen(false);
        setFiltering(true);
      }),
    ];
  };

  const options = key
    ? values()
    : [
        ...(text.trim()
          ? [
              {
                id: 'search',
                content: (
                  <>
                    <Search size={18} />
                    <span className="search-query">Search for {text.trim()}</span>
                    <kbd>Enter</kbd>
                  </>
                ),
                run: submit,
              },
            ]
          : []),
        ...filters(),
      ];
  const active = moved ?? (text ? 0 : -1);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') event.preventDefault();
    else if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
      event.preventDefault();
      const option = open ? options[active] : undefined;
      if (option) option.run();
      else submit();
    } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && options.length) {
      event.preventDefault();
      setOpen(true);
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setMoved((Math.max(active, step === 1 ? -1 : 0) + step + options.length) % options.length);
    }
  };

  return (
    <div
      ref={box}
      className="search-box"
      onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setOpen(false)}
    >
      <input
        ref={input}
        {...SEARCH_INPUT}
        name="message-search"
        value={text}
        onChange={(event) => change(event.target.value)}
        onClick={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder="Search this ticket"
        aria-label="Search this ticket's messages"
        role="combobox"
        aria-expanded={open}
        aria-controls="search-menu"
        aria-autocomplete="list"
        aria-activedescendant={open && options[active] ? `search-${options[active].id}` : undefined}
        enterKeyHint="search"
      />
      <button
        type="button"
        className={text ? 'search-clear filled' : 'search-clear'}
        onClick={clear}
        aria-label="Clear the search"
      >
        <X size={18} />
      </button>
      {!text && <Search size={18} className="search-icon" />}
      {open && (
        <div className="search-menu">
          <h3>{key ? FILTERS[key].heading : 'Filters'}</h3>
          <div id="search-menu" role="listbox" aria-label={key ? FILTERS[key].heading : 'Filters'}>
            {options.map((option, index) => (
              <div
                key={option.id}
                id={`search-${option.id}`}
                role="option"
                aria-selected={index === active}
                className={index === active ? 'search-option active' : 'search-option'}
                onPointerDown={(event) => event.preventDefault()}
                onPointerMove={() => index !== active && setMoved(index)}
                onClick={option.run}
              >
                {option.content}
              </div>
            ))}
          </div>
          {!options.length && (
            <p>
              {key === 'before' || key === 'after' || key === 'during'
                ? 'Type a day like 2026-01-31.'
                : 'Nothing matches.'}
            </p>
          )}
        </div>
      )}
      {filterWindow.shown !== null && (
        <SearchFilters
          key={filterWindow.shown}
          query={filterWindow.shown}
          leaving={filterWindow.leaving}
          onApply={apply}
          onClose={closeFilters}
        />
      )}
    </div>
  );
}
