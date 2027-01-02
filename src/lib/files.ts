import path from 'node:path';


type StoredFolder = 'avatars' | 'uploads';

interface StoredFile {
  folder: StoredFolder;
  name: string;
  messageId: string | null;
}

const NAME = /^[\w-]+(\.\w{1,10})?$/;

const MEDIA_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
};

export function fileUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  if (/^https?:\/\//.test(value)) return value;
  return `/files/${value.split(/[\\/]/).map(encodeURIComponent).join('/')}`;
}

export function mediaType(name: string): string | null {
  return MEDIA_TYPES[path.extname(name).toLowerCase()] ?? null;
}

export function storedFile(segments: readonly string[]): StoredFile | null {
  const [folder, name, ...rest] = segments;
  if (rest.length || (folder !== 'avatars' && folder !== 'uploads') || !name || !NAME.test(name)) return null;
  if (folder === 'avatars') return { folder, name, messageId: null };
  const messageId = /^(\d{17,20})-/.exec(name)?.[1];
  return messageId ? { folder, name, messageId } : null;
}

export function isOnMessage(attachments: readonly unknown[], name: string): boolean {
  return attachments.some((attachment) => {
    const url = (attachment as { url?: unknown } | null)?.url;
    return typeof url === 'string' && url.split(/[\\/]/).at(-1) === name;
  });
}

export function memberMayGet(
  message: { deleted: boolean; isNote: boolean; attachments: readonly unknown[] },
  name: string,
): boolean {
  return !message.deleted && !message.isNote && isOnMessage(message.attachments, name);
}

export function storedPath(root: string, file: StoredFile): string | null {
  const base = path.resolve(root);
  const full = path.resolve(base, file.folder, file.name);
  return full.startsWith(base + path.sep) ? full : null;
}

export function byteRange(header: string | null, size: number): { start: number; end: number } | 'invalid' | null {
  const match = header ? /^bytes=(\d*)-(\d*)$/.exec(header.trim()) : null;
  if (!match) return null;
  const [, from = '', to = ''] = match;
  if (!from && !to) return 'invalid';
  const start = from ? Number(from) : Math.max(0, size - Number(to));
  const end = from && to ? Math.min(Number(to), size - 1) : size - 1;
  if (!from && Number(to) === 0) return 'invalid';
  return start <= end && start < size ? { start, end } : 'invalid';
}
