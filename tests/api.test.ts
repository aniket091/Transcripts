import { POST } from '../src/app/api/v1/tickets/[id]/messages/route';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';


const AURORA = 'g'.repeat(20);
const AURORA_ID = '600000000000000001';
const NOVA_ID = '600000000000000002';
const OURS = '900000000000000001';
const THEIRS = '900000000000000002';
const MESSAGE = '800000000000000001';

Object.assign(process.env, {
  DATABASE_URL: 'postgresql://localhost/none',
  DISCORD_CLIENT_ID: '1',
  DISCORD_CLIENT_SECRET: 'x',
  PUBLIC_URL: 'http://localhost',
  SESSION_SECRET: 's'.repeat(32),
  BOT_TOKENS: `${AURORA_ID}=${AURORA}, ${NOVA_ID}=${'s'.repeat(20)}`,
});

function send(ticket: string, savedIn: string | null) {
  let writes = 0;
  const upsert = () => writes++;
  Object.assign(globalThis, {
    prisma: {
      guildTicket: {
        findUnique: async ({ where }: { where: { id: string } }) => ({ bot: where.id === OURS ? AURORA_ID : NOVA_ID }),
      },
      archivedMessage: { findUnique: async () => savedIn && { ticketId: savedIn }, upsert },
      $executeRaw: async () => 1,
      $transaction: async () => [],
    },
  });
  const message = { id: MESSAGE, authorId: '700000000000000001', createdAt: new Date(), content: ['hi'] };
  const request = new Request('http://site', {
    method: 'POST',
    headers: { Authorization: `Bearer ${AURORA}` },
    body: JSON.stringify({ roles: [], members: [], message }),
  });
  return POST(request, { params: Promise.resolve({ id: ticket }) }).then(({ status }) => ({ status, writes }));
}

describe('a bot saves messages', () => {
  it('new or again, in its own ticket', async () => {
    assert.deepEqual(await send(OURS, null), { status: 200, writes: 1 });
    assert.deepEqual(await send(OURS, OURS), { status: 200, writes: 1 });
  });

  it("never in another bot's ticket, nor over a message saved in one", async () => {
    assert.deepEqual(await send(THEIRS, null), { status: 403, writes: 0 });
    assert.deepEqual(await send(OURS, THEIRS), { status: 403, writes: 0 });
  });
});
