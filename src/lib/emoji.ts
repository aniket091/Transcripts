const TWEMOJI = 'https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/svg/';
export const JUMBO_LIMIT = 30;

let pattern: RegExp | null | undefined;
function emojiPattern(): RegExp | null {
  if (pattern === undefined) {
    try {
      pattern = new RegExp('\\p{RGI_Emoji}', 'gv');
    } catch {
      pattern = null;
    }
  }
  return pattern;
}

type EmojiPart = { emoji: boolean; value: string };

export function splitEmoji(text: string): EmojiPart[] {
  const regex = emojiPattern();
  if (!regex || !/[©®‼-㊙\ud83c-\udbff]/.test(text)) return [{ emoji: false, value: text }];
  const parts: EmojiPart[] = [];
  let last = 0;
  for (const match of text.matchAll(regex)) {
    if (match.index > last) parts.push({ emoji: false, value: text.slice(last, match.index) });
    parts.push({ emoji: true, value: match[0] });
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push({ emoji: false, value: text.slice(last) });
  return parts;
}

export function twemojiUrl(emoji: string): string {
  const raw = emoji.includes('‍') ? emoji : emoji.replace(/️/g, '');
  return `${TWEMOJI}${[...raw].map((char) => char.codePointAt(0)!.toString(16)).join('-')}.svg`;
}

export function customEmojiUrl(id: string, animated: boolean, size = 96): string {
  return `https://cdn.discordapp.com/emojis/${id}.${animated ? 'gif' : 'webp'}?size=${size}&quality=lossless`;
}

export function emojiOnlyCount(text: string): number | null {
  let count = 0;
  const rest = text.replace(/<a?:\w{2,32}:\d{17,20}>/g, () => {
    count++;
    return '';
  });
  for (const part of splitEmoji(rest)) {
    if (part.emoji) count++;
    else if (part.value.trim()) return null;
  }
  return count || null;
}
