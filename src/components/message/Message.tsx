'use client';

import { BellOff, IdCard, Link, Pin, Vote } from 'lucide-react';
import { useTicket } from '@/components/ticket/TicketContext';
import { isNotice, PINNED_MESSAGE } from '@/lib/grouping';
import type { MessageDTO, ReactionDTO } from '@/lib/types';
import { CustomEmoji, EmojiText, Twemoji } from './Emoji';
import { MessageComponents } from './MessageComponents';
import { Avatar } from '@/components/ui/Avatar';
import { copyText } from '@/components/ui/copy';
import { Attachments } from './Attachments';
import { Time } from '@/components/ui/Time';
import { authorName, Name } from './Name';
import { oneLine } from '@/lib/markdown';
import { shownElsewhere } from './media';
import { groupEmbeds } from './embeds';
import { Markdown } from './Markdown';
import { Stickers } from './Stickers';
import { Embed } from './Embed';
import { Poll } from './Poll';

const SUPPRESS_EMBEDS = 1 << 2;
const SILENT = 1 << 12;
const VOICE_MESSAGE = 1 << 13;

export type ReplyTarget = MessageDTO | 'older' | null;

interface MessageProps {
  message: MessageDTO;
  first: boolean;
  replyTo: ReplyTarget | undefined;
  state?: string;
  /** About something that happened to the ticket, so it says when even without a header */
  action?: boolean;
  /** The bot a pin or an ended poll is shown as a message of */
  noticeBy?: string;
}

export function Message(props: MessageProps) {
  if (isNotice(props.message)) return <SystemMessage {...props} />;
  return <UserMessage {...props} />;
}

export function AuthorHeader({ id, date, children }: { id: string; date: string; children?: React.ReactNode }) {
  const { members, openUser } = useTicket();
  const author = members.get(id);
  return (
    <>
      <button
        type="button"
        className="avatar"
        onClick={(event) => openUser(id, event.currentTarget)}
        aria-label={`${authorName(author, id)}'s profile`}
      >
        <Avatar src={author?.avatar ?? null} alt="" size={40} />
      </button>
      <div className="message-header">
        <Name id={id} className="author">
          {authorName(author, id)}
        </Name>
        {author?.bot && <span className="bot-tag">Bot</span>}
        <Time className="timestamp" date={date} style="calendar" />
        {children}
      </div>
    </>
  );
}

/** One line in a card, like the bot's own short messages. It says when, unless the header above it does */
export function Notice({
  date,
  accent,
  tile,
  by,
  id,
  deleted,
  state = '',
  below,
  children,
}: {
  date: string;
  accent: string;
  tile: React.ReactNode;
  /** The bot in the header, without one it belongs to the message above */
  by?: string;
  id?: string;
  deleted?: boolean;
  state?: string;
  below?: React.ReactNode;
  children: React.ReactNode;
}) {
  const classes = ['message event-notice', by ? 'first' : '', deleted ? 'deleted' : '', state].filter(Boolean).join(' ');
  return (
    <div className={classes} id={id}>
      {by && <AuthorHeader id={by} date={date} />}
      <div className="container">
        <span className="container-accent" style={{ background: accent }} />
        <span className="event-tile">{tile}</span>
        <div>
          {children} {!by && <Time className="timestamp" date={date} style="calendar" />}
          {deleted && <span className="deleted-tag"> (deleted)</span>}
          {below}
        </div>
      </div>
    </div>
  );
}

