import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { EmptyState, ErrorBox, StatusBadge } from '../components/Feedback';
import Icon from '../components/Icon';
import { useApi } from '../hooks/useApi';
import { formatDate, formatMoney, formatTime } from '../utils/format';

const TABS = [
  { key: 'upcoming', label: 'Upcoming', test: (b) => b.status === 'Confirmed' && b.isUpcoming },
  { key: 'past', label: 'Completed', test: (b) => b.status === 'Confirmed' && !b.isUpcoming },
  { key: 'cancelled', label: 'Cancelled', test: (b) => b.status === 'Cancelled' },
];

// /my-bookings → the logged-in user's tickets in three tabs.
export default function MyBookingsPage() {
  const { data, loading, error, reload } = useApi(() => api.myBookings());
  const [tab, setTab] = useState('upcoming');

  const current = TABS.find((t) => t.key === tab);
  // Upcoming trips: soonest first. Others: most recent first (the API's order).
  const list = (data ?? []).filter(current.test);
  if (tab === 'upcoming') list.reverse();

  return (
    <div className="container page">
      <div className="page-head">
        <h1>My bookings</h1>
        <Link to="/" className="btn btn-primary"><Icon name="plus" size={18} /> Book a new trip</Link>
      </div>

      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.key} role="tab" aria-selected={tab === t.key} className={`tab ${tab === t.key ? 'active' : ''}`}
            onClick={() => setTab(t.key)}>
            {t.label} <span className="tab-count">{(data ?? []).filter(t.test).length}</span>
          </button>
        ))}
      </div>

      <ErrorBox error={error} onRetry={reload} />
      {loading && Array.from({ length: 3 }).map((_, i) => <div key={i} className="booking-card skeleton" />)}

      {!loading && data && list.length === 0 && (
        <EmptyState icon="ticket" title={`No ${current.label.toLowerCase()} trips`}
          action={tab === 'upcoming' && <Link to="/" className="btn btn-primary">Search buses</Link>}>
          {tab === 'upcoming' ? 'When you book a bus, your ticket will appear here.' : 'Nothing to show yet.'}
        </EmptyState>
      )}

      <div className="booking-list">
        {list.map((b) => (
          <Link key={b.id} to={`/ticket/${b.ticketCode}`} className="booking-card">
            <div className="booking-date">
              <strong>{formatDate(b.travelDate, { weekday: undefined, year: undefined, month: 'short' }).split(' ')[0]}</strong>
              <span>{formatDate(b.travelDate, { weekday: undefined, day: undefined, year: undefined })}</span>
            </div>
            <div className="booking-info">
              <h3>{b.fromCity} <Icon name="arrow-right" size={16} /> {b.toCity}</h3>
              <p className="muted">
                {formatDate(b.travelDate)} · {formatTime(b.departureTime)} · {b.operatorName} ({b.busType})
              </p>
              <p className="small">
                Seats <strong>{b.seatLabels.join(', ')}</strong> · Ticket <strong>{b.ticketCode}</strong>
              </p>
            </div>
            <div className="booking-right">
              <strong>{formatMoney(b.totalAmount)}</strong>
              <div className="badges">
                <StatusBadge status={b.status} />
                {b.status === 'Confirmed' && <StatusBadge status={b.paymentStatus} />}
              </div>
              <span className="link-like">View ticket <Icon name="chevron-right" size={16} /></span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
