import { DiscordAuthError, DiscordBusyError } from '@/lib/discord';
import { LogOutButton } from '@/components/layout/LogOutButton';
import { getSession } from '@/lib/session';
import { redirect } from 'next/navigation';
import { guildsFor } from '@/lib/access';


export const dynamic = 'force-dynamic';

const LOGIN = '/auth/login?returnTo=/dashboard';

export default async function Dashboard() {
  const session = await getSession();
  if (!session) redirect(LOGIN);
  let guilds: Awaited<ReturnType<typeof guildsFor>> = [];
  try {
    guilds = await guildsFor(session);
  } catch (failure) {
    if (failure instanceof DiscordBusyError) redirect('/busy?returnTo=/dashboard');
    if (!(failure instanceof DiscordAuthError)) throw failure;
    redirect(LOGIN);
  }
  if (guilds[0]) redirect(`/g/${guilds[0].id}`);
  return (
    <main className="center">
      <div className="card">
        <h1>No tickets here yet</h1>
        <p>
          Hi {session.globalName ?? session.username}. None of your servers has tickets you can see. Tickets you open,
          are added to, or handle as staff show up here.
        </p>
        <LogOutButton />
      </div>
    </main>
  );
}
