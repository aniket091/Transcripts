import type { MessageDTO } from './types';


const MENTION = /<@[!&]?(\d{17,20})>/g;

export function mentionedIds({ content, embeds, components }: Pick<MessageDTO, 'content' | 'embeds' | 'components'>): string[] {
  return [...JSON.stringify([content, embeds, components]).matchAll(MENTION)].map(([, id]) => id!);
}
