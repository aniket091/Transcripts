import { apiTicket } from '@/lib/guard';
import { people } from '@/lib/tickets';


export async function GET(_request: Request, { params }: { params: Promise<{ guildId: string; ticketId: string }> }) {
  const { guildId, ticketId } = await params;
  const view = await apiTicket(guildId, ticketId);
  if (view instanceof Response) return view;
  return Response.json(await people(ticketId, view.staff), { headers: { 'Cache-Control': 'no-store' } });
}
