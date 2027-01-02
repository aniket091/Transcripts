'use client';

import { useEffect, type RefObject } from 'react';


const FOCUSABLE = ':is(a[href], button:not([disabled]), input:not([disabled]), [tabindex]):not([tabindex="-1"])';

export function useDialogFocus(ref: RefObject<HTMLElement | null>, trap = false) {
  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    (box.querySelector<HTMLElement>('[data-autofocus]') ?? box).focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const items = [...box.querySelectorAll<HTMLElement>(FOCUSABLE)];
      const first = items[0];
      const last = items.at(-1);
      if (!first || !last) return event.preventDefault();
      if (event.shiftKey && (document.activeElement === first || document.activeElement === box)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    if (trap) document.addEventListener('keydown', onKey);
    return () => {
      if (trap) document.removeEventListener('keydown', onKey);
      const now = document.activeElement;
      if (previous?.isConnected && (!now || now === document.body || box.contains(now)))
        previous.focus({ preventScroll: true });
    };
  }, [ref, trap]);
}
