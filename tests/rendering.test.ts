import { attachmentFor, fitSize, isExpired, isImage, isText, mosaicSpans, resolveMedia, shownElsewhere, waveformBars } from '../src/components/message/media';
import { fieldColumns, groupEmbeds } from '../src/components/message/embeds';
import { emojiOnlyCount, splitEmoji, twemojiUrl } from '../src/lib/emoji';
import { messageDTO, optionLabels } from '../src/lib/tickets';
import type { AttachmentDTO } from '../src/lib/types';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';


const file = (id: string, name: string, saved = true): AttachmentDTO => ({
  id,
  name,
  contentType: null,
  size: 10,
  width: null,
  height: null,
  url: saved ? `/files/uploads/1-${id}.png` : `https://cdn.discordapp.com/attachments/1/${id}/${name}`,
  saved,
  description: null,
  duration: null,
  waveform: null,
});

describe('emojis', () => {
  it('finds whole emoji sequences in text', () => {
    assert.deepEqual(splitEmoji('hi 👋🏽 family 👨‍👩‍👧 flag 🇮🇳!'), [
      { emoji: false, value: 'hi ' },
      { emoji: true, value: '👋🏽' },
      { emoji: false, value: ' family ' },
      { emoji: true, value: '👨‍👩‍👧' },
      { emoji: false, value: ' flag ' },
      { emoji: true, value: '🇮🇳' },
      { emoji: false, value: '!' },
    ]);
    assert.deepEqual(splitEmoji('plain text, 123 # ©'), [{ emoji: false, value: 'plain text, 123 # ©' }]);
  });

  it('names Twemoji files like Twemoji does', () => {
    assert.match(twemojiUrl('😭'), /\/1f62d\.svg$/);
    assert.match(twemojiUrl('❤️'), /\/2764\.svg$/);
    assert.match(twemojiUrl('👩‍💻'), /\/1f469-200d-1f4bb\.svg$/);
    assert.match(twemojiUrl('🇮🇳'), /\/1f1ee-1f1f3\.svg$/);
  });

  it('makes a message of only emojis (up to 30) jumbo', () => {
    assert.equal(emojiOnlyCount('🔥🎉'), 2);
    assert.equal(emojiOnlyCount(' <:pog:123456789012345678> 😭 '), 2);
    assert.equal(emojiOnlyCount('🔥 nice'), null);
    assert.equal(emojiOnlyCount(''), null);
  });
});

describe('media', () => {
  it('lays out 1–10 pictures like Discord', () => {
    assert.deepEqual(mosaicSpans(1), [6]);
    assert.deepEqual(mosaicSpans(2), [3, 3]);
    assert.deepEqual(mosaicSpans(3), [4, 2, 2]);
    assert.deepEqual(mosaicSpans(5), [3, 3, 2, 2, 2]);
    assert.deepEqual(mosaicSpans(10), [6, 2, 2, 2, 2, 2, 2, 2, 2, 2]);
    for (let count = 1; count <= 10; count++) assert.equal(mosaicSpans(count).length, count);
  });

  it('fits a picture in 550×350 keeping its shape', () => {
    assert.deepEqual(fitSize(1024, 512), { width: 550, height: 275 });
    assert.deepEqual(fitSize(400, 1000), { width: 140, height: 350 });
    assert.deepEqual(fitSize(100, 50), { width: 100, height: 50 });
    assert.equal(fitSize(null, 50), null);
  });

  it("knows when an unsaved file's Discord link has expired", () => {
    const at = (ex: string) => ({
      saved: false,
      url: `https://cdn.discordapp.com/attachments/1/2/a.png?ex=${ex}&is=0&hm=0`,
    });
    assert.equal(isExpired(at('60000000'), Date.UTC(2026, 0, 1)), true);
    assert.equal(isExpired(at('7fffffff'), Date.UTC(2026, 0, 1)), false);
    assert.equal(isExpired({ saved: true, url: '/files/uploads/1-2.png' }), false);
    assert.equal(isExpired({ saved: false, url: 'https://example.com/a.png' }), false);
  });

  it('shows only the pictures a browser can draw', () => {
    assert.equal(isImage({ name: 'photo.png', contentType: 'image/png' }), true);
    assert.equal(isImage({ name: 'photo.heic', contentType: 'image/heic' }), false);
    assert.equal(isImage({ name: 'photo.jpg', contentType: null }), true);
  });

  it('previews text and code files', () => {
    assert.equal(isText({ name: 'error.log', contentType: null }), true);
    assert.equal(isText({ name: 'data', contentType: 'application/json; charset=utf-8' }), true);
    assert.equal(isText({ name: 'photo.png', contentType: 'image/png' }), false);
  });

  it("draws a waveform from Discord's samples", () => {
    const bars = waveformBars(Buffer.from([0, 255, 128, 64]).toString('base64'), 4);
    assert.deepEqual(bars, [12, 100, 50, 25]);
    assert.equal(waveformBars(null, 10).length, 10);
    assert.equal(waveformBars('not base64!!', 5).length, 5);
  });

  it('keeps the file card when only a button links to the file', () => {
    const own = file('300000000000000001', 'rules.pdf', false);
    const components = [{ type: 1, components: [{ type: 2, style: 5, url: own.url }] }];
    assert.equal(shownElsewhere({ attachments: [own], embeds: [], components }).size, 0);
    assert.equal(shownElsewhere({ attachments: [own], embeds: [{ image: { url: own.url } }], components: [] }).size, 1);
  });

  it("shows a message's own files from its embeds and components, with the saved copy", () => {
    const files = [file('111111111111111111', 'card.png'), file('222222222222222222', 'other.png')];
    const cdn = 'https://cdn.discordapp.com/attachments/9/111111111111111111/card.png?ex=1&is=2&hm=3';
    assert.equal(
      resolveMedia(cdn, 'https://media.discordapp.net/attachments/9/111111111111111111/card.png', files),
      files[0]!.url,
    );
    assert.equal(resolveMedia('attachment://other.png', null, files), files[1]!.url);
    assert.equal(attachmentFor(files, 'https://example.com/x.png', '222222222222222222'), files[1]);
    assert.equal(resolveMedia('https://example.com/x.png', null, files), 'https://example.com/x.png');
    assert.equal(resolveMedia('javascript:alert(1)', null, files), null);
    assert.equal(resolveMedia('attachment://missing.png', null, files), null);
    const message = { attachments: files, embeds: [{ image: { url: cdn } }], components: [] };
    assert.deepEqual([...shownElsewhere(message)], ['111111111111111111']);
  });
});

