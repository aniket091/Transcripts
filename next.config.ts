import type { NextConfig } from 'next';

const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'no-referrer' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000' },
];

const config: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  agentRules: false,
  serverExternalPackages: ['@prisma/adapter-pg', 'pg'],
  outputFileTracingIncludes: { '/api/transcript-file': ['./src/app/globals.css'] },
  headers: async () => [{ source: '/:path*', headers: securityHeaders }],
};

export default config;
