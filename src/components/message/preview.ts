import type { MessageDTO } from '@/lib/types';


function componentText(components: unknown[]): string | null {
  for (const value of components) {
    const component = value as { type?: number; content?: unknown; components?: unknown[] } | null;
    if (!component || typeof component !== 'object') continue;
    if (component.type === 10 && typeof component.content === 'string' && component.content.trim())
      return component.content;
    const inner = Array.isArray(component.components) ? componentText(component.components) : null;
    if (inner) return inner;
  }
  return null;
}

export function previewText(message: MessageDTO): string {
  if (message.content) return message.content;
  const embed = message.embeds[0] as { title?: string; description?: string } | undefined;
  if (embed?.title || embed?.description)
    return [embed.title && `**${embed.title}**`, embed.description].filter(Boolean).join('\n');
  const text = componentText(message.components);
  if (text) return text;
  if (message.poll) return `**Poll:** ${message.poll.question}`;
  if (message.stickers.length) return `*Sticker: ${message.stickers[0]!.name}*`;
  return '';
}
