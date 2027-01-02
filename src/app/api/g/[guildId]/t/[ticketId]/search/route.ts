import { searchMessages } from '@/lib/tickets';
import type { NextRequest } from 'next/server';
import { readSearch } from '@/lib/search';
import { apiTicket } from '@/lib/guard';


export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ guildId: string; ticketId: string }> },
) {
  const { guildId, ticketId } = await params;
  const view = await apiTicket(guildId, ticketId);
  if (view instanceof Response) return view;
  const search = readSearch(request.nextUrl.searchParams);
  if (!search) return Response.json({ error: 'Search for at least 2 characters, or use a filter.' }, { status: 400 });
  return Response.json(await searchMessages(ticketId, view.staff, search), {
    headers: { 'Cache-Control': 'no-store' },
  });
}
