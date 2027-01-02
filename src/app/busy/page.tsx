import { safeReturnTo } from '@/lib/session';


export const metadata = { title: 'Discord is busy' };

export default async function Busy({ searchParams }: { searchParams: Promise<{ returnTo?: string }> }) {
  const { returnTo } = await searchParams;
  return (
    <main className="center">
      <div className="card">
        <h1>Discord is busy</h1>
        <p>Discord asked this site to slow down. Try again in a few seconds.</p>
        <a className="discord-button" href={safeReturnTo(returnTo)}>
          Try again
        </a>
      </div>
    </main>
  );
}
