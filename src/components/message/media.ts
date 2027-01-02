import type { AttachmentDTO, MessageDTO } from '@/lib/types';


const CDN_ATTACHMENT =
  /^https:\/\/(?:cdn\.discordapp\.com|media\.discordapp\.net)\/(?:ephemeral-)?attachments\/\d+\/(\d+)\//;

export function attachmentFor(
  attachments: readonly AttachmentDTO[],
  url: unknown,
  attachmentId?: unknown,
): AttachmentDTO | null {
  const byId = (id: unknown) =>
    typeof id === 'string' ? (attachments.find((attachment) => attachment.id === id) ?? null) : null;
  if (typeof url === 'string' && url.startsWith('attachment://'))
    return (
      attachments.find((attachment) => attachment.name === url.slice('attachment://'.length)) ?? byId(attachmentId)
    );
  return byId(attachmentId) ?? (typeof url === 'string' ? byId(CDN_ATTACHMENT.exec(url)?.[1]) : null);
}

export function resolveMedia(
  url: unknown,
  proxy: unknown,
  attachments: readonly AttachmentDTO[],
  attachmentId?: unknown,
): string | null {
  const own = attachmentFor(attachments, url, attachmentId) ?? attachmentFor(attachments, proxy);
  if (own) return own.url;
  if (typeof url !== 'string' || url.startsWith('attachment://')) return null;
  const best = typeof proxy === 'string' && proxy.startsWith('https://') ? proxy : url;
  return best.startsWith('https://') ? best : null;
}

const MEDIA_FIELDS = new Set(['image', 'thumbnail', 'video', 'media', 'file', 'icon_url']);

function mediaIn(value: unknown): unknown[] {
  if (!value || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([key, field]) => (MEDIA_FIELDS.has(key) ? [field] : mediaIn(field)));
}

export function shownElsewhere(message: Pick<MessageDTO, 'attachments' | 'embeds' | 'components'>): Set<string> {
  if (!message.embeds.length && !message.components.length) return new Set();
  const json = JSON.stringify(mediaIn([message.embeds, message.components]));
  return new Set(
    message.attachments
      .filter(
        (a) =>
          json.includes(JSON.stringify(`attachment://${a.name}`)) ||
          json.includes(`/${a.id}/`) ||
          json.includes(`"attachment_id":"${a.id}"`),
      )
      .map((a) => a.id),
  );
}

type Typed = Pick<AttachmentDTO, 'contentType' | 'name'>;

export function isImage(attachment: Typed): boolean {
  return attachment.contentType
    ? /^image\/(png|jpe?g|gif|webp|avif)\b/.test(attachment.contentType)
    : /\.(png|jpe?g|gif|webp|avif)$/i.test(attachment.name);
}

export function isVideo(attachment: Typed): boolean {
  return attachment.contentType
    ? /^video\/(mp4|webm|quicktime)\b/.test(attachment.contentType)
    : /\.(mp4|webm|mov)$/i.test(attachment.name);
}

export function isAudio(attachment: Typed): boolean {
  return attachment.contentType?.startsWith('audio/') ?? /\.(mp3|ogg|wav|m4a|flac|opus)$/i.test(attachment.name);
}

export const isSpoiler = (attachment: Pick<AttachmentDTO, 'name'>) => attachment.name.startsWith('SPOILER_');

const TEXT_EXTENSIONS = new RegExp(
  '\\.(txt|log|md|csv|json|ya?ml|toml|ini|env\\.example|xml|html?|css|scss|js|mjs|cjs|jsx|ts|tsx|py|rb|go|rs|java|' +
    'kt|c|h|cpp|hpp|cs|php|sh|bash|zsh|ps1|bat|sql|lua|swift|dart|vue|svelte)$',
  'i',
);

export function isText(attachment: Typed): boolean {
  if (TEXT_EXTENSIONS.test(attachment.name)) return true;
  const type = attachment.contentType?.split(';')[0] ?? '';
  return (
    type.startsWith('text/') ||
    ['application/json', 'application/xml', 'application/javascript', 'application/x-sh'].includes(type)
  );
}

export function isExpired(attachment: Pick<AttachmentDTO, 'saved' | 'url'>, now = Date.now()): boolean {
  if (attachment.saved) return false;
  try {
    const expiry = new URL(attachment.url).searchParams.get('ex');
    return !!expiry && /^[0-9a-f]{1,12}$/i.test(expiry) && parseInt(expiry, 16) * 1000 < now;
  } catch {
    return false;
  }
}

export function onlineOnly(url: string, offline: boolean | undefined): boolean {
  return !!offline && !url.startsWith('data:') && url.includes('/files/');
}

export interface MediaItem {
  key: string;
  url: string;
  video: boolean;
  width: number | null;
  height: number | null;
  alt: string | null;
  spoiler: boolean;
}

export function mosaicSpans(count: number): number[] {
  if (count === 3) return [4, 2, 2];
  const rows: Record<number, number[]> = {
    1: [1],
    2: [2],
    4: [2, 2],
    5: [2, 3],
    6: [3, 3],
    7: [1, 3, 3],
    8: [2, 3, 3],
    9: [3, 3, 3],
    10: [1, 3, 3, 3],
  };
  return (rows[Math.min(Math.max(count, 1), 10)] ?? [3]).flatMap((perRow) => Array<number>(perRow).fill(6 / perRow));
}

export function fitSize(
  width: number | null,
  height: number | null,
  maxWidth = 550,
  maxHeight = 350,
): { width: number; height: number } | null {
  if (!width || !height) return null;
  const scale = Math.min(1, maxWidth / width, maxHeight / height);
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

export function waveformBars(waveform: string | null, count = 40): number[] {
  let samples: number[] = [];
  try {
    samples = waveform ? [...atob(waveform)].map((char) => char.charCodeAt(0)) : [];
  } catch {
    samples = [];
  }
  if (!samples.length) return Array<number>(count).fill(30);
  return Array.from({ length: count }, (_, i) => {
    const from = Math.floor((i * samples.length) / count);
    const to = Math.max(from + 1, Math.floor(((i + 1) * samples.length) / count));
    const slice = samples.slice(from, to);
    const average = slice.reduce((sum, value) => sum + value, 0) / slice.length;
    return Math.max(12, Math.round((average / 255) * 100));
  });
}

export function formatDuration(seconds: number | null): string {
  const total = Math.max(0, Math.round(seconds ?? 0));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

export function formatSize(bytes: number | null): string {
  if (bytes === null) return '';
  const units = ['bytes', 'KB', 'MB', 'GB'];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${unit ? value.toFixed(2) : value} ${units[unit]}`;
}

export function colorOf(value: unknown): string | undefined {
  return typeof value === 'number' && value > 0 ? `#${value.toString(16).padStart(6, '0')}` : undefined;
}
