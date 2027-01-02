'use client';

import { useSelectedLayoutSegment } from 'next/navigation';
import type { ReactNode } from 'react';


export function AppShell({ children }: { children: ReactNode }) {
  return <div className={useSelectedLayoutSegment() ? 'app has-ticket' : 'app'}>{children}</div>;
}
