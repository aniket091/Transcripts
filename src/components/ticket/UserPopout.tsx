'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useDialogFocus } from '@/components/ui/useDialogFocus';
import { useDismiss } from '@/components/ui/useDismiss';
import { DiscordIcon } from '@/components/ui/icons';
import { Avatar } from '@/components/ui/Avatar';
import { copyText } from '@/components/ui/copy';
import { useTicket } from './TicketContext';
import { Time } from '@/components/ui/Time';
import { Check, Copy } from 'lucide-react';


const GAP = 8;

export function UserPopout({
  id,
  anchor,
  leaving,
  onClose,
}: {
  id: string;
  anchor: DOMRect;
  leaving: boolean;
  onClose: () => void;
}) {
  const { members, roles, notify } = useTicket();
  const member = members.get(id);
  const card = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  useDialogFocus(card);
  useDismiss(card, onClose);
  const [position, setPosition] = useState({
    left: anchor.right + GAP,
    top: anchor.top,
    visibility: 'hidden' as 'hidden' | 'visible',
  });

  useLayoutEffect(() => {
    if (!card.current) return;
    const { offsetWidth: width, offsetHeight: height } = card.current;
    let left = anchor.right + GAP;
    if (left + width > window.innerWidth - GAP) left = anchor.left - width - GAP;
    left = Math.min(Math.max(GAP, left), window.innerWidth - width - GAP);
    const top = Math.min(Math.max(GAP, anchor.top), window.innerHeight - height - GAP);
    setPosition({ left, top, visibility: 'visible' });
  }, [anchor]);

  useEffect(() => {
    const onScroll = (event: Event) => {
      if (!card.current?.contains(event.target as Node)) onClose();
    };
    window.addEventListener('wheel', onScroll, { capture: true, passive: true });
    window.addEventListener('touchmove', onScroll, { capture: true, passive: true });
    window.addEventListener('resize', onClose);
    return () => {
      window.removeEventListener('wheel', onScroll, { capture: true });
      window.removeEventListener('touchmove', onScroll, { capture: true });
      window.removeEventListener('resize', onClose);
    };
  }, [onClose]);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  if (!member) return null;
  const memberRoles = member.roles.flatMap((roleId) => roles.get(roleId) ?? []);
  const copyId = async () => {
    const done = await copyText(id);
    setCopied(done);
    if (!done) notify("Couldn't copy");
  };

  return (
    <div
      ref={card}
      className={leaving ? 'popout leaving' : 'popout'}
      style={position}
      role="dialog"
      aria-label={`${member.displayName}'s profile`}
      tabIndex={-1}
    >
      <div className="popout-banner" style={{ background: member.color ?? undefined }} />
      <div className="popout-avatar">
        <Avatar src={member.avatar} size={80} />
      </div>
      <div className="popout-body">
        <div className="popout-name">
          {member.displayName}
          {member.bot && <span className="bot-tag">Bot</span>}
        </div>
        <div className="popout-username">@{member.username}</div>
        {!!memberRoles.length && (
          <div className="popout-section">
            <h3>Roles</h3>
            <div className="popout-roles">
              {memberRoles.map((role) => (
                <span key={role.id} className="role-chip">
                  <span className="role-dot" style={{ background: role.color ?? undefined }} />
                  {role.name}
                </span>
              ))}
            </div>
          </div>
        )}
        <div className="popout-section">
          <h3>Member since</h3>
          <div className="popout-since">
            <DiscordIcon size={16} />
            <Time date={member.createdAt} style="D" />
          </div>
        </div>
        <button type="button" className="popout-copy" onClick={copyId} title={id}>
          {copied ? <Check size={16} /> : <Copy size={16} />}
          <span role="status">{copied ? 'Copied' : 'Copy user ID'}</span>
        </button>
      </div>
    </div>
  );
}
