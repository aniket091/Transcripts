import type { ReadableStream as NodeReadableStream } from 'node:stream/web';
import { mkdir, rename, rm, stat } from 'node:fs/promises';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createWriteStream } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { safeEqual } from '@/lib/seal';
import path from 'node:path';


const MIB = 1024 * 1024;

const KINDS = {
  avatars: { pattern: /^(a_)?[0-9a-f]{32}\.png$/, maxBytes: 4 * MIB },
  uploads: { pattern: /^\d{17,20}-\d{17,20}(\.\w{1,10})?$/, maxBytes: 25 * MIB },
} as const;

const MAX_WRITES = 8;
let writing = 0;

class TooLarge extends Error {}

const json = (body: object, status: number, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });

export async function receiveFile(
  request: Request,
  kind: string,
  name: string,
  options: { root: string; tokens: readonly string[] },
): Promise<Response> {
  const authorization = request.headers.get('authorization') ?? '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice('Bearer '.length) : '';
  if (!options.tokens.some((known) => safeEqual(token, known))) return json({ error: 'Unauthorized.' }, 401);
  const rule = Object.hasOwn(KINDS, kind) ? KINDS[kind as keyof typeof KINDS] : null;
  if (!rule || !rule.pattern.test(name)) return json({ error: 'Not a name this site stores.' }, 400);
  const stored = `${kind}/${name}`;
  const file = path.join(path.resolve(options.root), kind, name);
  if (await stat(file).catch(() => null)) return json({ path: stored }, 200);
  if (Number(request.headers.get('content-length') ?? 0) > rule.maxBytes) return json({ error: 'Too large.' }, 413);
  if (writing >= MAX_WRITES) return json({ error: 'Busy: try again soon.' }, 503, { 'Retry-After': '2' });

  writing++;
  const partial = `${file}.${randomUUID()}.part`;
  try {
    await mkdir(path.dirname(file), { recursive: true });
    let size = 0;
    const limit = new Transform({
      transform(chunk: Buffer, _encoding, done) {
        size += chunk.length;
        done(size > rule.maxBytes ? new TooLarge() : null, chunk);
      },
    });
    const body = request.body ? Readable.fromWeb(request.body as NodeReadableStream<Uint8Array>) : Readable.from([]);
    await pipeline(body, limit, createWriteStream(partial));
    await rename(partial, file);
    return json({ path: stored }, 201);
  } catch (error) {
    await rm(partial, { force: true }).catch(() => undefined);
    if (error instanceof TooLarge) return json({ error: 'Too large.' }, 413);
    throw error;
  } finally {
    writing--;
  }
}
