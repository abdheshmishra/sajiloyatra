import { useState } from 'react';
import { api } from '../api/client';
import { ErrorBox, Spinner } from '../components/Feedback';
import Icon from '../components/Icon';
import TicketView from '../components/TicketView';

// /print-ticket → find a ticket with its code + mobile number (no login needed).
export default function PrintTicketPage() {
  const [code, setCode] = useState('');
  const [phone, setPhone] = useState('');
  const [booking, setBooking] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setBooking(null);
    try {
      setBooking(await api.lookupBooking(code.trim().toUpperCase(), phone.trim()));
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container page">
      <div className="lookup-hero no-print">
        <span className="lookup-icon"><Icon name="printer" size={28} /></span>
        <h1>Print or find your ticket</h1>
        <p className="muted">Enter the ticket code from your booking and the mobile number used to book.</p>
        <form className="lookup-form" onSubmit={submit}>
          <div className="field">
            <label htmlFor="lk-code">Ticket code</label>
            <input id="lk-code" placeholder="e.g. SY7K2M9QXA" required value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())} />
          </div>
          <div className="field">
            <label htmlFor="lk-phone">Mobile number</label>
            <input id="lk-phone" inputMode="numeric" maxLength={10} placeholder="98XXXXXXXX" required value={phone}
              onChange={(e) => setPhone(e.target.value)} />
          </div>
          <button className="btn btn-primary btn-lg" disabled={busy}>{busy ? <Spinner /> : <Icon name="search" size={18} />} Find ticket</button>
        </form>
        <ErrorBox error={error} />
      </div>

      {booking && (
        <div className="ticket-page">
          <div className="ticket-actions no-print">
            <div className="spacer" />
            <button className="btn btn-outline" onClick={() => window.print()}><Icon name="printer" size={18} /> Print / Save PDF</button>
          </div>
          <TicketView booking={booking} />
        </div>
      )}
    </div>
  );
}