function UserMessage({ message, first, replyTo, state, action }: MessageProps) {
  const { members, offline } = useTicket();
  const shown = shownElsewhere(message);
  const files = shown.size
    ? message.attachments.filter((attachment) => !shown.has(attachment.id))
    : message.attachments;
  const command =
    message.interaction && (message.interaction.name || message.interaction.type === 2) ? message.interaction : null;
  const header = first || !!message.reference || !!command;
  const classes = ['message', header ? 'first' : '', message.deleted ? 'deleted' : '', state].filter(Boolean).join(' ');
  const embeds = message.flags & SUPPRESS_EMBEDS ? [] : groupEmbeds(message.embeds);
  const tags =
    !header && (message.deleted || message.pinned) ? (
      <span className="inline-tags">
        {message.pinned && (
          <span className="flag-icon" title="Pinned">
            <Pin size={16} />
          </span>
        )}
        {message.deleted && <span className="deleted-tag">(deleted)</span>}
      </span>
    ) : null;
  const edited = message.edited && (
    <span className="edited" title="Edited">
      (edited)
    </span>
  );

  const time = action && !header && (
    <>
      {' '}
      <Time className="timestamp" date={message.createdAt} style="calendar" />
    </>
  );

  return (
    <article className={classes} id={`m-${message.id}`} tabIndex={offline ? undefined : -1}>
      {message.reference && <Reply id={message.reference} message={replyTo} />}
      {command && (
        <div className="reply command-line">
          <Avatar src={members.get(command.userId)?.avatar ?? null} size={16} />
          <Name id={command.userId} className="reply-author">
            {authorName(members.get(command.userId), command.userId)}
          </Name>
          <span className="reply-text">
            used {command.name ? <span className="command-name">/{command.name}</span> : 'a command'}
          </span>
        </div>
      )}
      {header ? (
        <AuthorHeader id={message.authorId} date={message.createdAt}>
          {!!(message.flags & SILENT) && (
            <span className="flag-icon" title="Sent silently (no notification)">
              <BellOff size={16} />
            </span>
          )}
          {message.pinned && (
            <span className="flag-icon" title="Pinned">
              <Pin size={16} />
            </span>
          )}
          {message.deleted && <span className="deleted-tag">(deleted)</span>}
        </AuthorHeader>
      ) : (
        <Time className="side-time" date={message.createdAt} style="t" />
      )}
      <div className="message-body">
        {message.forward && <div className="forwarded">Forwarded</div>}
        {message.content && (
          <Markdown
            text={message.content}
            jumbo
            suffix={
              <>
                {edited}
                {tags}
              </>
            }
          />
        )}
        {!message.content && tags}
        <Attachments attachments={files} voice={!!(message.flags & VOICE_MESSAGE)} />
        <Stickers stickers={message.stickers} />
        {message.poll && <Poll poll={message.poll} />}
        {embeds.map((group, i) => (
          <Embed key={i} group={group} attachments={message.attachments} suffix={time} />
        ))}
        <MessageComponents components={message.components} attachments={message.attachments} suffix={time} />
        {!message.content && edited && <div>{edited}</div>}
        {!!message.reactions.length && (
          <div className="reactions">
            {message.reactions.map((reaction) => (
              <Reaction key={reaction.emoji} reaction={reaction} />
            ))}
          </div>
        )}
        {!!message.history.length && (
          <details className="history">
            <summary>
              Edited {message.history.length} time{message.history.length > 1 ? 's' : ''}: earlier versions
            </summary>
            <ol>
              {message.history.map((version, i) => (
                <li key={i}>{version || <em>empty</em>}</li>
              ))}
            </ol>
          </details>
        )}
      </div>
      {!offline && <MessageActions id={message.id} />}
    </article>
  );
}

function MessageActions({ id }: { id: string }) {
  const { notify } = useTicket();
  const copy = (text: string, done: string) => {
    void copyText(text).then((copied) => notify(copied ? done : "Couldn't copy"));
  };
  return (
    <div className="message-actions">
      <button
        type="button"
        title="Copy a link to this message"
        aria-label="Copy a link to this message"
        onClick={() => copy(`${window.location.origin}${window.location.pathname}#m-${id}`, 'Link copied')}
      >
        <Link size={18} />
      </button>
      <button
        type="button"
        title="Copy the message ID"
        aria-label="Copy the message ID"
        onClick={() => copy(id, 'Message ID copied')}
      >
        <IdCard size={18} />
      </button>
    </div>
  );
}

