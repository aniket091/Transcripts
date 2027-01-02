'use client';

import { useTicket } from '@/components/ticket/TicketContext';
import { useBroken } from '@/components/ui/useBroken';
import type { CSSProperties } from 'react';
import { File } from 'lucide-react';


export function Picture({
  src,
  alt = '',
  title,
  className,
  style,
  viewer = true,
}: {
  src: string;
  alt?: string;
  title?: string;
  className?: string;
  style?: CSSProperties;
  viewer?: boolean;
}) {
  const { openImage } = useTicket();
  const { broken, image } = useBroken(src);
  if (broken) {
    return (
      <span
        className="file-missing"
        style={style ? { width: style.width, aspectRatio: style.aspectRatio } : undefined}
        title="This file couldn't be loaded: it's no longer saved, or Discord's link to it expired."
      >
        <File size={20} />
        File missing
      </span>
    );
  }
  const open = () => openImage(src);
  return (
    <img
      {...image}
      className={className}
      alt={alt}
      title={title}
      loading="lazy"
      referrerPolicy="no-referrer"
      style={style}
      {...(viewer
        ? {
            'data-lightbox': src,
            role: 'button',
            tabIndex: 0,
            'aria-label': alt ? `${alt}: open the picture` : 'Open the picture',
            onClick: open,
            onKeyDown: (event: React.KeyboardEvent) => {
              if (event.key !== 'Enter' && event.key !== ' ') return;
              event.preventDefault();
              open();
            },
          }
        : {})}
    />
  );
}
