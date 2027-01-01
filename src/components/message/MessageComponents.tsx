'use client';

import { attachmentFor, colorOf, formatSize, onlineOnly, resolveMedia, type MediaItem } from './media';
import { useTicket, type TicketContextValue } from '@/components/ticket/TicketContext';
import { Download, ExternalLink, File } from 'lucide-react';
import type { AttachmentDTO } from '@/lib/types';
import { SpoilerMedia } from './SpoilerMedia';
import { MediaMosaic } from './MediaMosaic';
import type { ReactNode } from 'react';
import { Markdown } from './Markdown';
import { Picture } from './Picture';
import { AnyEmoji } from './Emoji';

interface UnfurledMedia {
  url?: string;
  proxy_url?: string;
  width?: number | null;
  height?: number | null;
  content_type?: string;
  attachment_id?: string;
}

interface ApiComponent {
  type: number;
  components?: ApiComponent[];
  accessory?: ApiComponent;
  style?: number;
  label?: string;
  url?: string;
  sku_id?: string;
  disabled?: boolean;
  emoji?: { id?: string | null; name?: string | null; animated?: boolean };
  placeholder?: string;
  options?: {
    label?: string;
    value?: string;
    description?: string;
    emoji?: ApiComponent['emoji'];
    default?: boolean;
  }[];
  default_values?: { id?: string; type?: string }[];
  content?: string;
  accent_color?: number | null;
  divider?: boolean;
  spacing?: number;
  media?: UnfurledMedia;
  description?: string | null;
  spoiler?: boolean;
  items?: {
    media?: UnfurledMedia;
    description?: string | null;
    spoiler?: boolean;
    label?: string;
    expanded?: boolean;
    components?: ApiComponent[];
  }[];
  file?: UnfurledMedia;
  name?: string;
  size?: number;
}

const BUTTON_STYLES: Record<number, string> = { 1: 'primary', 2: '', 3: 'success', 4: 'danger', 5: '', 6: 'premium' };

function selection(component: ApiComponent, ticket: TicketContextValue): ReactNode {
  if (component.type === 3) {
    const chosen = component.options?.filter((option) => option.default) ?? [];
    if (chosen.length)
      return chosen.map((option, i) => (
        <span key={i} className="select-value">
          <AnyEmoji emoji={option.emoji} />
          {option.label}
        </span>
      ));
  }
  const values = component.default_values ?? [];
  if (values.length) {
    return values.map((value, i) => {
      const id = value.id ?? '';
      const label =
        value.type === 'role'
          ? `@${ticket.roles.get(id)?.name ?? 'unknown-role'}`
          : value.type === 'channel'
            ? `#${id === ticket.ticketId ? ticket.ticketName : 'channel'}`
            : `@${ticket.members.get(id)?.displayName ?? 'unknown-user'}`;
      return (
        <span key={i} className="select-value">
          {label}
        </span>
      );
    });
  }
  return <span className="select-placeholder">{component.placeholder ?? 'Make a selection'}</span>;
}

function galleryItem(
  media: UnfurledMedia | undefined,
  attachments: AttachmentDTO[],
  key: string,
  alt: string | null | undefined,
  spoiler: boolean | undefined,
): MediaItem | null {
  const url = resolveMedia(media?.url, media?.proxy_url, attachments, media?.attachment_id);
  if (!url) return null;
  const file = attachmentFor(attachments, media?.url, media?.attachment_id);
  const type = media?.content_type ?? file?.contentType ?? '';
  return {
    key,
    url,
    video: type.startsWith('video/'),
    width: media?.width ?? file?.width ?? null,
    height: media?.height ?? file?.height ?? null,
    alt: alt ?? null,
    spoiler: !!spoiler,
  };
}