describe('embeds', () => {
  it('merges pictures of embeds that share a link (up to 4)', () => {
    const groups = groupEmbeds([
      { url: 'https://a', title: 'Bracket', image: { url: 'https://1' } },
      { url: 'https://a', image: { url: 'https://2' } },
      { url: 'https://b', image: { url: 'https://3' } },
      null,
    ]);
    assert.equal(groups.length, 2);
    assert.deepEqual(
      groups[0]!.images.map((image) => image.url),
      ['https://1', 'https://2'],
    );
  });

  it('puts up to 3 inline fields in a row, like Discord', () => {
    const inline = { inline: true };
    assert.deepEqual(fieldColumns([inline, inline, inline, inline, inline, {}]), [
      '1 / 5',
      '5 / 9',
      '9 / 13',
      '1 / 7',
      '7 / 13',
      '1 / 13',
    ]);
    assert.deepEqual(fieldColumns([inline, {}, inline]), ['1 / 13', '1 / 13', '1 / 13']);
  });
});

describe('archived messages', () => {
  const row = (fields: Record<string, unknown>) =>
    ({
      id: '1',
      ticketId: 't',
      authorId: 'a',
      edited: false,
      deleted: false,
      pinned: false,
      forward: false,
      flags: 0,
      reference: null,
      createdAt: new Date(0),
      updatedAt: new Date(0),
      content: ['hi'],
      attachments: [],
      reactions: [],
      embeds: [],
      components: [],
      type: 0,
      stickers: [],
      poll: null,
      interaction: null,
      ...fields,
    }) as never;

  it('leave out malformed parts of embeds and components, so the page can always show them', () => {
    const message = messageDTO(
      row({
        embeds: [null, 'x', { title: {}, description: 5, url: 'https://a', fields: [null, { name: 'n', value: {} }] }],
        components: [
          { type: 1, components: [null, { type: 2, label: {}, emoji: { name: 3 } }] },
          { type: 12, items: 'x', media: [], content: null },
        ],
      }),
      true,
    );
    assert.deepEqual(message.embeds, [{ url: 'https://a', fields: [{ name: 'n' }] }]);
    assert.deepEqual(message.components, [{ type: 1, components: [{ type: 2, emoji: {} }] }, { type: 12 }]);
  });

  it('carry stickers, polls, commands, reactions with who reacted, and file details', () => {
    const message = messageDTO(
      row({
        type: 20,
        stickers: [{ id: 's', name: 'wave', format: 1 }, { nope: true }],
        poll: {
          question: 'Q',
          answers: [{ id: 1, text: 'A', emoji: { id: null, name: '🌇' }, votes: 3 }, { bad: 1 }],
          multiselect: true,
          expiresAt: null,
          finalized: true,
        },
        interaction: { userId: 'u', type: 2, name: 'rank' },
        reactions: [
          { emoji: 'e', name: 'pog', animated: true, users: ['u', 7] },
          { emoji: '😭', users: [] },
        ],
        attachments: [
          {
            id: 'f',
            name: 'voice-message.ogg',
            url: 'uploads/1-f.ogg',
            duration: 4.5,
            waveform: 'AA==',
            description: 'hello',
          },
          { id: 'g', name: 'x', url: 'https://cdn.discordapp.com/x' },
        ],
      }),
      true,
    );
    assert.deepEqual(message.stickers, [{ id: 's', name: 'wave', format: 1 }]);
    assert.deepEqual(message.poll, {
      question: 'Q',
      answers: [{ id: 1, text: 'A', emoji: { id: null, name: '🌇', animated: false }, votes: 3 }],
      multiselect: true,
      expiresAt: null,
      finalized: true,
    });
    assert.deepEqual(message.interaction, { userId: 'u', type: 2, name: 'rank' });
    assert.deepEqual(message.reactions, [{ emoji: 'e', name: 'pog', animated: true, users: ['u'] }]);
    assert.deepEqual(
      message.attachments.map((a) => [a.id, a.saved, a.duration, a.description]),
      [
        ['f', true, 4.5, 'hello'],
        ['g', false, null, null],
      ],
    );
    assert.equal(message.type, 20);
  });
});

describe('form answers', () => {
  it('shows the label of picked options, and the saved value when the option is gone', () => {
    const base = { id: 1, question: 'What is this about?' };
    const questions = [{ id: 1, options: [{ label: 'An event', value: 'event' }, null] }];
    for (const questionStyle of ['StringSelect', 'RadioGroup', 'CheckboxGroup']) {
      const [answer] = optionLabels([{ ...base, questionStyle, selectedOptions: ['event', 'old'] }], questions);
      assert.deepEqual(answer?.labels, ['An event', 'old'], questionStyle);
    }
    const text = { ...base, questionStyle: 'TextInput', answer: 'hi' };
    assert.deepEqual(optionLabels([text], questions), [text]);
  });
});
