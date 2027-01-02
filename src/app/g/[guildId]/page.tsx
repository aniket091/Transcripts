import { serverSummary, type Standing } from '@/lib/tickets';
import { ServerIcon } from '@/components/layout/ServerIcon';
import { TopBar } from '@/components/layout/TopBar';
import { TicketIcon } from '@/components/ui/icons';
import { Time } from '@/components/ui/Time';
import { requireGuild } from '@/lib/guard';
import { House } from 'lucide-react';
import Link from 'next/link';


export const dynamic = 'force-dynamic';

function describe(standing: Standing): string {
  if (standing.kind === 'admin') return 'You can open every ticket in this server.';
  if (standing.kind === 'staff')
    return `You can open every ticket of ${standing.categories.join(', ')}, and the ones you opened or were added to.`;
  return 'You can open the tickets you opened or were added to.';
}

export default async function GuildHome({ params }: { params: Promise<{ guildId: string }> }) {
  const { guildId } = await params;
  const { access } = await requireGuild(guildId, `/g/${guildId}`);
  const { bots, standing, counts, recent, categories } = await serverSummary(access);
  const total = counts.open + counts.closed + counts.deleted;

  return (
    <div className="ticket">
      <TopBar Icon={House} title={<span className="title">Home</span>} />
      <div className="home">
        <header className="home-head">
          <div className="home-icon">
            <ServerIcon guild={access.guild} size={64} />
          </div>
          <div>
            <h1>{access.guild.name}</h1>
            <p className="home-note">{describe(standing)}</p>
          </div>
        </header>

        <div className="tiles">
          <div className="tile">
            <span className="tile-value">{counts.open}</span>
            <span className="tile-label">Open</span>
          </div>
          <div className="tile">
            <span className="tile-value">{counts.closed}</span>
            <span className="tile-label">Closed</span>
          </div>
          <div className="tile">
            <span className="tile-value">{counts.deleted}</span>
            <span className="tile-label">Deleted</span>
          </div>
        </div>

        <h2>Latest tickets</h2>
        {total === 0 ? (
          <p className="home-note">
            No tickets you can see yet. When you open one, or staff add you to one, it shows up here and in the list on
            the left.
          </p>
        ) : (
          <ul className="recent">
            {recent.map((ticket) => {
              const bot = bots.length > 1 && bots.find(({ id }) => id === ticket.bot);
              const category = categories.find(({ id }) => id === ticket.categoryId);
              return (
                <li key={ticket.id}>
                  <Link href={`/g/${guildId}/${ticket.id}`}>
                    <TicketIcon ticket={ticket} />
                    <span className="recent-name">{ticket.customName ?? ticket.name}</span>
                    {bot && <span className="recent-meta">{bot.name}</span>}
                    <span className="recent-meta">{category?.name ?? 'Deleted category'}</span>
                    <Time date={ticket.createdAt} style="R" className="recent-time" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
