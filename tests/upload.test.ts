import { mkdtemp, readdir, readFile, stat, writeFile, mkdir } from 'node:fs/promises';
import { receiveFile } from '../src/lib/upload';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import path from 'node:path';


const TOKEN = 't'.repeat(20);
const AVATAR = `${'a'.repeat(32)}.png`;
const UPLOAD = '100000000000000001-100000000000000002.png';

const put = (body: BodyInit | null, headers: Record<string, string> = {}) =>
  new Request('http://site/api/files/x/y', {
    method: 'PUT',
    headers: { Authorization: `Bearer ${TOKEN}`, ...headers },
    body,
  });

describe('files the bot uploads', () => {
  it('need the bot token', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'transcripts-'));
    for (const authorization of ['', 'Bearer nope', TOKEN]) {
      const request = new Request('http://site', { method: 'PUT', headers: { Authorization: authorization } });
      assert.equal((await receiveFile(request, 'avatars', AVATAR, { root, tokens: [TOKEN] })).status, 401);
    }
    assert.deepEqual(await readdir(root), []);
  });

  it('take only the names the bot gives', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'transcripts-'));
    const refused: [string, string][] = [
      ['transcripts', '100000000000000001.json'],
      ['avatars', '../x.png'],
      ['avatars', 'abc.png'],
      ['avatars', `${'a'.repeat(32)}.html`],
      ['uploads', '..'],
      ['uploads', '100000000000000001-100000000000000002.png.part'],
      ['uploads', '100000000000000001-../../etc'],
      ['__proto__', 'x'],
    ];
    for (const [kind, name] of refused)
      assert.equal((await receiveFile(put('x'), kind, name, { root, tokens: [TOKEN] })).status, 400, `${kind}/${name}`);
    assert.deepEqual(await readdir(root), []);
  });

  it('save the file whole and say where', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'transcripts-'));
    const response = await receiveFile(put('picture'), 'uploads', UPLOAD, { root, tokens: [TOKEN] });
    assert.equal(response.status, 201);
    assert.deepEqual(await response.json(), { path: `uploads/${UPLOAD}` });
    assert.equal(await readFile(path.join(root, 'uploads', UPLOAD), 'utf8'), 'picture');
    assert.deepEqual(await readdir(path.join(root, 'uploads')), [UPLOAD]);
  });

  it('keep a file already there', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'transcripts-'));
    await mkdir(path.join(root, 'avatars'));
    const file = path.join(root, 'avatars', AVATAR);
    await writeFile(file, 'old');
    const before = (await stat(file)).mtimeMs;
    const response = await receiveFile(put('new'), 'avatars', AVATAR, { root, tokens: [TOKEN] });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { path: `avatars/${AVATAR}` });
    assert.equal(await readFile(file, 'utf8'), 'old');
    assert.equal((await stat(file)).mtimeMs, before);
  });

  it('refuse files over the limit, by their length or while reading, and leave nothing behind', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'transcripts-'));
    const declared = put('small', { 'Content-Length': String(5 * 1024 * 1024) });
    assert.equal((await receiveFile(declared, 'avatars', AVATAR, { root, tokens: [TOKEN] })).status, 413);
    const big = new Uint8Array(4 * 1024 * 1024 + 1);
    const chunks = new ReadableStream({
      start(controller) {
        for (let at = 0; at < big.length; at += 65536) controller.enqueue(big.subarray(at, at + 65536));
        controller.close();
      },
    });
    const streamed = new Request('http://site', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${TOKEN}` },
      body: chunks,
      duplex: 'half',
    } as RequestInit);
    assert.equal((await receiveFile(streamed, 'avatars', AVATAR, { root, tokens: [TOKEN] })).status, 413);
    assert.deepEqual(await readdir(path.join(root, 'avatars')), []);
  });
});
