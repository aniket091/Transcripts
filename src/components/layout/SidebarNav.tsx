'use client';

import { useSelectedLayoutSegment } from 'next/navigation';
import { ChartColumn, House } from 'lucide-react';
import Link from 'next/link';


export function SidebarNav({ guildId, staff }: { guildId: string; staff: boolean }) {
  const segment = useSelectedLayoutSegment();
  return (
    <nav className="sidebar-nav" aria-label="Server">
      <Link
        className={segment === null ? 'sidebar-link home-link active' : 'sidebar-link home-link'}
        href={`/g/${guildId}`}
        aria-current={segment === null ? 'page' : undefined}
      >
        <House size={18} />
        Home
      </Link>
      {staff && (
        <Link
          className={segment === 'insights' ? 'sidebar-link active' : 'sidebar-link'}
          href={`/g/${guildId}/insights`}
          aria-current={segment === 'insights' ? 'page' : undefined}
        >
          <ChartColumn size={18} />
          Insights
        </Link>
      )}
    </nav>
  );
}
