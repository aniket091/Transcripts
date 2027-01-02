'use client';

import { useEffect, useState } from 'react';


const EXIT_MS = 150;

export function usePresence<T>(value: T | null): { shown: T | null; leaving: boolean } {
  const [kept, setKept] = useState(value);
  if (value !== null && value !== kept) setKept(value);
  useEffect(() => {
    if (value !== null) return;
    const timer = setTimeout(() => setKept(null), EXIT_MS);
    return () => clearTimeout(timer);
  }, [value]);
  return { shown: value ?? kept, leaving: value === null };
}
