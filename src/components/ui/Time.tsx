'use client';

import type { TimestampStyle } from '@/lib/markdown';
import { useSyncExternalStore } from 'react';


type TimeStyle = TimestampStyle | 'calendar';

const subscribe = () => () => undefined;

export function Time({
  date,
  style = 'f',
  className,
}: {
  date: string | number;
  style?: TimeStyle;
  className?: string;
}) {
  const local = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const value = new Date(date);
  if (Number.isNaN(value.valueOf())) return null;
  const text = local ? formatDate(value, style) : `${value.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
  return (
    <time
      dateTime={value.toISOString()}
      data-style={style}
      title={local ? value.toLocaleString() : undefined}
      className={className}
    >
      {text}
    </time>
  );
}

export function formatDate(date: Date, style: TimeStyle, now = new Date()): string {
  switch (style) {
    case 't':
      return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
    case 'T':
      return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', second: '2-digit' });
    case 'd':
      return date.toLocaleDateString();
    case 'D':
      return date.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
    case 's':
      return date.toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' });
    case 'S':
      return date.toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'medium' });
    case 'F':
      return date.toLocaleString(undefined, {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      });
    case 'R':
      return relative(date, now);
    case 'calendar': {
      const time = date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
      const days = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);
      if (days === 0) return `Today at ${time}`;
      if (days === 1) return `Yesterday at ${time}`;
      return `${date.toLocaleDateString()} ${time}`;
    }
    default:
      return date.toLocaleString(undefined, {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      });
  }
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).valueOf();
}

function relative(date: Date, now: Date): string {
  const seconds = (date.valueOf() - now.valueOf()) / 1000;
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 31_536_000],
    ['month', 2_592_000],
    ['day', 86_400],
    ['hour', 3_600],
    ['minute', 60],
    ['second', 1],
  ];
  const format = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size || unit === 'second') return format.format(Math.round(seconds / size), unit);
  }
  return '';
}
