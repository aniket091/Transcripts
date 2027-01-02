'use client';

import { useTicket, type TicketContextValue } from '@/components/ticket/TicketContext';
import { parseInline, parseMarkdown, type Block, type Inline } from '@/lib/markdown';
import { emojiOnlyCount, JUMBO_LIMIT, splitEmoji } from '@/lib/emoji';
import { Fragment, useMemo, useState, type ReactNode } from 'react';
import { copyText } from '@/components/ui/copy';
import { CustomEmoji, Twemoji } from './Emoji';
import { Time } from '@/components/ui/Time';
import { Copy } from 'lucide-react';


export function Markdown({
  text,
  inline = false,
  suffix,
  jumbo = false,
  plain = false,
}: {
  text: string;
  inline?: boolean;
  suffix?: ReactNode;
  jumbo?: boolean;
  plain?: boolean;
}) {
  const context = useTicket();
  const ticket = useMemo(() => (plain ? { ...context, plain: true } : context), [context, plain]);
  const tree = useMemo(() => (inline ? null : parseMarkdown(text)), [text, inline]);
  const inlineTree = useMemo(() => (inline ? parseInline(text) : null), [text, inline]);
  const big = useMemo(() => jumbo && (emojiOnlyCount(text) ?? JUMBO_LIMIT + 1) <= JUMBO_LIMIT, [jumbo, text]);
  if (inlineTree)
    return (
      <span className="md">
        {renderInlines(inlineTree, ticket)}
        {suffix}
      </span>
    );
  const blocks = tree!;
  const last = blocks.at(-1);
  const inlineSuffix = last && (last.type === 'paragraph' || last.type === 'heading' || last.type === 'subtext');
  return (
    <div className={big ? 'md jumbo' : 'md'}>
      {blocks.map((block, i) => (
        <Fragment key={i}>
          {renderBlock(block, ticket, inlineSuffix && i === blocks.length - 1 ? suffix : null)}
        </Fragment>
      ))}
      {!inlineSuffix && suffix}
    </div>
  );
}

type Context = TicketContextValue & { plain?: boolean };

function renderBlock(block: Block, ticket: Context, suffix: ReactNode = null): ReactNode {
  switch (block.type) {
    case 'paragraph':
      return (
        <p>
          {renderInlines(block.children, ticket)}
          {suffix}
        </p>
      );
    case 'heading': {
      const Heading = `h${block.level}` as 'h1' | 'h2' | 'h3';
      return (
        <Heading>
          {renderInlines(block.children, ticket)}
          {suffix}
        </Heading>
      );
    }
    case 'subtext':
      return (
        <p className="subtext">
          {renderInlines(block.children, ticket)}
          {suffix}
        </p>
      );
    case 'quote':
      return (
        <blockquote>
          {block.children.map((child, i) => (
            <Fragment key={i}>{renderBlock(child, ticket)}</Fragment>
          ))}
        </blockquote>
      );
    case 'codeBlock':
      return <CodeBlock lang={block.lang} value={block.value} />;
    case 'list': {
      const items = block.items.map((item, i) => (
        <li key={i}>
          {renderInlines(item.children, ticket)}
          {item.lists.map((list, n) => (
            <Fragment key={n}>{renderBlock(list, ticket)}</Fragment>
          ))}
        </li>
      ));
      return block.ordered ? <ol start={block.start}>{items}</ol> : <ul>{items}</ul>;
    }
  }
}

function renderInlines(nodes: Inline[], ticket: Context): ReactNode {
  return nodes.map((node, i) => <Fragment key={i}>{renderInline(node, ticket)}</Fragment>);
}

function renderInline(node: Inline, ticket: Context): ReactNode {
  switch (node.type) {
    case 'text':
      return splitEmoji(node.value).map((part, i) =>
        part.emoji ? <Twemoji key={i} emoji={part.value} /> : part.value,
      );
    case 'br':
      return <br />;
    case 'strong':
      return <strong>{renderInlines(node.children, ticket)}</strong>;
    case 'em':
      return <em>{renderInlines(node.children, ticket)}</em>;
    case 'underline':
      return <u>{renderInlines(node.children, ticket)}</u>;
    case 'strike':
      return <s>{renderInlines(node.children, ticket)}</s>;
    case 'spoiler':
      return ticket.plain ? (
        <span className="spoiler">{renderInlines(node.children, ticket)}</span>
      ) : (
        <Spoiler>{renderInlines(node.children, ticket)}</Spoiler>
      );
    case 'code':
      return <code>{node.value}</code>;
    case 'link':
      return ticket.plain ? (
        <span className="link">{renderInlines(node.children, ticket)}</span>
      ) : (
        <a href={node.url} target="_blank" rel="noopener noreferrer nofollow" title={node.url}>
          {renderInlines(node.children, ticket)}
        </a>
      );
    case 'url':
      return ticket.plain ? (
        <span className="link">{node.url}</span>
      ) : (
        <a href={node.url} target="_blank" rel="noopener noreferrer nofollow">
          {node.url}
        </a>
      );
    case 'user': {
      const member = ticket.members.get(node.id);
      return member && !ticket.plain ? (
        <button
          type="button"
          className="mention"
          title={`@${member.username}`}
          onClick={(event) => ticket.openUser(node.id, event.currentTarget)}
        >
          @{member.displayName}
        </button>
      ) : (
        <span className="mention" title={member ? `@${member.username}` : node.id}>
          @{member?.displayName ?? 'unknown-user'}
        </span>
      );
    }
    case 'role': {
      const role = ticket.roles.get(node.id);
      const style = role?.color ? { color: role.color, background: `${role.color}26` } : undefined;
      return (
        <span className="mention" style={style} title={node.id}>
          @{role?.name ?? 'unknown-role'}
        </span>
      );
    }
    case 'channel':
      return (
        <span className="mention" title={node.id}>
          #{node.id === ticket.ticketId ? ticket.ticketName : 'unknown-channel'}
        </span>
      );
    case 'everyone':
      return <span className="mention">{node.value}</span>;
    case 'command':
      return <span className="mention">/{node.name}</span>;
    case 'emoji':
      return <CustomEmoji id={node.id} name={node.name} animated={node.animated} />;
    case 'timestamp':
      return <Time className="time-mention" date={node.unix * 1000} style={node.style} />;
  }
}

function CodeBlock({ lang, value }: { lang: string | null; value: string }) {
  const ticket = useTicket();
  const copy = () => {
    void copyText(value).then((done) => ticket.notify(done ? 'Copied the code' : "Couldn't copy the code"));
  };
  return (
    <div className="code-block">
      <pre>
        <code data-lang={lang ?? undefined}>{value}</code>
      </pre>
      {!ticket.offline && (
        <button type="button" className="code-copy" onClick={copy} aria-label="Copy the code" title="Copy">
          <Copy size={16} />
        </button>
      )}
    </div>
  );
}

function Spoiler({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState(false);
  if (shown) return <span className="spoiler shown">{children}</span>;
  const reveal = () => setShown(true);
  return (
    <span
      className="spoiler"
      onClick={reveal}
      role="button"
      tabIndex={0}
      aria-label="Spoiler: show"
      onKeyDown={(event) => (event.key === 'Enter' || event.key === ' ') && (event.preventDefault(), reveal())}
    >
      {children}
    </span>
  );
}
