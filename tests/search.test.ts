import { joinSearch, knownFilters, readSearch, searchParams, splitSearch } from '../src/lib/search';
import type { MemberDTO } from '../src/lib/types';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';


const people = [
  { id: '300000000000000001', username: 'mia' },
  { id: '300000000000000002', username: 'Ticket Tool' },
] as MemberDTO[];
const read = (input: string) => readSearch(new URLSearchParams(searchParams(input, people).params));

describe('search in a ticket', () => {
  it('turns filters into ids, kinds and local days, and keeps the other words', () => {
    assert.deepEqual(read('role from:Mia from:"ticket tool" has:image after:2026-01-30 before:2026-02-01  gone'), {
      text: 'role gone',
      from: ['300000000000000001', '300000000000000002'],
      mentions: [],
      has: ['image'],
      before: new Date(2026, 1, 1),
      after: new Date(2026, 0, 31),
      during: [],
      author: [],
      pinned: null,
    });
    const days = read('before:2026-02-05 before:2026-02-01 after:2026-01-03 after:2026-01-30 during:2026-01-31');
    assert.deepEqual(days?.before, new Date(2026, 1, 1));
    assert.deepEqual(days?.after, new Date(2026, 0, 31));
    assert.deepEqual(days?.during, [{ from: new Date(2026, 0, 31), to: new Date(2026, 1, 1) }]);
    assert.deepEqual(read('author:bot pinned:FALSE')?.author, ['bot']);
    assert.equal(read('author:bot pinned:FALSE')?.pinned, false);
  });

  it('fills the filters window from the text and writes it back', () => {
    const { words, filters } = splitSearch('gone from:300000000000000002 from:bob  has:Link has:link role');
    const known = knownFilters(filters, people);
    assert.deepEqual(known.from, ['Ticket Tool']);
    assert.equal(joinSearch(words, known), 'gone role from:"Ticket Tool" has:link');
  });

  it('leaves links and unknown words alone', () => {
    assert.equal(read('https://example.com to:mia')?.text, 'https://example.com to:mia');
  });

  it('names what it does not know', () => {
    assert.deepEqual(searchParams('from:bob has:cake before:2026-02-31 hi', people), {
      params: 'q=hi',
      unknown: ['from:bob', 'has:cake', 'before:2026-02-31'],
    });
  });

  it('refuses searches without enough to go on, or with broken filters', () => {
    const refused = [
      '',
      'q=a',
      'from=x',
      'q=role&has=cake',
      'q=role&before=never',
      'pinned=maybe',
      'during=2026-01-01',
      'author=cat',
    ];
    for (const params of refused) assert.equal(readSearch(new URLSearchParams(params)), null, params);
    assert.ok(readSearch(new URLSearchParams('has=link')));
  });
});
