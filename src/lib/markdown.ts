export type Inline =
  | { type: 'text'; value: string }
  | { type: 'strong' | 'em' | 'underline' | 'strike' | 'spoiler'; children: Inline[] }
  | { type: 'code'; value: string }
  | { type: 'link'; url: string; children: Inline[] }
  | { type: 'url'; url: string }
  | { type: 'user' | 'role' | 'channel'; id: string }
  | { type: 'everyone'; value: '@everyone' | '@here' }
  | { type: 'emoji'; name: string; id: string; animated: boolean }
  | { type: 'timestamp'; unix: number; style: TimestampStyle }
  | { type: 'command'; name: string; id: string }
  | { type: 'br' };

export type Block =
  | { type: 'paragraph'; children: Inline[] }
  | { type: 'heading'; level: 1 | 2 | 3; children: Inline[] }
  | { type: 'subtext'; children: Inline[] }
  | { type: 'quote'; children: Block[] }
  | { type: 'codeBlock'; lang: string | null; value: string }
  | { type: 'list'; ordered: boolean; start: number; items: { children: Inline[]; lists: Block[] }[] };

export type TimestampStyle = 't' | 'T' | 'd' | 'D' | 'f' | 'F' | 's' | 'S' | 'R';

const MAX_DEPTH = 8;
const FENCE = /```(?:([\w+#.-]{1,20})\n)?([\s\S]*?)```/g;
const ESCAPABLE = /[\\*_~`|<>#\-[\]()@:.!]/;

const PATTERNS = {
  user: /^<@!?(\d{17,20})>/,
  role: /^<@&(\d{17,20})>/,
  channel: /^<#(\d{17,20})>/,
  emoji: /^<(a?):(\w{2,32}):(\d{17,20})>/,
  timestamp: /^<t:(-?\d{1,13})(?::([tTdDfFsSR]))?>/,
  command: /^<\/([\w -]{1,100}):(\d{17,20})>/,
  bracketUrl: /^<(https?:\/\/[^\s>]+)>/,
  maskedLink:
    /^\[([^\]\n]{1,256})\]\(\s*<?(https?:\/\/(?:\([^\s()<>]*\)|[^\s()<>])+)>?(?:\s+(?:"[^"\n]*"|'[^'\n]*'))?\s*\)/,
  url: /^https?:\/\/[^\s<]*[^\s<.,:;"'\]!?*_~|]/,
  em: /^\*(?=\S)((?:\*\*|\\[\s\S]|\s+(?:\\[\s\S]|[^\s*\\]|\*\*)|[^\s*\\])+?)\*(?!\*)/,
  emUnderscore: /^_(?![\s_])((?:__|\\[\s\S]|[^\\_])*?[^\s\\_]|(?:__|\\[\s\S]|[^\\_])+?__)_(?![\p{L}\p{N}_])/u,
};

const LIST_ITEM = /^(\s*)(?:([-*])|(\d{1,9})\.) (.*)$/;

const PAIRS = [
  ['**', 'strong'],
  ['__', 'underline'],
  ['~~', 'strike'],
  ['||', 'spoiler'],
] as const;

export function parseMarkdown(source: string): Block[] {
  const blocks: Block[] = [];
  let last = 0;
  for (const match of source.matchAll(FENCE)) {
    blocks.push(...parseText(source.slice(last, match.index), 0));
    blocks.push({
      type: 'codeBlock',
      lang: match[1] ?? null,
      value: (match[2] ?? '').replace(/^\n/, '').replace(/\n$/, ''),
    });
    last = match.index + match[0].length;
  }
  blocks.push(...parseText(source.slice(last), 0));
  return blocks;
}

function parseText(text: string, depth: number): Block[] {
  const blocks: Block[] = [];
  const lines = text.replace(/^\n+|\n+$/g, '').split('\n');
  if (lines.length === 1 && lines[0] === '') return blocks;
  let paragraph: string[] = [];
  const flush = () => {
    if (paragraph.length) blocks.push({ type: 'paragraph', children: parseInline(paragraph.join('\n'), 0) });
    paragraph = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (depth === 0 && line.startsWith('>>> ')) {
      flush();
      blocks.push({ type: 'quote', children: parseText([line.slice(4), ...lines.slice(i + 1)].join('\n'), 1) });
      return blocks;
    }
    if (depth === 0 && (line.startsWith('> ') || line === '>')) {
      flush();
      const quoted: string[] = [];
      while (i < lines.length && (lines[i]!.startsWith('> ') || lines[i] === '>')) quoted.push(lines[i++]!.slice(2));
      i--;
      blocks.push({ type: 'quote', children: parseText(quoted.join('\n'), 1) });
      continue;
    }
    const heading = /^(#{1,3}) (.+)$/.exec(line);
    if (heading) {
      flush();
      blocks.push({ type: 'heading', level: heading[1]!.length as 1 | 2 | 3, children: parseInline(heading[2]!, 0) });
      continue;
    }
    if (line.startsWith('-# ')) {
      flush();
      blocks.push({ type: 'subtext', children: parseInline(line.slice(3), 0) });
      continue;
    }
    if (LIST_ITEM.test(line)) {
      flush();
      const list = readList(lines, i);
      blocks.push(list.block);
      i = list.next - 1;
      continue;
    }
    paragraph.push(line);
  }
  flush();
  return blocks;
}

function readList(lines: string[], from: number): { block: Block; next: number } {
  const [, indent = '', , number] = LIST_ITEM.exec(lines[from]!)!;
  const items: { children: Inline[]; lists: Block[] }[] = [];
  let i = from;
  while (i < lines.length) {
    const item = LIST_ITEM.exec(lines[i]!);
    if (!item || item[1]!.length < indent.length) break;
    if (item[1]!.length > indent.length) {
      const inner = readList(lines, i);
      items.at(-1)!.lists.push(inner.block);
      i = inner.next;
      continue;
    }
    if (!!item[3] !== !!number) break;
    items.push({ children: parseInline(item[4]!, 0), lists: [] });
    i++;
  }
  return { block: { type: 'list', ordered: !!number, start: number ? Number(number) : 1, items }, next: i };
}

function trimUrl(url: string): string {
  const extra = url.split(')').length - url.split('(').length;
  const closing = /\)*$/.exec(url)![0].length;
  return extra > 0 ? url.slice(0, url.length - Math.min(extra, closing)).replace(/[.,:;"'\]!?*_~|]+$/, '') : url;
}

export function parseInline(source: string, depth = 0): Inline[] {
  const nodes: Inline[] = [];
  let text = '';
  const flush = () => {
    if (text) nodes.push({ type: 'text', value: text });
    text = '';
  };
  const push = (node: Inline) => {
    flush();
    nodes.push(node);
  };

  let i = 0;
  while (i < source.length) {
    const char = source[i]!;
    if (char === '\\' && i + 1 < source.length && ESCAPABLE.test(source[i + 1]!)) {
      text += source[i + 1];
      i += 2;
      continue;
    }
    if (char === '\n') {
      push({ type: 'br' });
      i++;
      continue;
    }
    if (!'`*_~|[<h@'.includes(char)) {
      text += char;
      i++;
      continue;
    }

    const rest = source.slice(i);
    let match: RegExpExecArray | null;

    if (char === '`') {
      const code = inlineCode(source, i);
      if (code) {
        push({ type: 'code', value: code.value.replace(/^ (.*) $/, '$1') });
        i = code.end;
      } else {
        while (source[i] === '`') text += source[i++];
      }
      continue;
    }

    const pair = depth < MAX_DEPTH ? PAIRS.find(([delimiter]) => rest.startsWith(delimiter)) : undefined;
    if (pair) {
      const [delimiter, type] = pair;
      let close = rest.indexOf(delimiter, delimiter.length + 1);
      while (close > 0 && rest[close + delimiter.length] === delimiter[0]) close++;
      if (close > delimiter.length) {
        push({ type, children: parseInline(rest.slice(delimiter.length, close), depth + 1) });
        i += close + delimiter.length;
        continue;
      }
    }

    if (depth < MAX_DEPTH && char === '*' && (match = PATTERNS.em.exec(rest))) {
      push({ type: 'em', children: parseInline(match[1]!, depth + 1) });
      i += match[0].length;
      continue;
    }
    if (
      depth < MAX_DEPTH &&
      char === '_' &&
      !/[\p{L}\p{N}]/u.test(source[i - 1] ?? '') &&
      (match = PATTERNS.emUnderscore.exec(rest))
    ) {
      push({ type: 'em', children: parseInline(match[1]!, depth + 1) });
      i += match[0].length;
      continue;
    }

    if (char === '[' && (match = PATTERNS.maskedLink.exec(rest))) {
      push({ type: 'link', url: match[2]!, children: parseInline(match[1]!, MAX_DEPTH - 1) });
      i += match[0].length;
      continue;
    }

    if (char === '<') {
      if ((match = PATTERNS.user.exec(rest))) push({ type: 'user', id: match[1]! });
      else if ((match = PATTERNS.role.exec(rest))) push({ type: 'role', id: match[1]! });
      else if ((match = PATTERNS.channel.exec(rest))) push({ type: 'channel', id: match[1]! });
      else if ((match = PATTERNS.emoji.exec(rest)))
        push({ type: 'emoji', animated: match[1] === 'a', name: match[2]!, id: match[3]! });
      else if ((match = PATTERNS.timestamp.exec(rest)))
        push({ type: 'timestamp', unix: Number(match[1]), style: (match[2] ?? 'f') as TimestampStyle });
      else if ((match = PATTERNS.command.exec(rest))) push({ type: 'command', name: match[1]!, id: match[2]! });
      else if ((match = PATTERNS.bracketUrl.exec(rest))) push({ type: 'url', url: match[1]! });
      if (match) {
        i += match[0].length;
        continue;
      }
    }

    if (char === 'h' && !/[\p{L}\p{N}]/u.test(source[i - 1] ?? '') && (match = PATTERNS.url.exec(rest))) {
      const url = trimUrl(match[0]);
      push({ type: 'url', url });
      i += url.length;
      continue;
    }

    if (char === '@') {
      const everyone = rest.startsWith('@everyone') ? '@everyone' : rest.startsWith('@here') ? '@here' : null;
      if (everyone) {
        push({ type: 'everyone', value: everyone });
        i += everyone.length;
        continue;
      }
    }

    text += char;
    i++;
  }
  flush();
  return nodes;
}

function inlineCode(source: string, start: number): { value: string; end: number } | null {
  let open = 0;
  while (source[start + open] === '`') open++;
  const firstRun = new Map<number, number>();
  for (let j = start + open; j < source.length; ) {
    if (source[j] !== '`') {
      j++;
      continue;
    }
    let length = 0;
    while (source[j + length] === '`') length++;
    if (length <= open && !firstRun.has(length)) firstRun.set(length, j);
    j += length;
  }
  for (let length = open; length > 0; length--) {
    const close = firstRun.get(length);
    if (close !== undefined) return { value: source.slice(start + length, close), end: close + length };
  }
  return null;
}

export function oneLine(source: string, maxLength = 160): string {
  const text = source
    .replace(FENCE, ' [code] ')
    .replace(/^(>>> |> |#{1,3} |-# )/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
}
