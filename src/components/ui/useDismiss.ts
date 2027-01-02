'use client';

import { useEffect, type RefObject } from 'react';


export function useDismiss(ref: RefObject<HTMLElement | null>, onClose: () => void, toggle?: string) {
  useEffect(() => {
    const onDown = (event: PointerEvent) => {
      const target = event.target as Element;
      if (ref.current?.contains(target) || (toggle && target.closest?.(toggle))) return;
      onClose();
    };
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    document.addEventListener('pointerdown', onDown, true);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [ref, onClose, toggle]);
}
