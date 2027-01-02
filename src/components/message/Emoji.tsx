'use client';

import { customEmojiUrl, splitEmoji, twemojiUrl } from '@/lib/emoji';
import { useBroken } from '@/components/ui/useBroken';


export function Twemoji({ emoji, className = 'emoji' }: { emoji: string; className?: string }) {
  const { broken, image } = useBroken(twemojiUrl(emoji));
  if (broken) return <>{emoji}</>;
  return <img {...image} className={className} alt={emoji} title={emoji} draggable={false} loading="lazy" />;
}

export function CustomEmoji({
  id,
  name,
  animated,
  className = 'emoji',
  size = 96,
}: {
  id: string;
  name: string | null;
  animated: boolean;
  className?: string;
  size?: number;
}) {
  const { broken, image } = useBroken(customEmojiUrl(id, animated, size));
  const label = name ? `:${name}:` : ':emoji:';
  if (broken)
    return (
      <span className="emoji-name" title={label}>
        {label}
      </span>
    );
  return <img {...image} className={className} alt={label} title={label} draggable={false} loading="lazy" />;
}

export function EmojiText({ text }: { text: string }) {
  return <>{splitEmoji(text).map((part, i) => (part.emoji ? <Twemoji key={i} emoji={part.value} /> : part.value))}</>;
}

export function AnyEmoji({
  emoji,
  className,
}: {
  emoji: { id?: string | null; name?: string | null; animated?: boolean | null } | null | undefined;
  className?: string;
}) {
  if (!emoji) return null;
  if (emoji.id)
    return <CustomEmoji id={emoji.id} name={emoji.name ?? null} animated={!!emoji.animated} className={className} />;
  return emoji.name ? <Twemoji emoji={emoji.name} className={className} /> : null;
}
