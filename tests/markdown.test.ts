import { oneLine, parseInline, parseMarkdown } from '../src/lib/markdown';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';


describe('markdown', () => {
  it('formats text, nested', () => {
    assert.deepEqual(parseInline('**bold *both***'), [
      {
        type: 'strong',
        children: [
          { type: 'text', value: 'bold ' },
          { type: 'em', children: [{ type: 'text', value: 'both' }] },
        ],
      },
    ]);
    assert.deepEqual(
      parseInline('__u__ ~~s~~ ||spoiler||').map((n) => n.type),
      ['underline', 'text', 'strike', 'text', 'spoiler'],
    );
  });

  it('keeps snake_case names and escaped characters as they are', () => {
    assert.deepEqual(parseInline('a_b_c and \\*not italic\\*'), [{ type: 'text', value: 'a_b_c and *not italic*' }]);
    assert.deepEqual(parseInline('_italic_')[0], { type: 'em', children: [{ type: 'text', value: 'italic' }] });
  });

  it('reads mentions, emojis, timestamps, commands and @everyone', () => {
    const nodes = parseInline(
      '<@123456789012345678> <@&123456789012345678> <#123456789012345678> <a:wave:123456789012345678> ' +
        '<t:1700000000:R> </ticket close:123456789012345678> @here',
    );
    assert.deepEqual(
      nodes.filter((n) => n.type !== 'text').map((n) => n.type),
      ['user', 'role', 'channel', 'emoji', 'timestamp', 'command', 'everyone'],
    );
    assert.deepEqual(nodes[6], { type: 'emoji', animated: true, name: 'wave', id: '123456789012345678' });
  });

  it('links only http(s) URLs, without trailing punctuation', () => {
    assert.deepEqual(parseInline('see https://example.com/a?b=1.'), [
      { type: 'text', value: 'see ' },
      { type: 'url', url: 'https://example.com/a?b=1' },
      { type: 'text', value: '.' },
    ]);
    assert.deepEqual(parseInline('[site](https://example.com)')[0], {
      type: 'link',
      url: 'https://example.com',
      children: [{ type: 'text', value: 'site' }],
    });
    assert.equal(
      parseInline('[x](javascript:alert(1))').some((n) => n.type === 'link'),
      false,
    );
  });

  it('keeps code as typed', () => {
    assert.deepEqual(parseInline('`**not bold**`'), [{ type: 'code', value: '**not bold**' }]);
    assert.deepEqual(
      parseMarkdown('before\n```js\nconst a = 1;\n```\nafter').map((b) => b.type),
      ['paragraph', 'codeBlock', 'paragraph'],
    );
    assert.deepEqual(parseMarkdown('```js\nx\n```')[0], { type: 'codeBlock', lang: 'js', value: 'x' });
  });

  it("reads inline code exactly like Discord's pattern", () => {
    const discord = /^(`+)([\s\S]*?[^`])\1(?!`)/;
    let seed = 7;
    const random = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
    for (let n = 0; n < 3000; n++) {
      let text = '`';
      for (let k = Math.floor(random() * 12); k > 0; k--) text += '`a '[Math.floor(random() * 3)];
      const match = discord.exec(text);
      const first = parseInline(text)[0];
      if (match)
        assert.deepEqual(first, { type: 'code', value: match[2]!.replace(/^ (.*) $/, '$1') }, JSON.stringify(text));
      else assert.notEqual(first?.type, 'code', JSON.stringify(text));
    }
  });

  it('reads long runs of backticks quickly', () => {
    const started = performance.now();
    parseInline('`'.repeat(5000));
    parseInline(`${'`'.repeat(3000)}a${'`'.repeat(2999)}`);
    parseInline(Array.from({ length: 90 }, (_, i) => '`'.repeat(i + 1)).join('a'));
    assert.ok(performance.now() - started < 200, `${Math.round(performance.now() - started)} ms`);
  });

  it('reads headings, subtext, lists and quotes', () => {
    const blocks = parseMarkdown('# Title\n-# small\n- one\n- two\n1. first\n> quoted\n> more\nplain');
    assert.deepEqual(
      blocks.map((b) => b.type),
      ['heading', 'subtext', 'list', 'list', 'quote', 'paragraph'],
    );
    const rest = parseMarkdown('hi\n>>> all\nof this');
    assert.equal(rest[1]?.type, 'quote');
  });

  it('survives deep nesting and long input', () => {
    assert.ok(parseInline('**'.repeat(500) + 'x').length > 0);
    assert.ok(parseMarkdown('*a '.repeat(2000)).length > 0);
  });

  it('nests lists by their indent, and starts a new list when the kind changes', () => {
    const [list, ...rest] = parseMarkdown('1. one\n  - a\n  - b\n2. two');
    assert.equal(rest.length, 0);
    assert.ok(list?.type === 'list' && list.ordered);
    assert.deepEqual(
      list.items.map((item) => item.lists.map((inner) => inner.type === 'list' && inner.items.length)),
      [[2], []],
    );
    assert.equal(parseMarkdown('  - a\n- b').length, 2);
    assert.ok(parseMarkdown(Array.from({ length: 80 }, (_, i) => `${' '.repeat(i)}- x`).join('\n')).length);
  });

  it('reads bold inside italic', () => {
    for (const text of ['*a **b** c*', '_a __b__ c_', '*a **b***']) {
      const [em, ...rest] = parseInline(text);
      assert.equal(rest.length, 0, text);
      assert.ok(em?.type === 'em' && em.children.length > 1, text);
    }
    assert.deepEqual(parseInline('2 * 3 * 4'), [{ type: 'text', value: '2 * 3 * 4' }]);
  });

  it('keeps brackets that belong to a link', () => {
    const wiki = 'https://example.com/Foo_(bar)';
    assert.deepEqual(parseInline(wiki), [{ type: 'url', url: wiki }]);
    assert.deepEqual(parseInline(`(see ${wiki}).`), [
      { type: 'text', value: '(see ' },
      { type: 'url', url: wiki },
      { type: 'text', value: ').' },
    ]);
    for (const text of [`[x](${wiki})`, `[x](<${wiki}>)`, `[x](${wiki} "title")`]) {
      const [link, ...rest] = parseInline(text);
      assert.equal(rest.length, 0, text);
      assert.ok(link?.type === 'link' && link.url === wiki, text);
    }
  });

  it('reads long unfinished text quickly', () => {
    const started = performance.now();
    for (const part of ['*a ', '*a**', '_a__', '[x](https://a(', 'https://a.com/) ', '* '])
      parseInline(part.repeat(1000));
    assert.ok(performance.now() - started < 1000, `${Math.round(performance.now() - started)} ms`);
  });

  it('puts a message on one line for previews', () => {
    assert.equal(oneLine('> **Hello** `there`\n```js\ncode\n```'), '**Hello** `there` [code]');
    assert.deepEqual(parseMarkdown('```\nno language\n```')[0], {
      type: 'codeBlock',
      lang: null,
      value: 'no language',
    });
  });
});
