'use client';

import { HeaderPopout, type HeaderPopoutProps } from './HeaderPopout';
import type { MessageDTO } from '@/lib/types';
import { useMessages } from './useMessages';
import { PinCard } from './PinCard';
import { Pin } from 'lucide-react';


export function PinsPopout({
  url,
  loaded,
  leaving,
  onJump,
  onClose,
}: HeaderPopoutProps & { loaded: MessageDTO[]; onJump: (id: string) => void }) {
  const pins = useMessages(url);
  const failed = pins === 'failed';
  const shown = Array.isArray(pins) ? pins : [...loaded].reverse();
  return (
    <HeaderPopout
      menu="pins"
      label="Pinned messages"
      leaving={leaving}
      onClose={onClose}
      header={
        <>
          <Pin size={18} />
          Pinned messages{Array.isArray(pins) && <span className="pins-count">{pins.length}</span>}
        </>
      }
    >
      {shown.map((message) => (
        <PinCard key={message.id} message={message} onJump={onJump} />
      ))}
      {!shown.length && pins && (
        <div className="pins-empty">
          <Pin size={36} strokeWidth={1.5} />
          <p>{failed ? "The pinned messages couldn't be loaded." : 'This ticket has no pinned messages.'}</p>
        </div>
      )}
      {!pins && <div className="pins-loading">Loading…</div>}
    </HeaderPopout>
  );
}
