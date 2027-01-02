import { listQuery, listTickets } from '@/lib/tickets';
import type { NextRequest } from 'next/server';
import { apiGuild } from '@/lib/guard';


export async function GET(request: NextRequest, { params }: { params: Promise<{ guildId: string }> }) {
  const access = await apiGuild((await params).guildId);
  if (access instanceof Response) return access;
  return Response.json(await listTickets(access, listQuery(request.nextUrl.searchParams)), {
    headers: { 'Cache-Control': 'no-store' },
  });
}
