import type { MessageDTO, TicketEventDTO, TicketListItem } from '../src/lib/types';
import { groupTickets, timeline } from '../src/lib/grouping';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const ticket = (id: string, bot: string, categoryId: number | null) => ({ id, bot, categoryId }) as TicketListItem;

describe('the ticket list of a server', () => {
  it('keeps the tickets of each bot apart, even in categories with the same name', () => {
    const sections = groupTickets({
      bots: ['aurora', 'nova'].map((id) => ({ id, name: id, avatar: null })),
      categories: [
        { id: 1, bot: 'aurora', name: 'Support' },
        { id: 2, bot: 'nova', name: 'Support' },
        { id: 3, bot: 'nova', name: 'Empty' },
      ],
      tickets: [ticket('a', 'nova', 2), ticket('b', 'aurora', 1), ticket('c', 'nova', null), ticket('d', 'aurora', 9)],
    });
    assert.deepEqual(
      sections.map(({ bot, groups }) => [bot.id, groups.map((group) => [group.name, group.tickets.map((t) => t.id)])]),
      [
        [
          'aurora',
          [
            ['Support', ['b']],
            ['Deleted category', ['d']],
          ],
        ],
        [
          'nova',
          [
            ['Support', ['a']],
            ['Deleted category', ['c']],
          ],
        ],
      ],
    );
  });
});

describe('the messages of a ticket', () => {
  const message = (id: string, minute: string) =>
    ({ id, createdAt: `2026-01-01T00:${minute}:00.000Z`, components: [] as unknown[] }) as MessageDTO;
  const event = (id: number, minute: string) =>
    ({ id, createdAt: `2026-01-01T00:${minute}:00.000Z` }) as TicketEventDTO;
  const order = (more: boolean) =>
    timeline([message('a', '10'), message('b', '20')], [event(1, '05'), event(2, '15')], more).map(
      (item) => item.event?.id ?? item.message?.id,
    );

  it('have what happened to the ticket in between', () => {
    assert.deepEqual(order(false), [1, 'a', 2, 'b']);
  });

  it('leave out what is older than the loaded messages', () => {
    assert.deepEqual(order(true), ['a', 2, 'b']);
  });

  it("fold the bot's close message into the closed line, and nothing else", () => {
    const card = { ...message('card', '15'), components: [{ type: 1 }] };
    const opening = { ...message('opening', '05'), components: [{ type: 1 }] };
    const closed = { ...event(1, '15'), type: 'closed' } as TicketEventDTO;
    const claimed = { ...event(2, '15'), type: 'claimed' } as TicketEventDTO;
    const rows = (events: TicketEventDTO[], ...messages: MessageDTO[]) =>
      timeline(messages, events).map((item) => [item.event?.id ?? item.message?.id, item.card?.id]);
    assert.deepEqual(rows([closed], opening, card), [
      ['opening', undefined],
      [1, 'card'],
    ]);
    assert.deepEqual(rows([closed], message('text', '15')).flat().includes('text'), true);
    const again = { ...closed, id: 3 };
    const second = { ...card, id: 'second' };
    assert.deepEqual(rows([closed, again], card, second), [
      [1, 'card'],
      [3, 'second'],
    ]);
    assert.deepEqual(rows([closed, again], card), [
      [1, 'card'],
      [3, undefined],
    ]);
    assert.deepEqual(rows([claimed], card).flat().includes('card'), true);
  });
});
