import type { MessageDTO } from './types';

const MENTION = /<@[!&]?(\d{17,20})>/g;

/** Everyone a message names, members and roles alike, also inside its embeds and components */
export function mentionedIds({ content, embeds, components }: Pick<MessageDTO, 'content' | 'embeds' | 'components'>): string[] {
  return [...JSON.stringify([content, embeds, components]).matchAll(MENTION)].map(([, id]) => id!);
}
