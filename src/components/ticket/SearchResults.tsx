'use client';

import type { MessageDTO } from '@/lib/types';
import { searchParams } from '@/lib/search';
import { useEffect, useState } from 'react';
import { useTicket } from './TicketContext';
import { PinCard } from './PinCard';
import { X } from 'lucide-react';


interface Result {
  params: string;
  failed?: boolean;
  messages: MessageDTO[];
  more: boolean;
}

export function SearchResults({
  url,
  query,
  onJump,
  onClose,
}: {
  url: string;
  query: string;
  onJump: (id: string) => void;
  onClose: () => void;
}) {
  const { members } = useTicket();
  const [result, setResult] = useState<Result | null>(null);
  const { params, unknown } = searchParams(query, members.values());
  const words = new URLSearchParams(params);
  const short = [...words.keys()].every((key) => key === 'q') && (words.get('q') ?? '').length < 2;
  const problem = unknown.length
    ? `Nothing here fits ${unknown.join(' and ')}.`
    : short
      ? 'Type at least 2 characters.'
      : null;

  useEffect(() => {
    if (problem) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(`${url}?${params}`, { cache: 'no-store', signal: controller.signal });
        if (!response.ok) throw new Error(String(response.status));
        setResult({ params, ...((await response.json()) as { messages: MessageDTO[]; more: boolean }) });
      } catch {
        if (!controller.signal.aborted) setResult({ params, failed: true, messages: [], more: false });
      }
    })();
    return () => controller.abort();
  }, [url, params, problem]);

  const current = !problem && result?.params === params ? result : null;
  const count = current?.messages.length ?? 0;
  const title =
    current && !current.failed ? `${count}${current.more ? '+' : ''} ${count === 1 ? 'result' : 'results'}` : 'Search';
  return (
    <aside className="panel shown results" aria-label="Search results">
      <header className="results-header">
        <span role="status">{!problem && !current ? 'Searching…' : title}</span>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Close the search results">
          <X size={20} />
        </button>
      </header>
      {problem && <p className="results-note">{problem}</p>}
      {current?.failed && <p className="results-note">The search failed. Try again.</p>}
      {current && !current.failed && !count && <p className="results-note">No messages match.</p>}
      {current?.messages.map((message) => <PinCard key={message.id} message={message} onJump={onJump} />)}
      {current?.more && <p className="results-note">These are the newest {count}. Add more words or filters.</p>}
    </aside>
  );
}
