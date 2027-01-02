'use client';

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { dayText, parseDay } from '@/lib/days';
import { useDismiss } from './useDismiss';


const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

export function DateField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(box, close);
  const back = () => {
    setOpen(false);
    button.current?.focus();
  };
  return (
    <div
      ref={box}
      className="date-field"
      onBlur={(event) => event.relatedTarget && !event.currentTarget.contains(event.relatedTarget) && close()}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return;
        event.stopPropagation();
        back();
      }}
    >
      <button
        ref={button}
        type="button"
        className="filter-field"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span>{parseDay(value)?.toLocaleDateString(undefined, { dateStyle: 'medium' }) ?? 'Pick a day'}</span>
        <CalendarDays size={18} />
        <span className="visually-hidden">{label}</span>
      </button>
      {open && (
        <Calendar
          value={value}
          onPick={(day) => {
            onChange(day);
            back();
          }}
        />
      )}
    </div>
  );
}

function Calendar({ value, onPick }: { value: string; onPick: (day: string) => void }) {
  const [day, setDay] = useState(() => parseDay(value) ?? new Date());
  const [moved, setMoved] = useState(false);
  const current = useRef<HTMLButtonElement>(null);
  const show = useCallback((calendar: HTMLElement | null) => {
    calendar?.scrollIntoView({ block: 'nearest' });
    calendar?.querySelector<HTMLElement>('[tabindex="0"]')?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (moved) current.current?.focus({ preventScroll: true });
  }, [day, moved]);

  const year = day.getFullYear();
  const month = day.getMonth();
  const length = new Date(year, month + 1, 0).getDate();
  const today = dayText(new Date());
  const turn = (by: number) =>
    setDay(new Date(year, month + by, Math.min(day.getDate(), new Date(year, month + by + 1, 0).getDate())));

  const onKeyDown = (event: KeyboardEvent) => {
    const step = STEPS[event.key];
    if (step) setDay(new Date(year, month, day.getDate() + step));
    else if (event.key === 'PageUp') turn(-1);
    else if (event.key === 'PageDown') turn(1);
    else return;
    event.preventDefault();
    setMoved(true);
  };

  return (
    <div ref={show} className="calendar" role="dialog" aria-label="Pick a day">
      <div className="calendar-head">
        <button type="button" aria-label="Previous month" onClick={() => (setMoved(false), turn(-1))}>
          <ChevronLeft size={18} />
        </button>
        <span aria-live="polite">{day.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</span>
        <button type="button" aria-label="Next month" onClick={() => (setMoved(false), turn(1))}>
          <ChevronRight size={18} />
        </button>
      </div>
      <div className="calendar-days" onKeyDown={onKeyDown}>
        {Array.from({ length: 7 }, (_, index) => (
          <span key={index} aria-hidden>
            {new Date(2023, 0, index + 1).toLocaleDateString(undefined, { weekday: 'short' })}
          </span>
        ))}
        {Array.from({ length }, (_, index) => {
          const date = new Date(year, month, index + 1);
          const text = dayText(date);
          const focused = index + 1 === day.getDate();
          return (
            <button
              key={text}
              ref={focused ? current : undefined}
              type="button"
              tabIndex={focused ? 0 : -1}
              className={text === today ? 'today' : undefined}
              style={index ? undefined : { gridColumnStart: date.getDay() + 1 }}
              aria-label={date.toLocaleDateString(undefined, { dateStyle: 'full' })}
              aria-pressed={text === value}
              onClick={() => onPick(text)}
            >
              {index + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}
