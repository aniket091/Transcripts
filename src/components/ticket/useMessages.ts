'use client';

import type { MessageDTO } from '@/lib/types';
import { useEffect, useState } from 'react';


export function useMessages(url: string): MessageDTO[] | 'failed' | null {
  const [messages, setMessages] = useState<MessageDTO[] | 'failed' | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const response = await fetch(url, { cache: 'no-store', signal: controller.signal });
        if (!response.ok) throw new Error(String(response.status));
        setMessages(((await response.json()) as { messages: MessageDTO[] }).messages);
      } catch {
        if (!controller.signal.aborted) setMessages('failed');
      }
    };
    void load();
    return () => controller.abort();
  }, [url]);
  return messages;
}
