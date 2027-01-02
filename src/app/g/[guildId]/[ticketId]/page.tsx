import { messagePage, people, viewTicket } from '@/lib/tickets';
import { TicketView } from '@/components/ticket/TicketView';
import { notFound } from 'next/navigation';
import { requireGuild } from '@/lib/guard';
import type { Metadata } from 'next';
import { cache } from 'react';


export const dynamic = 'force-dynamic';

type Params = Promise<{ guildId: string; ticketId: string }>;

const load = cache(async (guildId: string, ticketId: string) => {
  const { access } = await requireGuild(guildId, `/g/${guildId}/${ticketId}`);
  return { access, view: await viewTicket(access, ticketId) };
});

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { guildId, ticketId } = await params;
  const { access, view } = await load(guildId, ticketId);
  if (!view) return { title: 'Ticket not found' };
  return { title: `#${view.ticket.customName ?? view.ticket.name} · ${access.guild.name}` };
}

export default async function TicketPage({ params }: { params: Params }) {
  const since = new Date().toISOString();
  const { guildId, ticketId } = await params;
  const { access, view } = await load(guildId, ticketId);
  if (!view) notFound();
  const [page, everyone] = await Promise.all([messagePage(ticketId, view.staff), people(ticketId, view.staff)]);
  return (
    <TicketView
      key={ticketId}
      guild={access.guild}
      ticket={view.ticket}
      category={view.category}
      staff={view.staff}
      messages={page.messages}
      more={page.more}
      since={since}
      members={everyone.members}
      roles={everyone.roles}
    />
  );
}
