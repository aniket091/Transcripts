import type { MessageDTO, TicketEventDTO, TicketListItem } from '../src/lib/types';
import { groupTickets, startsGroup, timeline } from '../src/lib/grouping';
import { mentionedIds } from '../src/lib/mentions';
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
    ({ id, createdAt: `2026-01-01T00:${minute}:00.000Z`, embeds: [] as unknown[], components: [] as unknown[] }) as MessageDTO;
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

describe('what the bot posted a message about', () => {
  const at = (second: number) => new Date(Date.UTC(2026, 0, 1, 0, 0, second)).toISOString();
  const [staff, ann, ben] = ['798934457746325001', '798934457746325002', '798934457746325003'];
  const notice = (second: number, text: string, layout = true) =>
    ({
      id: `m${second}`,
      createdAt: at(second),
      content: '',
      embeds: layout ? [] : [{ description: text }],
      components: layout ? [{ type: 17, components: [{ type: 10, content: text }] }] : [],
    }) as unknown as MessageDTO;
  const event = (second: number, type: string, userId: string | null, detail: string | null = null) =>
    ({ id: second, createdAt: at(second), type, userId, detail }) as TicketEventDTO;
  const rows = (messages: MessageDTO[], events: TicketEventDTO[]) =>
    timeline(messages, events).map((item) => item.event?.id ?? item.message?.id);

  it('has no line of its own', () => {
    const added = notice(10, `<@${staff}> added <@${ann}> to the ticket.`);
    const removed = notice(20, `<@${staff}> removed <@${ann}>, <@${ben}> from the ticket.`, false);
    assert.deepEqual(rows([added], [event(11, 'added', ann)]), ['m10'], 'the site can hear of it later');
    assert.deepEqual(rows([removed], [event(19, 'removed', ann), event(19, 'removed', ben)]), ['m20']);
    const moved = notice(30, `<@${staff}> moved this ticket from ***Support*** to ***Say "hi"***.`);
    assert.deepEqual(rows([moved], [event(30, 'moved', null, 'Say "hi"')]), ['m30']);
    const reopened = notice(40, `<@${ann}>, your ticket has been reopened by <@${staff}>.`);
    assert.deepEqual(rows([reopened], [event(39, 'reopened', null)]), ['m40']);
    const claimed = notice(50, `<@${staff}> claimed the ticket.`);
    const released = notice(55, `<@${ben}> released the ticket from <@${staff}>.`);
    const both = [event(50, 'claimed', staff), event(55, 'released', staff)];
    assert.deepEqual(rows([claimed, released], both), ['m50', 'm55']);
  });

  it('a message about opening it again is not the one about the close before it', () => {
    const reopened = notice(40, `<@${ann}>, your ticket has been reopened by <@${staff}>.`);
    const items = timeline([reopened], [event(20, 'closed', staff), event(39, 'reopened', null)]);
    assert.deepEqual(items.map((item) => [item.event?.id ?? item.message?.id, item.card?.id]), [[20, undefined], ['m40', undefined]]);
  });

  it('keeps its line when no message says it', () => {
    const added = notice(10, `<@${staff}> added <@${ann}> to the ticket.`);
    assert.deepEqual(rows([added], [event(9, 'added', ben)]), [9, 'm10'], 'someone else');
    assert.deepEqual(rows([added], [event(100, 'removed', ann)]), ['m10', 100], 'much later');
    assert.deepEqual(rows([added], [event(9, 'claimed', staff)]), [9, 'm10'], 'a message about something else');
    const chat = { ...notice(10, ''), components: [], content: `<@${ann}>` } as MessageDTO;
    assert.deepEqual(rows([chat], [event(9, 'added', ann)]), [9, 'm10'], 'a member mentions them');
  });
});

describe('a ticket action', () => {
  const at = (minute: number) => new Date(Date.UTC(2026, 0, 1, 0, minute)).toISOString();
  const post = (minute: number, authorId: string, text: string) =>
    ({ id: `m${minute}`, authorId, createdAt: at(minute), content: '', embeds: [{ description: text }], components: [] }) as unknown as MessageDTO;
  const event = (minute: number, type: string, userId: string | null = null) =>
    ({ id: minute, createdAt: at(minute), type, userId, detail: null }) as TicketEventDTO;

  it('also counts as one of the bot when it is an earlier close or a pin, but the last close stands alone', () => {
    const pin = { ...post(3, 'ann', ''), type: 6, embeds: [] } as MessageDTO;
    const items = timeline(
      [post(0, 'bot', 'Welcome'), pin],
      [event(1, 'closed'), event(2, 'reopened'), event(4, 'closed')],
      false,
      (id) => id === 'bot',
    );
    assert.deepEqual(items.map((item) => item.authorId), ['bot', 'bot', 'bot', 'bot', undefined]);
  });

  it("is grouped with the bot's messages around it", () => {
    const ann = '798934457746325002';
    const items = timeline(
      [post(0, 'bot', 'Welcome'), post(2, 'bot', `<@${ann}> was added`), post(4, 'bot', 'Hi'), post(5, 'ann', 'Hello')],
      [event(1, 'claimed', ann), event(2, 'added', ann), event(6, 'released', ann), event(20, 'renamed')],
      false,
      (id) => id === 'bot',
    );
    assert.deepEqual(
      items.map((item, i) => [item.event?.id ?? item.message?.id, startsGroup(item, items[i - 1], false), !!item.action]),
      [
        ['m0', true, false],
        [1, false, false],
        ['m2', false, true],
        ['m4', false, false],
        ['m5', true, false],
        [6, true, false],
        [20, true, false],
      ],
    );
  });
});

describe('the people a message names', () => {
  it('are found in its text, embeds and components', () => {
    const id = (n: number) => String(798934457746325000n + BigInt(n));
    const message = {
      content: `<@${id(1)}> and <@&${id(2)}>, not <#${id(3)}>`,
      embeds: [{ description: `<@!${id(4)}>` }],
      components: [{ type: 17, components: [{ type: 10, content: `added <@${id(5)}> to the ticket.` }] }],
    };
    assert.deepEqual(mentionedIds(message), [id(1), id(2), id(4), id(5)]);
  });
});
