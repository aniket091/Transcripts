'use client';

import { useDialogFocus } from '@/components/ui/useDialogFocus';
import { usePresence } from '@/components/ui/usePresence';
import { useDismiss } from '@/components/ui/useDismiss';
import { useCallback, useRef, useState } from 'react';
import type { HiddenStatus } from '@/lib/grouping';
import { useHiddenTickets } from './HiddenTickets';


const SWITCHES: [HiddenStatus, string][] = [
  ['closed', 'Closed tickets'],
  ['deleted', 'Deleted tickets'],
];

export function UserMenu({ avatar, name, username }: { avatar: string; name: string; username: string }) {
  const [open, setOpen] = useState(false);
  const { shown, leaving } = usePresence(open || null);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <button
        type="button"
        className="user-button"
        onClick={() => setOpen((current) => !current)}
        title="Settings"
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <img src={avatar} alt="" width={32} height={32} />
        <span className="names">
          <span className="name">{name}</span>
          <span className="tag">@{username}</span>
        </span>
      </button>
      {shown && <Menu leaving={leaving} onClose={close} />}
    </>
  );
}

function Menu({ leaving, onClose }: { leaving: boolean; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const { hidden, toggle } = useHiddenTickets();
  useDialogFocus(box);
  useDismiss(box, onClose, '.user-button');
  return (
    <div
      ref={box}
      className={leaving ? 'user-menu leaving' : 'user-menu'}
      role="dialog"
      aria-label="Settings"
      tabIndex={-1}
    >
      <h2>Show in the list</h2>
      {SWITCHES.map(([status, label]) => (
        <button
          key={status}
          type="button"
          role="switch"
          aria-checked={!hidden.includes(status)}
          onClick={() => toggle(status)}
        >
          {label}
          <span className="switch" />
        </button>
      ))}
    </div>
  );
}
