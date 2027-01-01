'use client';

import type { CategoryDTO, GuildDTO, MemberDTO, MessageDTO, RoleDTO, TicketDTO } from '@/lib/types';
import { TicketContext, type TicketContextValue } from './TicketContext';
import { Message, type ReplyTarget } from '@/components/message/Message';
import { TicketEvent } from '@/components/message/TicketEvent';
import { usePresence } from '@/components/ui/usePresence';
import { formatDate, Time } from '@/components/ui/Time';
import { startsGroup, timeline } from '@/lib/grouping';
import { mentionedIds } from '@/lib/mentions';
import type { HeaderMenu } from './HeaderPopout';
import { HashIcon } from '@/components/ui/icons';
import { SearchResults } from './SearchResults';
import { NotesPopout } from './NotesPopout';
import { TicketPanel } from './TicketPanel';
import { FormPopout } from './FormPopout';
import { PinsPopout } from './PinsPopout';
import { UserPopout } from './UserPopout';
import { SearchBox } from './SearchBox';
import { Lightbox } from './Lightbox';
import Link from 'next/link';
import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  Archive,
  ArrowDown,
  ArrowLeft,
  Check,
  CircleDot,
  ClipboardList,
  Download,
  Lock,
  Pin,
  Search,
  StickyNote,
  Users,
  type LucideIcon,
} from 'lucide-react';

const RETRY_MS = 30_000;
const MAX_JUMP_PAGES = 20;
const subscribe = () => () => undefined;

interface Props {
  guild: GuildDTO;
  ticket: TicketDTO;
  category: CategoryDTO | null;
  staff: boolean;
  messages: MessageDTO[];
  more: boolean;
  since: string;
  members: MemberDTO[];
  roles: RoleDTO[];
}

type Cursor = Pick<MessageDTO, 'createdAt' | 'id'>;

function byTime(a: Cursor, b: Cursor) {
  return a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id);
}

interface Loaded {
  oldest: Cursor | null;
  more: boolean;
}

function merge(
  current: MessageDTO[],
  changes: MessageDTO[],
  loaded: Loaded,
  removed: readonly string[] = [],
): MessageDTO[] {
  const byId = new Map(current.map((message) => [message.id, message]));
  for (const change of changes) {
    if (byId.has(change.id) || !loaded.more || !loaded.oldest || byTime(change, loaded.oldest) >= 0)
      byId.set(change.id, change);
  }
  for (const id of removed) byId.delete(id);
  return [...byId.values()].sort(byTime);
}

function visibleRow(messageId: string): Element | null {
  const row = document.getElementById(`m-${messageId}`);
  return row?.closest('details') ?? row;
}

