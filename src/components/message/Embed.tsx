'use client';

import { fieldColumns, type EmbedGroup, type EmbedMedia } from './embeds';
import { colorOf, fitSize, onlineOnly, resolveMedia } from './media';
import { useTicket } from '@/components/ticket/TicketContext';
import type { AttachmentDTO } from '@/lib/types';
import { OnlineMedia } from './MediaMosaic';
import { Time } from '@/components/ui/Time';
import type { ReactNode } from 'react';
import { Markdown } from './Markdown';
import { EmojiText } from './Emoji';
import { Picture } from './Picture';
import { Play } from 'lucide-react';


const safeLink = (url: unknown) => (typeof url === 'string' && /^https?:\/\//.test(url) ? url : undefined);

export function Embed({
  group,
  attachments,
  suffix,
}: {
  group: EmbedGroup;
  attachments: AttachmentDTO[];
  suffix?: ReactNode;
}) {
  const { offline } = useTicket();
  const { embed } = group;
  const media = (value: EmbedMedia | undefined) => resolveMedia(value?.url, value?.proxy_url, attachments);
  const images = group.images.flatMap((image) => {
    const url = media(image);
    return url ? [{ url, width: image.width ?? null, height: image.height ?? null }] : [];
  });
  const thumbnail = media(embed.thumbnail);
  const picture = (url: string, width: number | null, height: number | null, className = 'attachment-image') => {
    if (onlineOnly(url, offline)) return <OnlineMedia url={url} video={false} />;
    const size = fitSize(width, height, 400, 300);
    return (
      <Picture
        className={className}
        src={url}
        style={size ? { width: size.width, aspectRatio: `${size.width} / ${size.height}` } : undefined}
      />
    );
  };

  if (embed.type === 'image' || embed.type === 'gifv') {
    const video = embed.type === 'gifv' ? media(embed.video) : null;
    if (video) return <video className="attachment-video" src={video} autoPlay loop muted playsInline />;
    const only = thumbnail ?? images[0]?.url;
    return only ? picture(only, embed.thumbnail?.width ?? null, embed.thumbnail?.height ?? null) : null;
  }

  const authorIcon = media({ url: embed.author?.icon_url, proxy_url: embed.author?.proxy_icon_url });
  const footerIcon = media({ url: embed.footer?.icon_url, proxy_url: embed.footer?.proxy_icon_url });
  const videoLink =
    embed.type === 'video' && thumbnail ? (safeLink(embed.video?.url) ?? safeLink(embed.url)) : undefined;
  const columns = embed.fields?.length ? fieldColumns(embed.fields) : [];

  return (
    <div className="embed" style={{ borderLeftColor: colorOf(embed.color) }}>
      <div className="embed-main">
        {embed.provider?.name && (
          <div className="embed-provider">
            {safeLink(embed.provider.url) ? (
              <a href={safeLink(embed.provider.url)} target="_blank" rel="noopener noreferrer nofollow">
                {embed.provider.name}
              </a>
            ) : (
              embed.provider.name
            )}
          </div>
        )}
        {embed.author?.name && (
          <div className="embed-author">
            {authorIcon && <img src={authorIcon} alt="" referrerPolicy="no-referrer" />}
            {safeLink(embed.author.url) ? (
              <a href={safeLink(embed.author.url)} target="_blank" rel="noopener noreferrer nofollow">
                <EmojiText text={embed.author.name} />
              </a>
            ) : (
              <EmojiText text={embed.author.name} />
            )}
          </div>
        )}
        {embed.title && (
          <div className="embed-title">
            {safeLink(embed.url) ? (
              <a href={safeLink(embed.url)} target="_blank" rel="noopener noreferrer nofollow">
                <Markdown text={embed.title} inline plain />
              </a>
            ) : (
              <Markdown text={embed.title} inline />
            )}
          </div>
        )}
        {embed.description && (
          <div className="embed-description">
            <Markdown text={embed.description} suffix={suffix} />
          </div>
        )}
        {!!embed.fields?.length && (
          <div className="embed-fields">
            {embed.fields.map((field, i) => (
              <div key={i} className="embed-field" style={{ gridColumn: columns[i] }}>
                {field.name && (
                  <div className="embed-field-name">
                    <Markdown text={field.name} inline />
                  </div>
                )}
                {field.value && <Markdown text={field.value} />}
              </div>
            ))}
          </div>
        )}
        {videoLink && thumbnail && (
          <a
            className="embed-video"
            href={videoLink}
            target="_blank"
            rel="noopener noreferrer nofollow"
            aria-label="Play the video"
          >
            <img src={thumbnail} alt="" loading="lazy" referrerPolicy="no-referrer" />
            <span className="embed-play">
              <Play size={28} fill="currentColor" />
            </span>
          </a>
        )}
        {images.length === 1 && (
          <div className="embed-image">{picture(images[0]!.url, images[0]!.width, images[0]!.height)}</div>
        )}
        {images.length > 1 && (
          <div className={`embed-images count-${images.length}`}>
            {images.map((image, i) =>
              onlineOnly(image.url, offline) ? (
                <OnlineMedia key={i} url={image.url} video={false} />
              ) : (
                <Picture key={i} src={image.url} />
              ),
            )}
          </div>
        )}
        {(embed.footer?.text || embed.timestamp) && (
          <div className="embed-footer">
            {footerIcon && <img src={footerIcon} alt="" referrerPolicy="no-referrer" />}
            <span>
              {embed.footer?.text && <EmojiText text={embed.footer.text} />}
              {embed.footer?.text && embed.timestamp ? ' • ' : ''}
              {embed.timestamp && <Time date={embed.timestamp} style="calendar" />}
            </span>
          </div>
        )}
      </div>
      {thumbnail && !videoLink && !onlineOnly(thumbnail, offline) && (
        <div className="embed-thumbnail">
          <Picture src={thumbnail} />
        </div>
      )}
    </div>
  );
}
