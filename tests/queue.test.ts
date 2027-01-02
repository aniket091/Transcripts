import { LiveHub, StreamLimit, type LiveBatch } from '../src/lib/live';
import { RenderQueue } from '../src/lib/render-queue';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';


const options = { bot: 1, viewers: 1, viewersWaiting: 1, cacheMs: 60_000, cacheSize: 4 };
const viewer = (userId: string) => ({ kind: 'viewer' as const, userId });
const bot = { kind: 'bot' as const };

function gate<T>(value: T) {
  let open!: () => void;
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });
  return {
    open,
    task: async () => {
      await opened;
      return value;
    },
  };
}

describe('transcript file queue', () => {
  it('lets each viewer make one file at a time', async () => {
    const queue = new RenderQueue<string>(options);
    const first = gate('a');
    const running = queue.run(viewer('1'), 'ticket-a', first.task);
    assert.equal(await queue.run(viewer('1'), 'ticket-b', async () => 'b'), 'duplicate');
    first.open();
    assert.equal(await running, 'a');
    assert.equal(await queue.run(viewer('1'), 'ticket-b', async () => 'b'), 'b');
  });

  it('refuses viewers once the queue is full, but never holds up the bot', async () => {
    const queue = new RenderQueue<string>(options);
    const first = gate('a');
    const second = gate('b');
    const running = queue.run(viewer('1'), 'ticket-a', first.task);
    const waiting = queue.run(viewer('2'), 'ticket-b', second.task);
    assert.equal(await queue.run(viewer('3'), 'ticket-c', async () => 'c'), 'busy');
    assert.equal(await queue.run(bot, 'ticket-d', async () => 'd'), 'd');
    first.open();
    second.open();
    assert.deepEqual(await Promise.all([running, waiting]), ['a', 'b']);
  });

  it('sends a finished file again without making it, and makes a file asked for twice at once once', async () => {
    const queue = new RenderQueue<string>(options);
    let made = 0;
    const make = async () => `file ${++made}`;
    const [a, b] = await Promise.all([queue.run(viewer('1'), 'same', make), queue.run(viewer('2'), 'same', make)]);
    assert.equal(a, 'file 1');
    assert.equal(b, 'file 1');
    assert.equal(await queue.run(bot, 'same', make), 'file 1');
    assert.equal(made, 1);
    assert.equal(await queue.run(bot, 'changed since', make), 'file 2');
  });

  it('keeps no file it was told not to cache, and frees the slot when making fails', async () => {
    const queue = new RenderQueue<string>({ ...options, cacheable: (file) => file !== 'huge' });
    let made = 0;
    await queue.run(viewer('1'), 'big', async () => (made++, 'huge'));
    await queue.run(viewer('1'), 'big', async () => (made++, 'huge'));
    assert.equal(made, 2);
    await assert.rejects(
      queue.run(viewer('1'), 'broken', async () => {
        throw new Error('render failed');
      }),
    );
    assert.equal(await queue.run(viewer('1'), 'after', async () => 'ok'), 'ok');
  });
});

describe('live streams', () => {
  it('cap the streams per person', () => {
    const limit = new StreamLimit(2);
    assert.equal(limit.acquire('1'), true);
    assert.equal(limit.acquire('1'), true);
    assert.equal(limit.acquire('1'), false);
    assert.equal(limit.acquire('2'), true);
    limit.release('1');
    assert.equal(limit.acquire('1'), true);
  });

  it('share one poller per ticket, send each change once, and stop when nobody watches', async () => {
    type Row = { id: string; updatedAt: string };
    type Ticket = { updatedAt: string; deleted: boolean };
    const hub = new LiveHub<Row, Ticket>(5);
    let polls = 0;
    const stamp = new Date().toISOString();
    const poll = async (): Promise<LiveBatch<Row, Ticket>> => {
      polls++;
      return { changed: [{ id: '1', updatedAt: stamp }], removed: [], ticket: null };
    };
    const a: unknown[] = [];
    const b: unknown[] = [];
    const stopA = hub.subscribe('t:staff', poll, (event, data) => a.push([event, data]));
    const stopB = hub.subscribe('t:staff', poll, (event, data) => b.push([event, data]));
    await new Promise((resolve) => setTimeout(resolve, 40));
    assert.equal(hub.size, 1);
    assert.ok(polls > 1);
    assert.deepEqual(a, [['messages', [{ id: '1', updatedAt: stamp }]]]);
    assert.deepEqual(b, a);
    stopA();
    stopB();
    assert.equal(hub.size, 0);
    const after = polls;
    await new Promise((resolve) => setTimeout(resolve, 30));
    assert.ok(polls <= after + 1);
  });

  it('stop polling a deleted ticket', async () => {
    const hub = new LiveHub<{ id: string; updatedAt: string }, { updatedAt: string; deleted: boolean }>(5);
    let polls = 0;
    const events: string[] = [];
    hub.subscribe(
      't:member',
      async () => {
        polls++;
        return { changed: [], removed: [], ticket: { updatedAt: new Date().toISOString(), deleted: true } };
      },
      (event) => events.push(event),
    );
    await new Promise((resolve) => setTimeout(resolve, 40));
    assert.equal(polls, 1);
    assert.deepEqual(events, ['ticket']);
    assert.equal(hub.size, 0);
  });
});
