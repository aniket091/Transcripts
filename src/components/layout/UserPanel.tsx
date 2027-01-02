import type { Session } from '@/lib/session';
import { avatarUrl } from '@/lib/discord';
import { LogOut } from 'lucide-react';
import { UserMenu } from './UserMenu';


export function UserPanel({ session }: { session: Session }) {
  return (
    <div className="user-panel">
      <UserMenu
        avatar={avatarUrl({ id: session.userId, avatar: session.avatar })}
        name={session.globalName ?? session.username}
        username={session.username}
      />
      <form action="/auth/logout" method="post">
        <button className="icon-button" type="submit" aria-label="Log out" title="Log out">
          <LogOut size={20} />
        </button>
      </form>
    </div>
  );
}
