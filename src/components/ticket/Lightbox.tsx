'use client';

import { ChevronLeft, ChevronRight, Download, ExternalLink, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useDialogFocus } from '@/components/ui/useDialogFocus';


export function Lightbox({ start, leaving, onClose }: { start: string; leaving: boolean; onClose: () => void }) {
  const [items] = useState(() => [
    ...new Set(
      [...document.querySelectorAll<HTMLElement>('.messages [data-lightbox]')]
        .filter((element) => !element.closest('.spoiler-media:not(.shown)'))
        .map((element) => element.dataset.lightbox!),
    ),
  ]);
  const [index, setIndex] = useState(() => Math.max(0, items.indexOf(start)));
  const [zoomed, setZoomed] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useDialogFocus(box, true);
  const url = items[index] ?? start;
  const count = Math.max(items.length, 1);

  const move = useCallback(
    (step: number) => {
      setIndex((current) => (current + step + count) % count);
      setZoomed(false);
    },
    [count],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      else if (event.key === 'ArrowLeft') move(-1);
      else if (event.key === 'ArrowRight') move(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [move, onClose]);

  const stop = (event: React.MouseEvent) => event.stopPropagation();
  return (
    <div
      ref={box}
      className={leaving ? 'lightbox leaving' : 'lightbox'}
      role="dialog"
      aria-modal="true"
      aria-label="Picture viewer"
      tabIndex={-1}
      onClick={onClose}
    >
      <div className="lightbox-bar" onClick={stop}>
        {count > 1 && (
          <span className="lightbox-count">
            {index + 1} / {count}
          </span>
        )}
        <a
          className="icon-button"
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          title="Open the original"
          aria-label="Open the original"
        >
          <ExternalLink size={20} />
        </a>
        <a className="icon-button" href={url} download title="Download" aria-label="Download">
          <Download size={20} />
        </a>
        <button
          type="button"
          className="icon-button"
          onClick={onClose}
          title="Close (Esc)"
          aria-label="Close"
          data-autofocus
        >
          <X size={20} />
        </button>
      </div>
      {count > 1 && (
        <button
          type="button"
          className="lightbox-nav previous"
          onClick={(event) => {
            stop(event);
            move(-1);
          }}
          aria-label="Previous picture"
        >
          <ChevronLeft size={20} />
        </button>
      )}
      <div className={zoomed ? 'lightbox-stage zoomed' : 'lightbox-stage'} onClick={stop}>
        <button
          type="button"
          className="lightbox-zoom"
          onClick={() => setZoomed((zoom) => !zoom)}
          title={zoomed ? 'Fit to screen' : 'Full size'}
          aria-pressed={zoomed}
          aria-label="Full size"
        >
          <img key={url} src={url} alt="" referrerPolicy="no-referrer" />
        </button>
      </div>
      {count > 1 && (
        <button
          type="button"
          className="lightbox-nav next"
          onClick={(event) => {
            stop(event);
            move(1);
          }}
          aria-label="Next picture"
        >
          <ChevronRight size={20} />
        </button>
      )}
    </div>
  );
}
