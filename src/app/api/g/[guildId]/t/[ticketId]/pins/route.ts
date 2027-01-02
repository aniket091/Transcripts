import { pinnedMessages } from '@/lib/tickets';
import { apiTicket } from '@/lib/guard';


export async function GET(_request: Request, { params }: { params: Promise<{ guildId: string; ticketId: string }> }) {
  const { guildId, ticketId } = await params;
  const view = await apiTicket(guildId, ticketId);
  if (view instanceof Response) return view;
  return Response.json(
    { messages: await pinnedMessages(ticketId, view.staff) },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
