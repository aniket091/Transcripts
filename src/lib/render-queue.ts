import { TtlMap } from './ttl-map';


export type Requester = { kind: 'bot' } | { kind: 'viewer'; userId: string };

type Refusal = 'busy' | 'duplicate';

interface Lane {
  running: number;
  waiting: (() => void)[];
  max: number;
  maxWaiting: number;
}

export class RenderQueue<T> {
  private readonly lanes: Record<Requester['kind'], Lane>;
  private readonly people = new Set<string>();
  private readonly done: TtlMap<string, T>;
  private readonly making = new Map<string, Promise<T>>();
  private readonly cacheable: (value: T) => boolean;

  constructor(options: {
    bot: number;
    viewers: number;
    viewersWaiting: number;
    cacheMs: number;
    cacheSize: number;
    cacheable?: (value: T) => boolean;
  }) {
    this.cacheable = options.cacheable ?? (() => true);
    this.lanes = {
      bot: { running: 0, waiting: [], max: options.bot, maxWaiting: Number.POSITIVE_INFINITY },
      viewer: { running: 0, waiting: [], max: options.viewers, maxWaiting: options.viewersWaiting },
    };
    this.done = new TtlMap(options.cacheMs, options.cacheSize);
  }

  async run(requester: Requester, key: string, make: () => Promise<T>): Promise<T | Refusal> {
    const cached = this.done.get(key);
    if (cached !== undefined) return cached;
    const person = requester.kind === 'viewer' ? requester.userId : null;
    if (person !== null && this.people.has(person)) return 'duplicate';
    const shared = this.making.get(key);
    if (shared) return shared;

    const lane = this.lanes[requester.kind];
    if (lane.running >= lane.max && lane.waiting.length >= lane.maxWaiting) return 'busy';
    if (person !== null) this.people.add(person);
    try {
      if (lane.running >= lane.max) {
        await new Promise<void>((resolve) => lane.waiting.push(resolve));
        const ready = this.done.get(key) ?? this.making.get(key);
        if (ready !== undefined) {
          lane.waiting.shift()?.();
          return ready;
        }
      }
      lane.running++;
      const promise = make();
      this.making.set(key, promise);
      try {
        const result = await promise;
        if (this.cacheable(result)) this.done.set(key, result);
        return result;
      } finally {
        this.making.delete(key);
        lane.running--;
        lane.waiting.shift()?.();
      }
    } finally {
      if (person !== null) this.people.delete(person);
    }
  }
}