function Reaction({ reaction }: { reaction: ReactionDTO }) {
  const { members } = useTicket();
  const custom = /^\d{17,20}$/.test(reaction.emoji);
  const names = reaction.users.map((id) => members.get(id)?.displayName ?? 'someone');
  const label = custom ? `:${reaction.name ?? 'emoji'}:` : reaction.emoji;
  const who = names.length > 3 ? `${names.slice(0, 3).join(', ')} and ${names.length - 3} more` : names.join(', ');
  return (
    <span className="reaction" title={`${label} reacted by ${who}`}>
      {custom ? (
        <CustomEmoji id={reaction.emoji} name={reaction.name} animated={reaction.animated} size={48} />
      ) : (
        <Twemoji emoji={reaction.emoji} />
      )}
      <span className="reaction-count">{reaction.users.length}</span>
    </span>
  );
}

function SystemMessage({ message, first, noticeBy, state }: MessageProps) {
  const { members } = useTicket();
  const author = (
    <Name id={message.authorId} className="mention">
      @{authorName(members.get(message.authorId), message.authorId)}
    </Name>
  );
  let icon = <Pin size={14} />;
  let text: React.ReactNode;
  if (message.type === PINNED_MESSAGE) {
    text = (
      <>
        {author} pinned {message.reference ? <a href={`#m-${message.reference}`}>a message</a> : 'a message'} to this
        channel.
      </>
    );
  } else {
    icon = <Vote size={14} />;
    const fields = new Map(
      ((message.embeds[0] as { fields?: { name?: string; value?: string }[] } | undefined)?.fields ?? []).map(
        (field) => [field.name, field.value ?? ''],
      ),
    );
    const question = fields.get('poll_question_text') ?? 'a poll';
    const winner = fields.get('victor_answer_text');
    const votes = Number(fields.get('victor_answer_votes') ?? 0);
    const total = Number(fields.get('total_votes') ?? 0);
    const emojiId = fields.get('victor_answer_emoji_id');
    const emojiName = fields.get('victor_answer_emoji_name');
    text = (
      <>
        {author}&apos;s poll{' '}
        <b>
          <EmojiText text={question} />
        </b>{' '}
        has closed.{' '}
        {winner ? (
          <>
            Winner:{' '}
            {emojiId ? (
              <CustomEmoji
                id={emojiId}
                name={emojiName ?? null}
                animated={fields.get('victor_answer_emoji_animated') === 'true'}
              />
            ) : emojiName ? (
              <Twemoji emoji={emojiName} />
            ) : null}{' '}
            <b>
              <EmojiText text={winner} />
            </b>
            {total ? ` (${Math.round((votes / total) * 100)}% of ${total} votes)` : ''}
          </>
        ) : (
          'There was no winner.'
        )}
        {message.reference && (
          <>
            {' '}
            <a href={`#m-${message.reference}`}>See the poll</a>
          </>
        )}
      </>
    );
  }
  return (
    <Notice
      id={`m-${message.id}`}
      date={message.createdAt}
      accent="#5865f2"
      tile={icon}
      by={first ? noticeBy : undefined}
      deleted={message.deleted}
      state={state}
    >
      {text}
    </Notice>
  );
}

function Reply({ id, message }: { id: string; message: ReplyTarget | undefined }) {
  const { members } = useTicket();
  if (message === 'older')
    return (
      <div className="reply">
        <span className="reply-text">Original message is further up: load older messages</span>
      </div>
    );
  if (!message)
    return (
      <div className="reply">
        <span className="reply-text">Original message wasn&apos;t archived</span>
      </div>
    );
  const author = members.get(message.authorId);
  return (
    <div className="reply">
      <Avatar src={author?.avatar ?? null} size={16} />
      <Name id={message.authorId} className="reply-author">
        @{authorName(author, message.authorId)}
      </Name>
      <a className="reply-text" href={`#m-${id}`}>
        {message.deleted ? (
          'Message deleted'
        ) : message.content ? (
          <Markdown text={oneLine(message.content)} inline plain />
        ) : (
          'Click to see attachment'
        )}
      </a>
    </div>
  );
}
