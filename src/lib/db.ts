import { PrismaClient } from '@/generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { env } from './env';


const shared = globalThis as unknown as { prisma?: PrismaClient };

export function db(): PrismaClient {
  if (!shared.prisma) {
    const { DATABASE_URL } = env();
    const schema = new URL(DATABASE_URL).searchParams.get('schema') ?? 'public';
    shared.prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: DATABASE_URL }, { schema }) });
  }
  return shared.prisma;
}
