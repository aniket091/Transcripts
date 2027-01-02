import type { NextRequest } from 'next/server';
import { messagePage } from '@/lib/tickets';
import { apiTicket } from '@/lib/guard';


export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ guildId: string; ticketId: string }> },
) {
  const { guildId, ticketId } = await params;
  const view = await apiTicket(guildId, ticketId);
  if (view instanceof Response) return view;
  const query = request.nextUrl.searchParams;
  const createdAt = new Date(query.get('before') ?? '');
  const id = query.get('beforeId') ?? '';
  if (Number.isNaN(createdAt.valueOf()) || !/^\d{17,20}$/.test(id))
    return Response.json({ error: 'Send before and beforeId.' }, { status: 400 });
  const page = await messagePage(ticketId, view.staff, { createdAt, id });
  return Response.json(page, { headers: { 'Cache-Control': 'no-store' } });
}
