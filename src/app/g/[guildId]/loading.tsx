export default function LoadingServer() {
  return (
    <div className="ticket">
      <header className="chat-header">
        <span className="skeleton skeleton-title" />
      </header>
      <div className="home" aria-busy="true">
        <div className="tiles">
          {[0, 1, 2].map((tile) => (
            <span key={tile} className="skeleton skeleton-tile" />
          ))}
        </div>
        <div className="skeleton-rows">
          {[0, 1, 2, 3].map((row) => (
            <span key={row} className="skeleton skeleton-row" />
          ))}
        </div>
        <span className="visually-hidden" role="status">
          Loading…
        </span>
      </div>
    </div>
  );
}
