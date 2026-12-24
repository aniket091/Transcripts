export interface LiveBatch<
  M extends { id: string; updatedAt: string },
  T extends { updatedAt: string; deleted: boolean },
> {
  changed: M[];
  removed: { id: string; updatedAt: string }[];
  ticket: T | null;
}

type LiveListener = (event: 'messages' | 'removed' | 'ticket', data: unknown, id: string) => void;

export const OVERLAP_MS = 5_000;

interface Channel<M extends { id: string; updatedAt: string }, T extends { updatedAt: string; deleted: boolean }> {
  listeners: Set<LiveListener>;
  poll: (since: Date) => Promise<LiveBatch<M, T>>;
  cursor: number;
  sent: Map<string, string>;
  sentTicket: string | null;
}

export class LiveHub<M extends { id: string; updatedAt: string }, T extends { updatedAt: string; deleted: boolean }> {
  private readonly channels = new Map<string, Channel<M, T>>();

  constructor(private readonly intervalMs: number) {}

  subscribe(key: string, poll: (since: Date) => Promise<LiveBatch<M, T>>, listener: LiveListener): () => void {
    const existing = this.channels.get(key);
    const joined = existing ?? { listeners: new Set(), poll, cursor: Date.now(), sent: new Map(), sentTicket: null };
    joined.listeners.add(listener);
    if (!existing) {
      this.channels.set(key, joined);
      void this.loop(key, joined);
    }
    return () => {
      joined.listeners.delete(listener);
      if (!joined.listeners.size && this.channels.get(key) === joined) this.channels.delete(key);
    };
  }

  get size(): number {
    return this.channels.size;
  }

  private async loop(key: string, channel: Channel<M, T>) {
    while (channel.listeners.size) {
      try {
        if (await this.pollOnce(channel)) break;
      } catch (error) {
        console.error(`Live updates of ${key} failed.`, error);
      }
      await new Promise((resolve) => setTimeout(resolve, this.intervalMs));
    }
    if (this.channels.get(key) === channel) this.channels.delete(key);
  }

  private async pollOnce(channel: Channel<M, T>): Promise<boolean> {
    const { changed, removed, ticket } = await channel.poll(new Date(channel.cursor - OVERLAP_MS));
    const isNew = (row: { id: string; updatedAt: string }) => channel.sent.get(row.id) !== row.updatedAt;
    const fresh = changed.filter(isNew);
    const gone = removed.filter(isNew);
    for (const row of [...changed, ...removed])
      channel.cursor = Math.max(channel.cursor, new Date(row.updatedAt).valueOf());
    if (ticket) channel.cursor = Math.max(channel.cursor, new Date(ticket.updatedAt).valueOf());
    channel.cursor = Math.min(channel.cursor, Date.now());
    for (const row of [...fresh, ...gone]) channel.sent.set(row.id, row.updatedAt);
    const id = new Date(channel.cursor).toISOString();
    const emit = (event: 'messages' | 'removed' | 'ticket', data: unknown) => {
      for (const listener of channel.listeners) listener(event, data, id);
    };
    if (fresh.length) emit('messages', fresh);
    if (gone.length)
      emit(
        'removed',
        gone.map((row) => row.id),
      );
    let deleted = false;
    if (ticket && ticket.updatedAt !== channel.sentTicket) {
      channel.sentTicket = ticket.updatedAt;
      emit('ticket', ticket);
      deleted = ticket.deleted;
    }
    for (const [rowId, updatedAt] of channel.sent)
      if (new Date(updatedAt).valueOf() < channel.cursor - 2 * OVERLAP_MS) channel.sent.delete(rowId);
    return deleted;
  }
}

export class StreamLimit {
  private readonly open = new Map<string, number>();

  constructor(private readonly max: number) {}

  acquire(userId: string): boolean {
    const count = this.open.get(userId) ?? 0;
    if (count >= this.max) return false;
    this.open.set(userId, count + 1);
    return true;
  }

  release(userId: string) {
    const count = (this.open.get(userId) ?? 0) - 1;
    if (count > 0) this.open.set(userId, count);
    else this.open.delete(userId);
  }
}
