import { formatDate, formatDuration, formatMoney, formatTime, formatTimeOf, formatTimestamp } from '../utils/format';
import { StatusBadge } from './Feedback';
import Icon from './Icon';
import Logo from './Logo';

// The e-ticket. Used on the ticket page, the "Print ticket" page and in the admin panel.
// It is also what gets printed (see print.css): headers and buttons are hidden on paper.
export default function TicketView({ booking }) {
  const b = booking;
  const duration = Math.round((new Date(b.arrivalAt) - new Date(`${b.travelDate}T${b.departureTime}`)) / 60000);

  return (
    <article className={`ticket ${b.status === 'Cancelled' ? 'ticket-cancelled' : ''}`}>
      <header className="ticket-head">
        <Logo />
        <div className="ticket-code">
          <span>Ticket code</span>
          <strong>{b.ticketCode}</strong>
        </div>
      </header>

      <div className="ticket-status">
        <StatusBadge status={b.status} />
        <StatusBadge status={b.paymentStatus} />
        <span className="muted small">Booked {formatTimestamp(b.createdAt)}</span>
      </div>

      <section className="ticket-journey">
        <div>
          <span className="label">From</span>
          <strong className="city">{b.fromCity}</strong>
          <span>{formatTime(b.departureTime)}</span>
        </div>
        <div className="ticket-mid">
          <Icon name="bus" size={22} />
          <span>{formatDuration(duration)}</span>
        </div>
        <div className="right">
          <span className="label">To</span>
          <strong className="city">{b.toCity}</strong>
          <span>{formatTimeOf(b.arrivalAt)}</span>
        </div>
      </section>

      <section className="ticket-grid">
        <div><span className="label">Travel date</span><strong>{formatDate(b.travelDate)}</strong></div>
        <div><span className="label">Boarding</span><strong>{b.boardingPoint}</strong><small>{formatTimeOf(b.boardingTime)}</small></div>
        <div><span className="label">Dropping</span><strong>{b.droppingPoint}</strong><small>{formatTimeOf(b.droppingTime)}</small></div>
        <div><span className="label">Operator</span><strong>{b.operatorName}</strong><small>{b.operatorPhone}</small></div>
        <div><span className="label">Bus</span><strong>{b.busNumber}</strong><small>{b.busType}</small></div>
        <div><span className="label">Contact</span><strong>{b.contactName}</strong><small>{b.contactPhone}</small></div>
      </section>

      <table className="ticket-table">
        <thead>
          <tr><th>Seat</th><th>Passenger</th><th className="num">Fare</th></tr>
        </thead>
        <tbody>
          {b.seats.map((s) => (
            <tr key={s.seatId}><td><strong>{s.seatLabel}</strong></td><td>{s.passengerName || '—'}</td><td className="num">{formatMoney(s.fare)}</td></tr>
          ))}
        </tbody>
        <tfoot>
          <tr><td colSpan={2}>Total {b.paymentStatus === 'Unpaid' ? '(pay at counter)' : ''}</td><td className="num">{formatMoney(b.totalAmount)}</td></tr>
        </tfoot>
      </table>

      {b.status === 'Cancelled' ? (
        <p className="ticket-note danger">
          <Icon name="alert" size={16} /> Cancelled on {formatTimestamp(b.cancelledAt)}{b.cancelReason ? ` · ${b.cancelReason}` : ''}.
          {b.paymentStatus === 'Refunded' && ' Your refund will be processed by the operator.'}
        </p>
      ) : (
        <ul className="ticket-notes">
          <li>Please reach your boarding point at least 15 minutes before departure.</li>
          <li>Show this e-ticket or tell the conductor your ticket code. Carry a valid photo ID.</li>
          {b.paymentStatus === 'Unpaid' && <li>Pay {formatMoney(b.totalAmount)} in cash at the counter or to the conductor before departure.</li>}
          <li>Cancellations are allowed online up to 2 hours before departure.</li>
        </ul>
      )}

      <footer className="ticket-foot">
        <span>SajiloYatra · 01-5970000 · support@sajiloyatra.com</span>
      </footer>
    </article>
  );
}