function renderComponent(
  component: ApiComponent,
  attachments: AttachmentDTO[],
  ticket: TicketContextValue,
  key: number | string,
  suffix?: ReactNode,
): ReactNode {
  const children = (list: ApiComponent[] | undefined) =>
    list?.map((child, i) => renderComponent(child, attachments, ticket, i, suffix));
  switch (component.type) {
    case 1:
      return (
        <div key={key} className="action-row">
          {children(component.components)}
        </div>
      );
    case 2: {
      const className = `button ${BUTTON_STYLES[component.style ?? 2] ?? ''}${component.disabled ? ' disabled' : ''}`;
      const link = component.style === 5 && component.url && /^https?:\/\//.test(component.url) ? component.url : null;
      const body = (
        <>
          <AnyEmoji emoji={component.emoji} />
          {component.label ?? (component.style === 6 ? 'Premium' : null)}
          {link && <ExternalLink size={16} />}
        </>
      );
      if (link)
        return (
          <a key={key} className={className} href={link} target="_blank" rel="noopener noreferrer nofollow">
            {body}
          </a>
        );
      return (
        <span key={key} className={className}>
          {body}
        </span>
      );
    }
    case 3:
    case 5:
    case 6:
    case 7:
    case 8:
      return (
        <div key={key} className={component.disabled ? 'select disabled' : 'select'}>
          <span className="select-values">{selection(component, ticket)}</span>
          <span aria-hidden="true">⌄</span>
        </div>
      );
    case 9:
      return (
        <div key={key} className="section">
          <div className="section-text">{children(component.components)}</div>
          {component.accessory && (
            <div className="section-accessory">
              {renderComponent(component.accessory, attachments, ticket, 'accessory')}
            </div>
          )}
        </div>
      );
    case 10:
      return component.content ? <Markdown key={key} text={component.content} suffix={suffix} /> : null;
    case 11: {
      const url = resolveMedia(
        component.media?.url,
        component.media?.proxy_url,
        attachments,
        component.media?.attachment_id,
      );
      if (url && onlineOnly(url, ticket.offline)) return null;
      return url ? (
        <SpoilerMedia key={key} spoiler={!!component.spoiler}>
          <Picture
            className="thumbnail"
            src={url}
            alt={component.description ?? ''}
            title={component.description ?? undefined}
          />
        </SpoilerMedia>
      ) : null;
    }
    case 12: {
      const items = (component.items ?? []).flatMap(
        (item, i) => galleryItem(item.media, attachments, String(i), item.description, item.spoiler) ?? [],
      );
      return (
        <div key={key} className="gallery">
          <MediaMosaic items={items} />
        </div>
      );
    }
    case 13: {
      const attachment = attachmentFor(attachments, component.file?.url, component.file?.attachment_id);
      const name = component.name ?? attachment?.name ?? 'file';
      return (
        <SpoilerMedia key={key} spoiler={!!component.spoiler} className="file-spoiler">
          <div className="file">
            <div className="file-row">
              <File size={30} strokeWidth={1.5} />
              <div className="file-info">
                {attachment ? (
                  <a className="file-name" href={attachment.url} download={name}>
                    {name}
                  </a>
                ) : (
                  <span className="file-name">{name}</span>
                )}
                <div className="file-size">{formatSize(attachment?.size ?? component.size ?? null)}</div>
              </div>
              {attachment && (
                <a className="icon-button" href={attachment.url} download={name} aria-label="Download">
                  <Download size={18} />
                </a>
              )}
            </div>
          </div>
        </SpoilerMedia>
      );
    }
    case 14:
      return (
        <hr
          key={key}
          className={component.divider === false ? 'separator' : 'separator line'}
          style={{ margin: component.spacing === 2 ? '16px 0' : '8px 0' }}
        />
      );
    case 17: {
      const accent = colorOf(component.accent_color);
      const box = (
        <div className="container">
          {accent && <span className="container-accent" style={{ background: accent }} />}
          {children(component.components)}
        </div>
      );
      return component.spoiler ? (
        <SpoilerMedia key={key} spoiler className="container-spoiler">
          {box}
        </SpoilerMedia>
      ) : (
        <div key={key}>{box}</div>
      );
    }
    case 24:
      return (
        <div key={key} className="folds">
          {component.items?.map((item, i) => (
            <details key={i} open={item.expanded}>
              <summary>
                {item.label}
                {item.description && <span className="fold-description">{item.description}</span>}
              </summary>
              {children(item.components)}
            </details>
          ))}
        </div>
      );
    default:
      return null;
  }
}

export function MessageComponents({
  components,
  attachments,
  suffix,
}: {
  components: unknown[];
  attachments: AttachmentDTO[];
  /** Goes after each text */
  suffix?: ReactNode;
}) {
  const ticket = useTicket();
  const list = components.filter(
    (c): c is ApiComponent => !!c && typeof c === 'object' && typeof (c as ApiComponent).type === 'number',
  );
  if (!list.length) return null;
  return (
    <div className="components">
      {list.map((component, i) => renderComponent(component, attachments, ticket, i, suffix))}
    </div>
  );
}
