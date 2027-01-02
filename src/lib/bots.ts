import { Prisma } from '@/generated/prisma/client';
import { safeEqual } from './seal';
import { env } from './env';
import { z } from 'zod';


export function botFrom(authorization: string | null | undefined): string | null {
  const token = authorization?.startsWith('Bearer ') ? authorization.slice('Bearer '.length) : '';
  if (!token) return null;
  return env().BOT_TOKENS.find(([, known]) => safeEqual(token, known))?.[0] ?? null;
}

const json = (body: object, status = 200, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
const fail = (error: string, status: number) => json({ success: false, error }, status);
export const ok = (body: object = {}) => json({ success: true, ...body });

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

const BUSY = new Set(['P2024', 'P2028', 'P2034']);

async function readJson(request: Request): Promise<unknown> {
  try {
    return JSON.parse(await request.text(), (_key, value: unknown) =>
      typeof value === 'string' ? value.replaceAll('\0', '') : value,
    );
  } catch {
    return undefined;
  }
}

export async function botRoute<T>(
  request: Request,
  schema: z.ZodType<T> | null,
  run: (bot: string, body: T) => Promise<Response>,
): Promise<Response> {
  const bot = botFrom(request.headers.get('authorization'));
  if (!bot) return fail('Unauthorized.', 401);
  let body = undefined as T;
  if (schema) {
    const parsed = schema.safeParse(await readJson(request));
    if (!parsed.success) return fail(z.prettifyError(parsed.error), 400);
    body = parsed.data;
  }
  try {
    return await run(bot, body);
  } catch (error) {
    if (error instanceof ApiError) return fail(error.message, error.status);
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2003')
        return fail("Send the author in members, and each member's hoist role in roles.", 400);
      if (BUSY.has(error.code))
        return json({ success: false, error: 'Busy: try again soon.' }, 503, { 'Retry-After': '2' });
    }
    throw error;
  }
}

const snowflake = z.string().regex(/^\d{17,20}$/);
const date = z.coerce.date();
const jsonList = z.array(z.json());

export const ids = { snowflake, sourceId: z.coerce.number().pipe(z.int32().positive()) };

export const categoryBody = z.object({
  guildId: snowflake,
  name: z.string().max(100),
  supportRoles: z.array(snowflake).max(50),
  questions: z.array(z.object({ id: z.int32(), options: jsonList })).max(25),
});

export const ticketBody = z.object({
  guildId: snowflake,
  categoryId: z.int32().nullable(),
  number: z.int32(),
  name: z.string().max(100),
  customName: z.string().max(100).nullable().default(null),
  staffThreadId: snowflake.nullable().default(null),
  open: z.boolean(),
  deleted: z.boolean().default(false),
  priority: z.enum(['low', 'medium', 'high', 'none']).default('none'),
  createdAt: date,
  claimedAt: date.nullable().default(null),
  closedAt: date.nullable().default(null),
  createdById: snowflake,
  claimedById: snowflake.nullable().default(null),
  closedById: snowflake.nullable().default(null),
  firstResponseAt: date.nullable().default(null),
  lastResponseAt: date.nullable().default(null),
  ticketTopic: z.string().max(1024).nullable().default(null),
  closeReason: z.string().max(1024).nullable().default(null),
  formAnswers: jsonList.default([]),
  addedMembers: z.array(snowflake).max(100).default([]),
});

const messageFields = z.object({
  content: z.array(z.string()),
  attachments: jsonList,
  embeds: jsonList,
  components: jsonList,
  reactions: jsonList,
  reference: z.string().nullable(),
  flags: z.int32(),
  edited: z.boolean(),
  deleted: z.boolean(),
  pinned: z.boolean(),
  forward: z.boolean(),
  type: z.int32(),
  stickers: jsonList,
  poll: z.json().nullable(),
  interaction: z.json().nullable(),
  threadId: snowflake.nullable(),
  isNote: z.boolean(),
});

export const messagePatch = messageFields.partial().strict();

export const archiveBody = z.object({
  roles: z.array(
    z.object({ roleId: snowflake, name: z.string().max(100), hexColor: z.string().max(7), position: z.int32() }),
  ),
  members: z.array(
    z.object({
      memberId: snowflake,
      username: z.string().max(100),
      displayName: z.string().max(100),
      bot: z.boolean(),
      avatar: z.string().nullable(),
      roles: z.array(snowflake),
      hoistRoleId: snowflake.nullable(),
    }),
  ),
  message: messageFields
    .partial()
    .extend({ id: snowflake, authorId: snowflake, createdAt: date, content: z.array(z.string()) }),
});

export function param<T>(schema: z.ZodType<T>, value: string): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new ApiError('Not a valid id.', 400);
  return parsed.data;
}
