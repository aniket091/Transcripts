import Link from 'next/link';


export default function NotFound() {
  return (
    <main className="center">
      <div className="card">
        <h1>Nothing here</h1>
        <p>This ticket doesn&apos;t exist, or you can&apos;t see it with this Discord account.</p>
        <Link className="discord-button" href="/dashboard">
          Go to your tickets
        </Link>
      </div>
    </main>
  );
}