export function TicketView(props: Props) {
  const { guild, category } = props;
  const [ticket, setTicket] = useState(props.ticket);
  const [messages, setMessages] = useState(props.messages);
  const [more, setMore] = useState(props.more);
  const loaded = useRef<Loaded>({ oldest: props.messages[0] ?? null, more: props.more });
  const [since] = useState(props.since);
  const [startedDeleted] = useState(props.ticket.deleted);
  const [openedIn] = useState(props.ticket.categoryId);
  const [members, setMembers] = useState(() => new Map(props.members.map((m) => [m.id, m])));
  const [roles, setRoles] = useState(() => new Map(props.roles.map((r) => [r.id, r])));
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [panel, setPanel] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const local = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const [highlight, setHighlight] = useState<string | null>(null);
  const [popout, setPopout] = useState<{ id: string; anchor: DOMRect } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [away, setAway] = useState(false);
  const [unread, setUnread] = useState<{ from: string | null; count: number; settled: boolean }>({
    from: null,
    count: 0,
    settled: false,
  });
  const [search, setSearch] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [menu, setMenu] = useState<HeaderMenu | null>(null);
  const [arrivals, setArrivals] = useState<ReadonlySet<string>>(new Set());
  const [jumpTarget, setJumpTarget] = useState<string | null>(null);
  const latest = useRef(props.messages);
  useLayoutEffect(() => {
    latest.current = messages;
  }, [messages]);

  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  const measuredHeight = useRef(0);
  const anchor = useRef<{ id: string; offset: number } | null>(null);
  const base = `/api/g/${guild.id}/t/${ticket.id}`;
  const name = ticket.customName ?? ticket.name;

  const lookedUp = useRef(new Set<string>([...props.members.map((m) => m.id), ...props.roles.map((r) => r.id)]));
  const refreshPeople = useCallback(async () => {
    try {
      const response = await fetch(`${base}/people`, { cache: 'no-store' });
      if (!response.ok) return false;
      const people = (await response.json()) as { members: MemberDTO[]; roles: RoleDTO[] };
      setMembers(new Map(people.members.map((m) => [m.id, m])));
      setRoles(new Map(people.roles.map((r) => [r.id, r])));
      return true;
    } catch {
      return false;
    }
  }, [base]);

  useEffect(() => {
    if (startedDeleted) return;
    let source: EventSource | null = null;
    let resumeFrom = since;
    let finished = false;
    let idle: ReturnType<typeof setTimeout> | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const track = (event: Event) => {
      const id = (event as MessageEvent<string>).lastEventId;
      if (id) resumeFrom = id;
    };
    const open = () => {
      clearTimeout(retry);
      if (source || finished || document.visibilityState !== 'visible') return;
      const current = new EventSource(`${base}/live?since=${encodeURIComponent(resumeFrom)}`);
      source = current;
      current.onerror = () => {
        if (current.readyState !== EventSource.CLOSED) return;
        source = null;
        retry = setTimeout(open, RETRY_MS);
      };
      current.addEventListener('messages', (event) => {
        track(event);
        const changes = JSON.parse((event as MessageEvent<string>).data) as MessageDTO[];
        const known = new Set(latest.current.map((m) => m.id));
        const last = latest.current.at(-1)?.createdAt ?? '';
        const arrived = changes.filter((change) => !known.has(change.id) && change.createdAt >= last);
        if (arrived.length) setArrivals(new Set(arrived.map((change) => change.id)));
        if (arrived.length && !stickToBottom.current) {
          setUnread((current) =>
            current.settled || !current.from
              ? { from: arrived[0]!.id, count: arrived.length, settled: false }
              : { from: current.from, count: current.count + arrived.length, settled: false },
          );
        }
        // People are saved together with a message, so those not found before may be there now
        lookedUp.current.clear();
        setMessages((current) => merge(current, changes, loaded.current));
      });
      current.addEventListener('removed', (event) => {
        track(event);
        const ids = JSON.parse((event as MessageEvent<string>).data) as string[];
        setMessages((current) => merge(current, [], loaded.current, ids));
      });
      current.addEventListener('ticket', (event) => {
        track(event);
        const next = JSON.parse((event as MessageEvent<string>).data) as TicketDTO;
        if (next.categoryId !== openedIn) return window.location.reload();
        setTicket(next);
        if (next.deleted) {
          finished = true;
          close();
        }
      });
      current.addEventListener('reload', () => window.location.reload());
    };
    const close = () => {
      source?.close();
      source = null;
    };
    const onVisibility = () => {
      clearTimeout(idle);
      if (document.visibilityState === 'visible') open();
      else idle = setTimeout(close, 60_000);
    };
    open();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearTimeout(idle);
      clearTimeout(retry);
      document.removeEventListener('visibilitychange', onVisibility);
      close();
    };
  }, [base, since, startedDeleted, openedIn]);

  useEffect(() => {
    const unknown = new Set<string>();
    for (const message of messages) {
      if (!members.has(message.authorId)) unknown.add(message.authorId);
      for (const id of mentionedIds(message)) if (!members.has(id) && !roles.has(id)) unknown.add(id);
    }
    for (const { userId } of ticket.events) if (userId && !members.has(userId)) unknown.add(userId);
    const fresh = [...unknown].filter((id) => !lookedUp.current.has(id));
    if (!fresh.length) return;
    for (const id of fresh) lookedUp.current.add(id);
    void refreshPeople().then((done) => {
      if (!done) for (const id of fresh) lookedUp.current.delete(id);
    });
  }, [messages, ticket.events, members, roles, refreshPeople]);

  const linked = useRef(
    typeof window === 'undefined' ? null : (/^#m-(\d{17,20})$/.exec(window.location.hash)?.[1] ?? null),
  );
  useEffect(() => {
    if (linked.current) stickToBottom.current = false;
    else if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  }, []);

  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const kept = anchor.current && visibleRow(anchor.current.id);
    if (anchor.current && kept) {
      element.scrollTop +=
        kept.getBoundingClientRect().top - element.getBoundingClientRect().top - anchor.current.offset;
      anchor.current = null;
    } else if (stickToBottom.current) {
      element.scrollTop = element.scrollHeight;
    }
    measuredHeight.current = element.scrollHeight;
  }, [messages]);

  useEffect(() => {
    const element = scroller.current;
    if (!element || !content.current) return;
    const observer = new ResizeObserver(() => {
      if (stickToBottom.current) element.scrollTop = element.scrollHeight;
      measuredHeight.current = element.scrollHeight;
      setAway(element.scrollHeight - element.scrollTop - element.clientHeight > element.clientHeight);
    });
    observer.observe(content.current);
    return () => observer.disconnect();
  }, []);

  const onScroll = () => {
    const element = scroller.current;
    if (!element || element.scrollHeight !== measuredHeight.current) return;
    const distance = element.scrollHeight - element.scrollTop - element.clientHeight;
    stickToBottom.current = distance < 80;
    setAway(distance > element.clientHeight);
    if (stickToBottom.current)
      setUnread((current) => (current.count ? { ...current, count: 0, settled: true } : current));
  };

  const jumpToPresent = () => {
    const element = scroller.current;
    if (!element) return;
    stickToBottom.current = true;
    element.scrollTop = element.scrollHeight;
    setUnread((current) => ({ ...current, count: 0, settled: true }));
  };

  const jumpToUnread = () => {
    const line = scroller.current?.querySelector('.new-line');
    if (!line) return;
    stickToBottom.current = false;
    line.scrollIntoView({ block: 'start' });
  };
  const markRead = () => setUnread({ from: null, count: 0, settled: true });

  const notify = useCallback((text: string) => {
    setToast(text);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2000);
  }, []);

  const jumpTo = useCallback(
    async (id: string) => {
      setMenu(null);
      if (!latest.current.some((message) => message.id === id)) {
        const pages: MessageDTO[] = [];
        let { oldest, more: hasMore } = loaded.current;
        try {
          for (
            let page = 0;
            page < MAX_JUMP_PAGES && hasMore && oldest && !pages.some((message) => message.id === id);
            page++
          ) {
            const response = await fetch(
              `${base}/messages?before=${encodeURIComponent(oldest.createdAt)}&beforeId=${oldest.id}`,
              { cache: 'no-store' },
            );
            if (!response.ok) break;
            const next = (await response.json()) as { messages: MessageDTO[]; more: boolean };
            pages.push(...next.messages);
            oldest = next.messages[0] ?? oldest;
            hasMore = next.more;
          }
        } catch {}
        if (pages.length) {
          loaded.current = { oldest, more: hasMore };
          setMessages((current) => merge(current, pages, { oldest: null, more: false }));
          setMore(hasMore);
        }
        if (!pages.some((message) => message.id === id)) {
          notify("That message isn't in this transcript.");
          return;
        }
      }
      stickToBottom.current = false;
      setJumpTarget(id);
    },
    [base, notify],
  );

  useEffect(() => {
    if (linked.current) void jumpTo(linked.current);
    const onHash = () => {
      const id = /^#m-(\d{17,20})$/.exec(window.location.hash)?.[1];
      if (id) void jumpTo(id);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [jumpTo]);

  useEffect(() => {
    if (!jumpTarget) return;
    const element = document.getElementById(`m-${jumpTarget}`);
    if (!element) return;
    element.closest('details')?.setAttribute('open', '');
    element.scrollIntoView({ block: 'center' });
    setHighlight(jumpTarget);
    setJumpTarget(null);
  }, [jumpTarget, messages]);

  useEffect(() => {
    if (!highlight) return;
    const timer = setTimeout(() => setHighlight(null), 3000);
    return () => clearTimeout(timer);
  }, [highlight]);

  const openUser = useCallback(
    (id: string, element: HTMLElement) => setPopout({ id, anchor: element.getBoundingClientRect() }),
    [],
  );
  const closePopout = useCallback(() => setPopout(null), []);
  const closeLightbox = useCallback(() => setLightbox(null), []);
  const closeSearch = useCallback(() => setSearch(null), []);
  const clearSearch = useCallback(() => {
    setSearch(null);
    setSearching(false);
  }, []);
  const jumpToResult = (id: string) => {
    if (window.matchMedia('(max-width: 1100px)').matches) clearSearch();
    void jumpTo(id);
  };
  const closeMenu = useCallback(() => setMenu(null), []);

  const panelOnTop = panel && !menu && !popout && !lightbox;
  useEffect(() => {
    if (!panelOnTop) return;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setPanel(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [panelOnTop]);

  const menuView = usePresence(menu);
  const toastView = usePresence(toast);
  const popoutView = usePresence(popout);
  const lightboxView = usePresence(lightbox);
  const pillView = usePresence(away || null);

  const loadOlder = async () => {
    const { oldest } = loaded.current;
    if (!oldest || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const response = await fetch(
        `${base}/messages?before=${encodeURIComponent(oldest.createdAt)}&beforeId=${oldest.id}`,
        { cache: 'no-store' },
      );
      if (!response.ok) return;
      const page = (await response.json()) as { messages: MessageDTO[]; more: boolean };
      const top = messages[0] && visibleRow(messages[0].id);
      if (top && scroller.current)
        anchor.current = {
          id: messages[0]!.id,
          offset: top.getBoundingClientRect().top - scroller.current.getBoundingClientRect().top,
        };
      loaded.current = { oldest: page.messages[0] ?? oldest, more: page.more };
      setMessages((current) => merge(current, page.messages, { oldest: null, more: false }));
      setMore(page.more);
    } catch {
    } finally {
      setLoadingOlder(false);
    }
  };

  const items = useMemo(
    () => timeline(messages, ticket.events, more, (id) => !!members.get(id)?.bot),
    [messages, ticket.events, more, members],
  );
  const byId = useMemo(() => new Map(messages.map((m) => [m.id, m])), [messages]);
  const unreadFrom = unread.from ? byId.get(unread.from) : undefined;
  const replyTarget = (id: string): ReplyTarget => {
    const found = byId.get(id);
    if (found) return found;
    const oldest = loaded.current.oldest;
    return more && oldest && /^\d{17,20}$/.test(id) && BigInt(id) < BigInt(oldest.id) ? 'older' : null;
  };
  const context = useMemo<TicketContextValue>(
    () => ({
      guildId: guild.id,
      ticketId: ticket.id,
      ticketName: name,
      members,
      roles,
      openImage: setLightbox,
      openUser,
      notify,
    }),
    [guild.id, ticket.id, name, members, roles, openUser, notify],
  );

  const status = ticket.deleted ? 'deleted' : ticket.open ? 'open' : 'closed';
  const StatusIcon = ticket.deleted ? Archive : ticket.open ? CircleDot : Lock;

  const menuButton = (kind: HeaderMenu, Icon: LucideIcon, label: string) => (
    <button
      type="button"
      className={menu === kind ? 'icon-button active' : 'icon-button'}
      data-menu={kind}
      onClick={() => setMenu((open) => (open === kind ? null : kind))}
      aria-label={label}
      aria-expanded={menu === kind}
      title={label}
    >
      <Icon size={20} />
    </button>
  );

  return (
    <TicketContext.Provider value={context}>
      <div className="ticket">
        <header className={searching ? 'chat-header searching' : 'chat-header'}>
          <Link className="icon-button back" href={`/g/${guild.id}`} aria-label="Back to the tickets">
            <ArrowLeft size={20} />
          </Link>
          <HashIcon className="channel-icon" />
          <span className="title">{name}</span>
          <span className={`badge ${status}`} title={`This ticket is ${status}`}>
            <StatusIcon size={12} strokeWidth={2.5} />
            <span className="badge-text">{status}</span>
          </span>
          <span className="topic">
            {category?.name ?? 'Deleted category'} · #{ticket.number}
          </span>
          <span className="spacer" />
          {!!ticket.formAnswers.length && menuButton('form', ClipboardList, 'Form answers')}
          {props.staff && menuButton('notes', StickyNote, 'Staff notes')}
          {menuButton('pins', Pin, 'Pinned messages')}
          <a
            className="icon-button"
            href={`/api/transcript-file?ticket=${ticket.id}`}
            title="Download the transcript (one HTML file that opens offline)"
            aria-label="Download the transcript"
          >
            <Download size={20} />
          </a>
          <button
            type="button"
            className={panel ? 'icon-button panel-toggle active' : 'icon-button panel-toggle'}
            onClick={() => setPanel((shown) => !shown)}
            aria-label="Ticket details"
            title="Ticket details"
            aria-expanded={panel}
            aria-controls="ticket-panel"
          >
            <Users size={20} />
          </button>
          <button
            type="button"
            className="icon-button search-toggle"
            onClick={() => setSearching(true)}
            aria-label="Search this ticket"
            title="Search this ticket"
          >
            <Search size={20} />
          </button>
          <SearchBox expanded={searching} onSearch={setSearch} onClear={clearSearch} />
        </header>
        <div className="ticket-body">
          <section className="chat">
            <div className="messages" ref={scroller} onScroll={onScroll}>
              <div
                ref={content}
                role="log"
                aria-live="polite"
                aria-relevant="additions"
                aria-label={`Messages in ${name}`}
              >
                {!more && (
                  <div className="welcome">
                    <div className="welcome-icon">
                      <HashIcon size={42} />
                    </div>
                    <h1>Welcome to #{name}!</h1>
                    <p>This is the start of the ticket.</p>
                  </div>
                )}
                {more && (
                  <button className="load-older" onClick={loadOlder} disabled={loadingOlder}>
                    {loadingOlder ? 'Loading…' : 'Load older messages'}
                  </button>
                )}
                {items.map((item, i) => {
                  const { message, event, card, createdAt } = item;
                  const previous = items[i - 1];
                  const newDay =
                    local &&
                    (!previous || new Date(previous.createdAt).toDateString() !== new Date(createdAt).toDateString());
                  return (
                    <Fragment key={message?.id ?? `event-${event?.id}`}>
                      {newDay && (
                        <div className="day">
                          <span>{formatDate(new Date(createdAt), 'D')}</span>
                        </div>
                      )}
                      {unread.from && (message ?? card)?.id === unread.from && (
                        <div className="new-line" role="separator">
                          <span>New</span>
                        </div>
                      )}
                      {event && (
                        <TicketEvent
                          event={event}
                          ticket={ticket}
                          first={startsGroup(item, previous, newDay)}
                          authorId={item.authorId}
                        >
                          {card && (
                            <Message
                              message={card}
                              replyTo={undefined}
                              first
                              state={highlight === card.id ? 'highlight' : ''}
                            />
                          )}
                        </TicketEvent>
                      )}
                      {message && (
                        <Message
                          message={message}
                          first={startsGroup(item, previous, newDay)}
                          action={item.action}
                          noticeBy={item.authorId}
                          replyTo={message.reference ? replyTarget(message.reference) : undefined}
                          state={highlight === message.id ? 'highlight' : arrivals.has(message.id) ? 'arrived' : ''}
                        />
                      )}
                    </Fragment>
                  );
                })}
                {!messages.length && (
                  <div className="placeholder" style={{ padding: 32 }}>
                    No messages were archived in this ticket.
                  </div>
                )}
              </div>
            </div>
            {unread.count > 0 && unreadFrom && (
              <div className="unread-banner" role="status">
                <button
                  type="button"
                  className="unread-jump"
                  onClick={jumpToUnread}
                  title="Jump to the first new message"
                >
                  {unread.count} new message{unread.count > 1 ? 's' : ''} since{' '}
                  <Time date={unreadFrom.createdAt} style="t" />
                </button>
                <button type="button" className="unread-read" onClick={markRead}>
                  Mark as read <Check size={16} />
                </button>
              </div>
            )}
            {pillView.shown && (
              <div className={pillView.leaving ? 'jump-pill leaving' : 'jump-pill'}>
                <span className="jump-text">You&apos;re viewing older messages</span>
                <button type="button" onClick={jumpToPresent}>
                  Jump to present <ArrowDown size={16} />
                </button>
              </div>
            )}
            {toastView.shown && (
              <div className={toastView.leaving ? 'toast leaving' : 'toast'} role="status">
                {toastView.shown}
              </div>
            )}
          </section>
          {search === null ? (
            <TicketPanel ticket={ticket} category={category} shown={panel} />
          ) : (
            <SearchResults url={`${base}/search`} query={search} onJump={jumpToResult} onClose={closeSearch} />
          )}
        </div>
        {menuView.shown === 'form' && <FormPopout ticket={ticket} leaving={menuView.leaving} onClose={closeMenu} />}
        {menuView.shown === 'notes' && (
          <NotesPopout url={`${base}/notes`} leaving={menuView.leaving} onClose={closeMenu} />
        )}
        {menuView.shown === 'pins' && (
          <PinsPopout
            url={`${base}/pins`}
            loaded={messages.filter((message) => message.pinned)}
            leaving={menuView.leaving}
            onJump={jumpTo}
            onClose={closeMenu}
          />
        )}
      </div>
      {lightboxView.shown && (
        <Lightbox start={lightboxView.shown} leaving={lightboxView.leaving} onClose={closeLightbox} />
      )}
      {popoutView.shown && (
        <UserPopout
          key={`${popoutView.shown.id}-${popoutView.shown.anchor.top}`}
          id={popoutView.shown.id}
          anchor={popoutView.shown.anchor}
          leaving={popoutView.leaving}
          onClose={closePopout}
        />
      )}
    </TicketContext.Provider>
  );
}
