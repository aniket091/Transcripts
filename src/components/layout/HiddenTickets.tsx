'use client';

import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { HIDDEN_COOKIE, type HiddenStatus } from '@/lib/grouping';


const YEAR_SECONDS = 365 * 24 * 60 * 60;

const HiddenTickets = createContext<{ hidden: HiddenStatus[]; toggle: (status: HiddenStatus) => void } | null>(null);

export function useHiddenTickets() {
  const value = useContext(HiddenTickets);
  if (!value) throw new Error('useHiddenTickets needs HiddenTicketsProvider');
  return value;
}

export function HiddenTicketsProvider({ saved, children }: { saved: HiddenStatus[]; children: ReactNode }) {
  const [hidden, setHidden] = useState(saved);
  const toggle = useCallback(
    (status: HiddenStatus) => {
      const next = hidden.includes(status) ? hidden.filter((other) => other !== status) : [...hidden, status];
      document.cookie = `${HIDDEN_COOKIE}=${next.join('.')}; path=/; max-age=${YEAR_SECONDS}; samesite=lax`;
      setHidden(next);
    },
    [hidden],
  );
  return <HiddenTickets value={{ hidden, toggle }}>{children}</HiddenTickets>;
}
