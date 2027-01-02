import { HashIcon } from '@/components/ui/icons';


export default function LoadingTicket() {
  return (
    <section className="ticket" aria-busy="true" aria-label="Loading the ticket">
      <header className="chat-header">
        <HashIcon className="channel-icon" />
        <span className="skeleton skeleton-title" />
      </header>
      <div className="messages skeleton-messages">
        {[72, 48, 88, 60, 36].map((width, i) => (
          <div key={i} className="skeleton-message">
            <span className="skeleton skeleton-avatar" />
            <div>
              <span className="skeleton skeleton-name" />
              <span className="skeleton skeleton-line" style={{ width: `${width}%` }} />
            </div>
          </div>
        ))}
      </div>
      <span className="visually-hidden" role="status">
        Loading the ticket…
      </span>
    </section>
  );
}
