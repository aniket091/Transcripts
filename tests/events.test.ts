import { ticketEvents } from '../src/lib/events';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const NOW = new Date('2026-01-02T00:00:00Z');
const at = (hour: number) => new Date(Date.UTC(2026, 0, 1, hour));
type State = Parameters<typeof ticketEvents>[1];

const ticket = (fields: Partial<State> = {}): State => ({
  open: true,
  deleted: false,
  name: 'ticket-0001',
  customName: null,
  priority: 'none',
  claimedAt: null,
  claimedById: null,
  closedAt: null,
  closedById: null,
  closeReason: null,
  addedMembers: [],
  category: 'Support',
  ...fields,
});
const lines = (before: State | null, after: State) =>
  ticketEvents(before, after, NOW).map(({ type, userId, detail }) => [type, userId, detail]);

describe('what happened to a ticket', () => {
  it('keeps the times the bot sent, and has no line for opening it', () => {
    const after = ticket({ open: false, claimedById: 'arjun', claimedAt: at(2), closedById: 'arjun', closedAt: at(3) });
    assert.deepEqual(
      ticketEvents(null, after, NOW).map(({ type, createdAt }) => [type, createdAt]),
      [
        ['claimed', at(2)],
        ['closed', at(3)],
      ],
    );
  });

  it('is nothing when the same ticket is sent again', () => {
    const same = ticket({ claimedById: 'arjun', addedMembers: ['riya'] });
    assert.deepEqual(lines(same, { ...same }), []);
  });

  it('names each change', () => {
    assert.deepEqual(lines(ticket(), ticket({ claimedById: 'arjun' })), [['claimed', 'arjun', null]]);
    assert.deepEqual(lines(ticket({ claimedById: 'arjun' }), ticket()), [['released', 'arjun', null]]);
    assert.deepEqual(lines(ticket({ addedMembers: ['riya'] }), ticket({ addedMembers: ['zoe'] })), [
      ['added', 'zoe', null],
      ['removed', 'riya', null],
    ]);
    assert.deepEqual(lines(ticket(), ticket({ customName: 'refund', priority: 'high', category: 'Billing' })), [
      ['renamed', null, 'refund'],
      ['moved', null, 'Billing'],
      ['priority', null, 'high'],
    ]);
    assert.deepEqual(lines(ticket(), ticket({ open: false, closedById: 'mia', closeReason: 'Done' })), [
      ['closed', 'mia', 'Done'],
    ]);
    assert.deepEqual(lines(ticket({ open: false }), ticket()), [['reopened', null, null]]);
    assert.deepEqual(lines(ticket(), ticket({ deleted: true })), [['deleted', null, null]]);
  });

  it("says nothing about the bot's own renames or a deleted category", () => {
    assert.deepEqual(lines(ticket(), ticket({ name: 'claimed-0001', category: null })), []);
  });
});
