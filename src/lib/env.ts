import { z } from 'zod';


const schema = z.object({
  DATABASE_URL: z.url(),
  DISCORD_CLIENT_ID: z.string().min(1),
  DISCORD_CLIENT_SECRET: z.string().min(1),
  PUBLIC_URL: z.url().transform((url) => url.replace(/\/+$/, '')),
  SESSION_SECRET: z.string().min(32),
  BOT_TOKENS: z
    .string()
    .regex(
      /^\s*\d{17,20}=[^\s,=]{16,}(\s*,\s*\d{17,20}=[^\s,=]{16,})*\s*$/,
      'Use <bot user ID>=<token of 16+ characters>, with a comma between bots',
    )
    .transform((value) => value.split(',').map((pair) => pair.trim().split('=') as [string, string])),
  STORAGE_DIR: z.string().default('store'),
  DEV_LOGIN_USER_ID: z
    .string()
    .regex(/^\d{17,20}$/)
    .optional(),
});

type Env = z.output<typeof schema>;
let cached: Env | undefined;

export function env(): Env {
  if (cached) return cached;
  const values = Object.fromEntries(
    Object.entries(process.env).filter(([, value]) => value !== undefined && value.trim() !== ''),
  );
  const result = schema.safeParse(values);
  if (!result.success) throw new Error(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
  cached = result.data;
  return cached;
}

export const isDevelopment = process.env.NODE_ENV === 'development';
