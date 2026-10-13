import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import CancelDialog from '../components/CancelDialog';
import { ErrorBox, PageLoader } from '../components/Feedback';
import Icon from '../components/Icon';
import TicketView from '../components/TicketView';
import { useToast } from '../context/ToastContext';
import { useApi } from '../hooks/useApi';
import { addDaysISO, todayISO } from '../utils/format';

// /ticket/SY7K2M9QXA → the e-ticket, with Print and Cancel buttons.
export default function TicketPage() {
  const { code } = useParams();
  const [params] = useSearchParams();
  const toast = useToast();
  const { data: booking, loading, error, setData } = useApi(() => api.booking(code), [code]);
  const [cancelling, setCancelling] = useState(false);

  if (loading) return <PageLoader />;
  if (error) return <div className="container section"><ErrorBox error={error} /></div>;

  const isNew = params.get('new') === '1' && booking.status === 'Confirmed';

  const cancel = async (reason) => {
    const updated = await api.cancelBooking(code, reason);
    setData(updated);
    setCancelling(false);
    toast.success('Your ticket has been cancelled.');
  };

  return (
    <div className="container ticket-page">
      {isNew && (
        <div className="success-banner no-print">
          <span className="success-icon"><Icon name="check" size={28} strokeWidth={2.5} /></span>
          <div>
            <h1>Booking confirmed!</h1>
            <p>Your seats are reserved. Save your ticket code <strong>{booking.ticketCode}</strong>. You’ll need it to board.</p>
          </div>
        </div>
      )}

      <div className="ticket-actions no-print">
        <Link to="/my-bookings" className="btn btn-ghost"><Icon name="chevron-left" size={18} /> My bookings</Link>
        <div className="spacer" />
        <button className="btn btn-outline" onClick={() => window.print()}><Icon name="printer" size={18} /> Print / Save PDF</button>
        {booking.canCancel && (
          <button className="btn btn-danger-outline" onClick={() => setCancelling(true)}><Icon name="x" size={18} /> Cancel ticket</button>
        )}
      </div>

      <TicketView booking={booking} />

      {booking.status === 'Confirmed' && (
        <div className="return-trip no-print">
          <Icon name="refresh" size={20} />
          <span>Need a ride back from {booking.toCity}?</span>
          <Link className="btn btn-outline btn-sm"
            to={`/search?from=${booking.toCityId}&to=${booking.fromCityId}&date=${addDaysISO(booking.travelDate > todayISO() ? booking.travelDate : todayISO(), 1)}`}>
            Book return trip
          </Link>
        </div>
      )}

      {cancelling && <CancelDialog ticketCode={booking.ticketCode} onClose={() => setCancelling(false)} onConfirm={cancel} />}
    </div>
  );
}
