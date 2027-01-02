'use client';

import { fitSize, mosaicSpans, onlineOnly, type MediaItem } from './media';
import { useTicket } from '@/components/ticket/TicketContext';
import { SpoilerMedia } from './SpoilerMedia';
import { ExternalLink } from 'lucide-react';
import { Picture } from './Picture';


export function MediaMosaic({ items }: { items: MediaItem[] }) {
  const { offline } = useTicket();
  if (!items.length) return null;
  const online = items.filter((item) => (item.video ? offline : onlineOnly(item.url, offline)));
  if (online.length) {
    const inline = items.filter((item) => !online.includes(item));
    return (
      <>
        {!!inline.length && <MediaMosaic items={inline} />}
        {online.map((item) => (
          <OnlineMedia key={item.key} url={item.url} video={item.video} />
        ))}
      </>
    );
  }

  const tile = (item: MediaItem, single: boolean) => {
    const size = single ? fitSize(item.width, item.height) : null;
    const style = size ? { width: size.width, aspectRatio: `${size.width} / ${size.height}` } : undefined;
    const media = item.video ? (
      <video src={item.url} controls preload="metadata" style={style} />
    ) : (
      <Picture src={item.url} alt={item.alt ?? ''} title={item.alt ?? undefined} style={style} />
    );
    return (
      <div className="media-tile">
        <SpoilerMedia spoiler={item.spoiler}>{media}</SpoilerMedia>
        {item.alt && (
          <span className="alt-badge" title={item.alt}>
            ALT
          </span>
        )}
      </div>
    );
  };

  if (items.length === 1) return <div className="media-single">{tile(items[0]!, true)}</div>;
  const groups = Array.from({ length: Math.ceil(items.length / 10) }, (_, i) => items.slice(i * 10, i * 10 + 10));
  return (
    <>
      {groups.map((group, g) => {
        const spans = mosaicSpans(group.length);
        return (
          <div key={g} className={`mosaic mosaic-${group.length}`}>
            {group.map((item, i) => (
              <div
                key={item.key}
                className="mosaic-item"
                style={{ gridColumn: `span ${spans[i] ?? 2}` }}
                data-span={spans[i]}
              >
                {tile(item, false)}
              </div>
            ))}
          </div>
        );
      })}
    </>
  );
}

export function OnlineMedia({ url, video }: { url: string; video: boolean }) {
  return (
    <a className="media-online" href={url} target="_blank" rel="noopener noreferrer">
      <ExternalLink size={16} />
      {video ? 'Video' : 'Picture'}: open it on the transcript site
    </a>
  );
}
