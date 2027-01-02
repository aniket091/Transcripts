'use client';

import { useDialogFocus } from '@/components/ui/useDialogFocus';
import { useDismiss } from '@/components/ui/useDismiss';
import { useRef, type ReactNode } from 'react';


export type HeaderMenu = 'form' | 'notes' | 'pins';

export interface HeaderPopoutProps {
  url: string;
  leaving: boolean;
  onClose: () => void;
}

export function HeaderPopout({
  menu,
  label,
  header,
  leaving,
  onClose,
  children,
}: {
  menu: HeaderMenu;
  label: string;
  header: ReactNode;
  leaving: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  useDialogFocus(box);
  useDismiss(box, onClose, `[data-menu="${menu}"]`);
  return (
    <div ref={box} className={leaving ? 'pins leaving' : 'pins'} role="dialog" aria-label={label} tabIndex={-1}>
      <div className="pins-header">{header}</div>
      <div className="pins-list" aria-live="polite">
        {children}
      </div>
    </div>
  );
}
