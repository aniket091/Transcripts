import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';


export function TopBar({ Icon, title, back }: { Icon: LucideIcon; title: ReactNode; back?: ReactNode }) {
  return (
    <header className="chat-header">
      {back}
      <Icon size={20} className="channel-icon" />
      {title}
    </header>
  );
}
