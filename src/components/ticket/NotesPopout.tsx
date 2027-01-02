'use client';

import { HeaderPopout, type HeaderPopoutProps } from './HeaderPopout';
import { useMessages } from './useMessages';
import { StickyNote } from 'lucide-react';
import { PinCard } from './PinCard';


export function NotesPopout({ url, leaving, onClose }: HeaderPopoutProps) {
  const notes = useMessages(url);
  return (
    <HeaderPopout
      menu="notes"
      label="Staff notes"
      leaving={leaving}
      onClose={onClose}
      header={
        <>
          <StickyNote size={18} />
          Staff notes{Array.isArray(notes) && <span className="pins-count">{notes.length}</span>}
        </>
      }
    >
      {!notes && <div className="pins-loading">Loading…</div>}
      {notes === 'failed' && <div className="pins-loading">The notes couldn&apos;t be loaded.</div>}
      {Array.isArray(notes) && !notes.length && (
        <div className="pins-empty">
          <StickyNote size={36} strokeWidth={1.5} />
          <p>This ticket has no staff notes.</p>
        </div>
      )}
      {Array.isArray(notes) && notes.map((message) => <PinCard key={message.id} message={message} />)}
    </HeaderPopout>
  );
}
