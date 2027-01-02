import { staffNotes } from '@/lib/tickets';
import { apiTicket } from '@/lib/guard';


export async function GET(_request: Request, { params }: { params: Promise<{ guildId: string; ticketId: string }> }) {
  const { guildId, ticketId } = await params;
  const view = await apiTicket(guildId, ticketId);
  if (view instanceof Response) return view;
  if (!view.staff)
    return Response.json({ error: 'Not found.' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  return Response.json({ messages: await staffNotes(ticketId) }, { headers: { 'Cache-Control': 'no-store' } });
}
