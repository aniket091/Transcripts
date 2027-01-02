import { guildIconUrl } from '@/lib/discord';
import type { GuildDTO } from '@/lib/types';
import { initials } from '@/lib/names';


export function ServerIcon({ guild, size }: { guild: GuildDTO; size: number }) {
  const icon = guildIconUrl(guild, size > 48 ? 128 : 96);
  return icon ? <img src={icon} alt="" width={size} height={size} /> : <>{initials(guild.name)}</>;
}
