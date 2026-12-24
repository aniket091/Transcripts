import { defineConfig } from 'prisma/config';

try {
  process.loadEnvFile('.env.local');
} catch {}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env.DATABASE_URL ?? 'postgresql://build@localhost/build' },
});
