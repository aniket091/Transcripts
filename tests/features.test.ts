import { summarize, type InsightRow } from '../src/lib/insights';
import { listQuery, snowflakeDate } from '../src/lib/tickets';
import { isOnMessage, memberMayGet } from '../src/lib/files';
import { contentSecurityPolicy } from '../src/proxy';
import { length } from '../src/lib/duration';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';


const MINUTE = 60_000;
const at = (minutes: number) => new Date(Date.UTC(2026, 0, 1) + minutes * MINUTE);
const row = (fields: Partial<InsightRow>): InsightRow => ({
  categoryId: 1,
  open: false,
  deleted: false,
  createdAt: at(0),
  claimedAt: null,
  firstResponseAt: null,
  closedAt: null,
  createdById: 'creator',
  claimedById: null,
  closedById: null,
  ...fields,
});

describe('staff insights', () => {
  it('leave out members who closed their own ticket', () => {
    assert.deepEqual(summarize([row({ closedById: 'creator', closedAt: at(5) })], []).staff, []);
  });

  it('give medians and averages per server, category and staff member', () => {
    const data = summarize(
      [
        row({ firstResponseAt: at(10), claimedAt: at(5), closedAt: at(60), claimedById: 'a', closedById: 'a' }),
        row({ firstResponseAt: at(30), claimedAt: at(20), closedAt: at(120), claimedById: 'b', closedById: 'a' }),
        row({ categoryId: 2, open: true, firstResponseAt: at(2), claimedById: 'a' }),
        row({ categoryId: 99, open: true }),
      ],
      [
        { id: 1, bot: 'aurora', name: 'Support' },
        { id: 2, bot: 'aurora', name: 'Reports' },
      ],
      new Map([['a', 'Alice']]),
    );
    assert.equal(data.total, 4);
    assert.equal(data.open, 2);
    assert.deepEqual(data.firstResponse, { median: 10 * MINUTE, average: 14 * MINUTE, count: 3 });
    assert.equal(data.close.median, 90 * MINUTE);
    assert.deepEqual(
      data.categories.map((c) => [c.name, c.total, c.open]),
      [
        ['Support', 2, 0],
        ['Reports', 1, 1],
        ['Deleted category', 1, 1],
      ],
    );
    const alice = data.staff.find((s) => s.id === 'a')!;
    assert.deepEqual(
      [alice.name, alice.claimed, alice.closed, alice.firstResponse.median],
      ['Alice', 2, 2, 6 * MINUTE],
    );
    assert.equal(data.staff.find((s) => s.id === 'b')!.name, null);
  });

  it('leave out times before the ticket opened, and say lengths plainly', () => {
    assert.equal(summarize([row({ firstResponseAt: at(-5) })], []).firstResponse.count, 0);
    assert.equal(length(30_000), 'under a minute');
    assert.equal(length(125 * MINUTE), '2 h 5 min');
    assert.equal(length(3 * 24 * 60 * MINUTE), '3 days');
  });
});

describe('ticket list filters', () => {
  it('read known values and ignore anything else', () => {
    assert.deepEqual(
      listQuery(
        new URLSearchParams(
          'bot=nova&q=refund&status=open&category=3&priority=high&claimed=me&offset=100&limit=5000&hide=deleted.everything',
        ),
      ),
      {
        bot: 'nova',
        search: 'refund',
        status: 'open',
        hide: ['deleted'],
        categoryId: 3,
        priority: 'high',
        claimedByMe: true,
        offset: 100,
        limit: 1000,
      },
    );
    assert.deepEqual(
      listQuery(new URLSearchParams('status=everything&category=x&priority=urgent&claimed=you&offset=-4&limit=0')),
      {
        bot: undefined,
        search: undefined,
        status: undefined,
        hide: undefined,
        categoryId: undefined,
        priority: undefined,
        claimedByMe: undefined,
        offset: undefined,
        limit: undefined,
      },
    );
  });
});

describe('files a member may get', () => {
  it('only those still on the message', () => {
    const attachments = [{ id: '1', url: 'uploads/400000000000000001-1.png' }, null, { url: 42 }];
    assert.equal(isOnMessage(attachments, '400000000000000001-1.png'), true);
    assert.equal(isOnMessage(attachments, '400000000000000001-2.png'), false);
    assert.equal(isOnMessage([], '400000000000000001-1.png'), false);
  });

  it('never from a deleted message or a staff note', () => {
    const attachments = [{ url: 'uploads/400000000000000001-1.png' }];
    const name = '400000000000000001-1.png';
    assert.equal(memberMayGet({ deleted: false, isNote: false, attachments }, name), true);
    assert.equal(memberMayGet({ deleted: true, isNote: false, attachments }, name), false);
    assert.equal(memberMayGet({ deleted: false, isNote: true, attachments }, name), false);
  });
});

describe('content security policy', () => {
  it('runs only scripts with the nonce (and eval only in development)', () => {
    const policy = contentSecurityPolicy('abc', false);
    assert.match(policy, /script-src 'self' 'nonce-abc' 'strict-dynamic'(;|$)/);
    assert.match(policy, /frame-ancestors 'none'/);
    assert.match(policy, /object-src 'none'/);
    assert.match(policy, /connect-src 'self' https:\/\/cdn\.discordapp\.com(;|$)/);
    assert.doesNotMatch(policy, /unsafe-eval/);
    assert.match(contentSecurityPolicy('abc', true), /'unsafe-eval'/);
  });
});

describe('Discord member since', () => {
  it('comes from the member id', () => {
    assert.equal(snowflakeDate('175928847299117063').toISOString(), '2016-04-30T11:18:25.796Z');
  });
});
