import { LogOutButton } from '@/components/layout/LogOutButton';
import { DiscordIcon } from '@/components/ui/icons';
import { getSession } from '@/lib/session';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';


export const dynamic = 'force-dynamic';

const ERRORS: Record<string, string> = {
  cancelled: 'The login was cancelled.',
  expired: 'The login expired. Please try again.',
  failed: "Discord didn't accept the login. Please try again.",
};

export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const code = (await searchParams).error;
  const error = code && Object.hasOwn(ERRORS, code) ? ERRORS[code] : undefined;
  const session = error ? null : await getSession();
  return (
    <main className="center">
      <div className="card">
        <img src="/icon.svg" alt="" width={72} height={72} className="logo" />
        <h1>Ticket Transcripts</h1>
        <p>
          {session
            ? `Hi ${session.globalName ?? session.username}. Read your tickets, server by server.`
            : 'Log in with Discord to read your tickets, server by server.'}
        </p>
        <ul className="steps">
          <li>Tickets you opened, or were added to</li>
          <li>All the tickets of the categories you handle as staff</li>
          <li>Every ticket, if you&apos;re an administrator of the server</li>
        </ul>
        {error && <div className="error-text">{error}</div>}
        {session ? (
          <>
            <Link className="discord-button" href="/dashboard" prefetch={false}>
              Go to dashboard
              <ArrowRight size={20} />
            </Link>
            <LogOutButton />
          </>
        ) : (
          <a className="discord-button" href="/auth/login?returnTo=/dashboard">
            <DiscordIcon size={22} />
            Log in with Discord
          </a>
        )}
      </div>
    </main>
  );
}
