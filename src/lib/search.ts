import type { MemberDTO } from './types';
import { parseDay } from './days';

export const SEARCH_KEYS = ['from', 'mentions', 'has', 'before', 'after', 'during', 'author', 'pinned'] as const;
export const DAY_KEYS = ['before', 'after', 'during'] as const;
export const SEARCH_WORDS = {
  has: ['link', 'embed', 'file', 'image', 'video', 'sound'],
  author: ['user', 'bot'],
  pinned: ['true', 'false'],
} as const;
const FILTER = new RegExp(`(?<!\\S)(${SEARCH_KEYS.join('|')}):(?:"([^"]*)"?|(\\S*))`, 'gi');
const MAX_VALUES = 50;

export type SearchKey = (typeof SEARCH_KEYS)[number];
export type DayKey = (typeof DAY_KEYS)[number];
export type SearchFilters = Record<SearchKey, string[]>;
export type Has = (typeof SEARCH_WORDS.has)[number];

export interface MessageSearch {
  text: string;
  from: string[];
  mentions: string[];
  has: Has[];
  before: Date | null;
  after: Date | null;
  during: { from: Date; to: Date }[];
  author: string[];
  pinned: boolean | null;
}

export const noFilters = (): SearchFilters => ({
  from: [],
  mentions: [],
  has: [],
  before: [],
  after: [],
  during: [],
  author: [],
  pinned: [],
});

const isHas = (value: string): value is Has => (SEARCH_WORDS.has as readonly string[]).includes(value);

const isDay = (key: SearchKey) => (DAY_KEYS as readonly string[]).includes(key);
const isPerson = (key: SearchKey) => key === 'from' || key === 'mentions';

export function findPerson(people: MemberDTO[], value: string): MemberDTO | undefined {
  const name = value.toLowerCase();
  return people.find((member) => member.id === name || member.username.toLowerCase() === name);
}

function paramFor(key: SearchKey, raw: string, people: MemberDTO[]): string | undefined {
  if (isPerson(key)) return findPerson(people, raw)?.id;
  const value = raw.toLowerCase();
  if (isDay(key)) {
    const from = parseDay(value)?.toISOString();
    const to = parseDay(value, 1)?.toISOString();
    if (!from || !to) return undefined;
    return key === 'before' ? from : key === 'after' ? to : `${from}/${to}`;
  }
  return (SEARCH_WORDS[key as keyof typeof SEARCH_WORDS] as readonly string[]).find((word) => word === value);
}

export function splitSearch(input: string): { words: string; filters: SearchFilters } {
  const filters = noFilters();
  const words = input.replace(FILTER, (_match, name: string, quoted: string | undefined, plain: string | undefined) => {
    filters[name.toLowerCase() as SearchKey].push(quoted ?? plain ?? '');
    return ' ';
  });
  return { words: words.replace(/\s+/g, ' ').trim(), filters };
}

export const filterText = (key: SearchKey, value: string) => `${key}:${/\s/.test(value) ? `"${value}"` : value}`;

export function joinSearch(words: string, filters: SearchFilters): string {
  return [words, ...SEARCH_KEYS.flatMap((key) => filters[key].map((value) => filterText(key, value)))]
    .filter(Boolean)
    .join(' ');
}

export function knownFilters(filters: SearchFilters, people: MemberDTO[]): SearchFilters {
  const known = noFilters();
  for (const key of SEARCH_KEYS) {
    const values = filters[key]
      .filter((value) => paramFor(key, value, people))
      .map((value) => (isPerson(key) ? findPerson(people, value)!.username : value.toLowerCase()));
    known[key] = [...new Set(values)];
  }
  return known;
}

export function searchParams(input: string, members: Iterable<MemberDTO>): { params: string; unknown: string[] } {
  const people = [...members];
  const params = new URLSearchParams();
  const unknown: string[] = [];
  const { words, filters } = splitSearch(input);
  for (const key of SEARCH_KEYS)
    for (const value of filters[key]) {
      const param = paramFor(key, value, people);
      if (param) params.append(key, param);
      else unknown.push(`${key}:${value}`);
    }
  if (words) params.set('q', words);
  return { params: params.toString(), unknown };
}

export function readSearch(params: URLSearchParams): MessageSearch | null {
  const ids = (key: SearchKey) =>
    params
      .getAll(key)
      .filter((id) => /^\d{1,32}$/.test(id))
      .slice(0, MAX_VALUES);
  const parse = (text: string | undefined) => new Date(text ?? '');
  const valid = (date: Date) => !Number.isNaN(date.valueOf());
  const dates = (key: DayKey) =>
    params
      .getAll(key)
      .map(parse)
      .filter(valid)
      .sort((a, b) => a.valueOf() - b.valueOf());
  const search: MessageSearch = {
    text: params.get('q')?.trim().slice(0, 100) ?? '',
    from: ids('from'),
    mentions: ids('mentions'),
    has: params.getAll('has').filter(isHas),
    before: dates('before')[0] ?? null,
    after: dates('after').at(-1) ?? null,
    during: params
      .getAll('during')
      .slice(0, MAX_VALUES)
      .map((value) => value.split('/').map(parse))
      .flatMap(([from, to]) => (from && to && valid(from) && valid(to) ? [{ from, to }] : [])),
    author: params.getAll('author').filter((value) => value === 'user' || value === 'bot'),
    pinned: params.get('pinned') === 'true' ? true : params.get('pinned') === 'false' ? false : null,
  };
  const filtered = SEARCH_KEYS.some((key) => params.has(key));
  const understood = SEARCH_KEYS.every((key) => {
    const value = search[key];
    return !params.has(key) || (Array.isArray(value) ? value.length > 0 : value !== null);
  });
  return understood && (filtered || search.text.length >= 2) ? search : null;
}
