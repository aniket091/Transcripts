'use client';

import { useTicket } from '@/components/ticket/TicketContext';
import type { AttachmentDTO } from '@/lib/types';
import { Download, File } from 'lucide-react';
import { VoiceMessage } from './VoiceMessage';
import { SpoilerMedia } from './SpoilerMedia';
import { MediaMosaic } from './MediaMosaic';
import { TextFile } from './TextFile';
import {
  formatSize,
  isAudio,
  isExpired,
  isImage,
  isSpoiler,
  isText,
  isVideo,
  onlineOnly,
  type MediaItem,
} from './media';

export function Attachments({ attachments, voice = false }: { attachments: AttachmentDTO[]; voice?: boolean }) {
  const { offline } = useTicket();
  if (!attachments.length) return null;
  const media: MediaItem[] = [];
  const others: AttachmentDTO[] = [];
  for (const attachment of attachments) {
    if ((isImage(attachment) || isVideo(attachment)) && !isExpired(attachment)) {
      media.push({
        key: attachment.id,
        url: attachment.url,
        video: !isImage(attachment),
        width: attachment.width,
        height: attachment.height,
        alt: attachment.description,
        spoiler: isSpoiler(attachment),
      });
    } else {
      others.push(attachment);
    }
  }
  return (
    <div className="attachments">
      <MediaMosaic items={media} />
      {others.map((attachment) => (
        <SpoilerMedia key={attachment.id} spoiler={isSpoiler(attachment)} className="file-spoiler">
          <OtherFile attachment={attachment} voice={voice} offline={offline} />
        </SpoilerMedia>
      ))}
    </div>
  );
}

function OtherFile({
  attachment,
  voice,
  offline,
}: {
  attachment: AttachmentDTO;
  voice: boolean;
  offline: boolean | undefined;
}) {
  if (isExpired(attachment)) return <ExpiredFile attachment={attachment} />;
  const playable = isAudio(attachment) && !onlineOnly(attachment.url, offline);
  if (voice && playable) return <VoiceMessage attachment={attachment} />;
  if (isText(attachment) && attachment.saved) return <TextFile attachment={attachment} />;
  return (
    <FileCard attachment={attachment}>{playable && <audio src={attachment.url} controls preload="none" />}</FileCard>
  );
}

function FileCard({ attachment, children }: { attachment: AttachmentDTO; children?: React.ReactNode }) {
  return (
    <div className="file">
      <div className="file-row">
        <File size={30} strokeWidth={1.5} />
        <div className="file-info">
          <a
            className="file-name"
            href={attachment.url}
            target="_blank"
            rel="noopener noreferrer"
            download={attachment.name}
          >
            {attachment.name}
          </a>
          <div className="file-size">{formatSize(attachment.size)}</div>
        </div>
        <a
          className="icon-button"
          href={attachment.url}
          download={attachment.name}
          aria-label="Download"
          target="_blank"
          rel="noopener noreferrer"
        >
          <Download size={18} />
        </a>
      </div>
      {children}
    </div>
  );
}

function ExpiredFile({ attachment }: { attachment: AttachmentDTO }) {
  return (
    <div className="file expired" title="The bot couldn't save this file, and Discord's link to it has expired.">
      <div className="file-row">
        <File size={30} strokeWidth={1.5} />
        <div className="file-info">
          <span className="file-name">{attachment.name}</span>
          <div className="file-size">
            {formatSize(attachment.size)}
            {attachment.size ? ' · ' : ''}not saved, link expired
          </div>
        </div>
      </div>
    </div>
  );
}
