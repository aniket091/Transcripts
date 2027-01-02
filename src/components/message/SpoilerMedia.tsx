'use client';

import { useState, type ReactNode } from 'react';


export function SpoilerMedia({
  spoiler,
  className,
  children,
}: {
  spoiler: boolean;
  className?: string;
  children: ReactNode;
}) {
  const [shown, setShown] = useState(false);
  if (!spoiler) return children;
  const reveal = () => setShown(true);
  return (
    <div
      className={`spoiler-media${shown ? ' shown' : ''}${className ? ` ${className}` : ''}`}
      {...(shown
        ? {}
        : {
            role: 'button',
            tabIndex: 0,
            'aria-label': 'Spoiler: show',
            onClick: reveal,
            onKeyDown: (event: React.KeyboardEvent) =>
              (event.key === 'Enter' || event.key === ' ') && (event.preventDefault(), reveal()),
          })}
    >
      <div className="spoiler-content" inert={!shown}>
        {children}
      </div>
      {!shown && <span className="spoiler-label">Spoiler</span>}
    </div>
  );
}
