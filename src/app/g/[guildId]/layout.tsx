import { HiddenTicketsProvider } from '@/components/layout/HiddenTickets';
import { TicketFinder } from '@/components/layout/TicketFinder';
import { HIDDEN_COOKIE, hiddenStatuses } from '@/lib/grouping';
import { ChannelList } from '@/components/layout/ChannelList';
import { SidebarNav } from '@/components/layout/SidebarNav';
import { ServerRail } from '@/components/layout/ServerRail';
import { UserPanel } from '@/components/layout/UserPanel';
import { AppShell } from '@/components/layout/AppShell';
import { listTickets } from '@/lib/tickets';
import { requireGuild } from '@/lib/guard';
import { guildsFor } from '@/lib/access';
import { cookies } from 'next/headers';
import type { ReactNode } from 'react';


export const dynamic = 'force-dynamic';

export default async function GuildLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ guildId: string }>;
}) {
  const { guildId } = await params;
  const { session, access } = await requireGuild(guildId, `/g/${guildId}`);
  const hidden = hiddenStatuses((await cookies()).get(HIDDEN_COOKIE)?.value);
  const [guilds, { standing, ...list }] = await Promise.all([
    guildsFor(session),
    listTickets(access, { hide: hidden }),
  ]);
  const staff = standing.kind !== 'member';
  return (
    <HiddenTicketsProvider saved={hidden}>
      <AppShell>
        <ServerRail
          guilds={guilds.some((g) => g.id === guildId) ? guilds : [access.guild, ...guilds]}
          activeId={guildId}
        />
        <aside className="sidebar">
          <header className="sidebar-header" title={access.guild.name}>
            <span className="sidebar-title">{access.guild.name}</span>
            <span
              className={`badge badge-${standing.kind}`}
              title={standing.kind === 'staff' ? `Staff of ${standing.categories.join(', ')}` : undefined}
            >
              {standing.kind === 'admin' ? 'Admin' : standing.kind === 'staff' ? 'Staff' : 'Member'}
            </span>
            <TicketFinder key={guildId} guildId={guildId} staff={staff} bots={list.bots} categories={list.categories} />
          </header>
          <SidebarNav guildId={guildId} staff={staff} />
          <ChannelList key={guildId} guildId={guildId} {...list} />
          <UserPanel session={session} />
        </aside>
        <main className="content">{children}</main>
      </AppShell>
    </HiddenTicketsProvider>
  );
}
