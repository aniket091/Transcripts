'use client';

import { isExpired, isImage, isSpoiler } from '@/components/message/media';
import { previewText } from '@/components/message/preview';
import { Markdown } from '@/components/message/Markdown';
import { Avatar } from '@/components/ui/Avatar';
import type { MessageDTO } from '@/lib/types';
import { useTicket } from './TicketContext';
import { Time } from '@/components/ui/Time';


export function PinCard({ message, onJump }: { message: MessageDTO; onJump?: (id: string) => void }) {
  const { members } = useTicket();
  const author = members.get(message.authorId);
  const text = previewText(message);
  const images = message.attachments
    .filter((file) => isImage(file) && !isExpired(file) && !isSpoiler(file))
    .slice(0, 3);
  const otherFiles = message.attachments.length - images.length;
  return (
    <article className="pin">
      <div className="pin-head">
        <Avatar src={author?.avatar ?? null} size={24} />
        <span className="pin-author" style={{ color: author?.color ?? undefined }}>
          {author?.displayName ?? 'Unknown'}
        </span>
        <Time className="timestamp" date={message.createdAt} style="calendar" />
        {message.deleted && <span className="deleted-tag">(deleted)</span>}
        {onJump && (
          <button type="button" className="pin-jump" onClick={() => onJump(message.id)}>
            Jump
          </button>
        )}
      </div>
      <div className="pin-body">
        {text && <Markdown text={text} />}
        {!!images.length && (
          <div className="pin-images">
            {images.map((file) => (
              <img key={file.id} src={file.url} alt={file.description ?? file.name} loading="lazy" />
            ))}
          </div>
        )}
        {otherFiles > 0 && (
          <div className="pin-note">
            {otherFiles} {otherFiles === 1 ? 'file' : 'files'}
          </div>
        )}
        {!text && !message.attachments.length && <div className="pin-note">No text</div>}
      </div>
    </article>
  );
}
