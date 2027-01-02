import './globals.css';
import './fonts.css';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { headers } from 'next/headers';


export const metadata: Metadata = {
  title: { default: 'Ticket Transcripts', template: '%s · Ticket Transcripts' },
  description: 'Read your Discord tickets, server by server.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: '#1e1f22', width: 'device-width', initialScale: 1 };

export default async function RootLayout({ children }: { children: ReactNode }) {
  await headers();
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
