'use client';

import { useTicket } from '@/components/ticket/TicketContext';
import type { MemberDTO } from '@/lib/types';


export function authorName(member: MemberDTO | undefined, id: string) {
  return member?.displayName ?? `Unknown (${id})`;
}

export function Name({ id, className, children }: { id: string; className?: string; children: React.ReactNode }) {
  const { members, openUser } = useTicket();
  const member = members.get(id);
  return (
    <button
      type="button"
      className={`name ${className ?? ''}`}
      style={{ color: member?.color ?? undefined }}
      title={member ? `@${member.username}` : id}
      onClick={(event) => openUser(id, event.currentTarget)}
    >
      {children}
    </button>
  );
}
