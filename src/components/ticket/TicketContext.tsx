'use client';

import type { MemberDTO, RoleDTO } from '@/lib/types';
import { createContext, useContext } from 'react';


export interface TicketContextValue {
  guildId: string;
  ticketId: string;
  ticketName: string;
  members: ReadonlyMap<string, MemberDTO>;
  roles: ReadonlyMap<string, RoleDTO>;
  openImage: (url: string) => void;
  openUser: (id: string, anchor: HTMLElement) => void;
  notify: (text: string) => void;
  offline?: boolean;
}

export const TicketContext = createContext<TicketContextValue | null>(null);

export function useTicket(): TicketContextValue {
  const value = useContext(TicketContext);
  if (!value) throw new Error('useTicket is used outside a ticket.');
  return value;
}
