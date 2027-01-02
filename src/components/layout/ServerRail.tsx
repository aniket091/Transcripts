import type { GuildDTO } from '@/lib/types';
import { ServerIcon } from './ServerIcon';
import Link from 'next/link';


export function ServerRail({ guilds, activeId }: { guilds: GuildDTO[]; activeId: string }) {
  return (
    <nav className="rail" aria-label="Servers">
      {guilds.map((guild) => {
        const active = guild.id === activeId;
        return (
          <div key={guild.id} className={active ? 'rail-wrap active' : 'rail-wrap'}>
            <span className="rail-pill" />
            <Link
              href={`/g/${guild.id}`}
              className={active ? 'rail-item active' : 'rail-item'}
              title={guild.name}
              aria-current={active ? 'page' : undefined}
            >
              <ServerIcon guild={guild} size={48} />
            </Link>
          </div>
        );
      })}
    </nav>
  );
}
