import { byteRange, storedFile, storedPath } from '../src/lib/files';
import { safeEqual, seal, unseal } from '../src/lib/seal';
import { safeReturnTo } from '../src/lib/session';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import config from '../next.config';
import path from 'node:path';


const SECRET = 'a'.repeat(40);

describe('sealed cookies', () => {
  it('open with the same secret', () => {
    const value = { userId: '300000000000000001', expiresAt: 1 };
    assert.deepEqual(unseal(seal(value, SECRET), SECRET), value);
  });

  it('are different each time (random IV)', () => {
    assert.notEqual(seal({ a: 1 }, SECRET), seal({ a: 1 }, SECRET));
  });

  it('refuse another secret, any changed byte, and garbage', () => {
    const sealed = seal({ admin: false }, SECRET);
    assert.equal(unseal(sealed, 'b'.repeat(40)), null);
    const raw = Buffer.from(sealed, 'base64url');
    for (const index of [0, 12, 28, raw.length - 1]) {
      const changed = Buffer.from(raw);
      changed[index]! ^= 1;
      assert.equal(unseal(changed.toString('base64url'), SECRET), null, `byte ${index}`);
    }
    for (const garbage of [undefined, '', 'abc', 'x'.repeat(100)]) assert.equal(unseal(garbage, SECRET), null);
  });

  it('compare states without leaking where they differ', () => {
    assert.equal(safeEqual('abc', 'abc'), true);
    assert.equal(safeEqual('abc', 'abd'), false);
    assert.equal(safeEqual('abc', 'abcd'), false);
  });
});

describe('the log out form', () => {
  it('sends its origin, which the log out route checks', async () => {
    const [page] = await config.headers!();
    const policy = page!.headers.find(({ key }) => key === 'Referrer-Policy')?.value;
    assert.equal(policy, 'same-origin');
  });
});

describe('after login, only back to this site', () => {
  it('keeps paths on this site', () => {
    assert.equal(safeReturnTo('/g/100000000000000001/900000000000000001'), '/g/100000000000000001/900000000000000001');
    assert.equal(safeReturnTo('/g/1?x=1#m-2'), '/g/1?x=1#m-2');
  });

  it('sends anything else home', () => {
    for (const value of [
      null,
      undefined,
      '',
      'https://evil.example',
      '//evil.example',
      '/\\evil.example',
      '\\\\evil.example',
      '/\t/evil.example',
      '/\n/evil.example',
      '/.//evil.example',
      'javascript:alert(1)',
    ]) {
      assert.equal(safeReturnTo(value), '/', JSON.stringify(value));
    }
  });
});

describe('stored files', () => {
  it('accepts the names the bot writes', () => {
    assert.deepEqual(storedFile(['uploads', '900000000000000005-900000000000000004.png']), {
      folder: 'uploads',
      name: '900000000000000005-900000000000000004.png',
      messageId: '900000000000000005',
    });
    assert.deepEqual(storedFile(['avatars', '300000000000000001.webp']), {
      folder: 'avatars',
      name: '300000000000000001.webp',
      messageId: null,
    });
  });

  it('refuses other folders, nested paths, dot names and uploads without a message', () => {
    for (const segments of [
      [],
      ['uploads'],
      ['other', 'a.png'],
      ['uploads', '..', 'x'],
      ['uploads', '../.env'],
      ['uploads', '.env'],
      ['avatars', '..'],
      ['uploads', '900000000000000005-1.png', 'x'],
      ['uploads', 'x.png'],
      ['uploads', '123-x.png'],
      ['uploads', 'a b.png'],
      ['uploads', 'a.png.exe.toolongextension'],
    ])
      assert.equal(storedFile(segments), null, segments.join('/'));
  });

  it('stays inside the store', () => {
    const root = path.resolve('store');
    assert.equal(
      storedPath('store', { folder: 'avatars', name: 'a.png', messageId: null }),
      path.join(root, 'avatars', 'a.png'),
    );
    assert.equal(storedPath('store', { folder: 'avatars', name: '../../etc/passwd', messageId: null }), null);
  });
});

describe('byte ranges', () => {
  it('reads what players ask for', () => {
    assert.deepEqual(byteRange('bytes=0-', 1000), { start: 0, end: 999 });
    assert.deepEqual(byteRange('bytes=0-1', 1000), { start: 0, end: 1 });
    assert.deepEqual(byteRange('bytes=500-2000', 1000), { start: 500, end: 999 });
    assert.deepEqual(byteRange('bytes=-100', 1000), { start: 900, end: 999 });
    assert.deepEqual(byteRange('bytes=-5000', 1000), { start: 0, end: 999 });
  });

  it('sends the whole file for no range or several, 416 for impossible ones', () => {
    assert.equal(byteRange(null, 1000), null);
    assert.equal(byteRange('bytes=0-1,5-6', 1000), null);
    assert.equal(byteRange('items=0-1', 1000), null);
    for (const header of ['bytes=-', 'bytes=1000-', 'bytes=5-1', 'bytes=-0'])
      assert.equal(byteRange(header, 1000), 'invalid', header);
    assert.equal(byteRange('bytes=0-', 0), 'invalid');
  });
});
