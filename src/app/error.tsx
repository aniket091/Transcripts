'use client';

export default function Failure({ retry }: { retry: () => void }) {
  return (
    <main className="center">
      <div className="card">
        <h1>Something went wrong</h1>
        <p>The page couldn&apos;t be loaded. Try again in a moment.</p>
        <button className="discord-button" onClick={retry}>
          Try again
        </button>
      </div>
    </main>
  );
}
