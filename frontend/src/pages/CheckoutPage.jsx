import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client';
import Countdown from '../components/Countdown';
import { EmptyState, ErrorBox, PageLoader, Spinner } from '../components/Feedback';
import Icon from '../components/Icon';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useApi } from '../hooks/useApi';
import { formatDate, formatMoney, formatTime, formatTimeOf } from '../utils/format';
import { formatPhone } from '../utils/phone';

// /checkout/SY7K2M9QXA → passenger names (+ optional email) for a held booking.
// The contact name and mobile number are NOT typed here: they come from the logged-in
// account, whose number was verified by OTP at login.
export default function CheckoutPage() {
  const { code } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const { data: booking, loading, error } = useApi(() => api.booking(code), [code]);

  const [names, setNames] = useState({});
  const [email, setEmail] = useState('');
  const [agree, setAgree] = useState(false);
  const [expired, setExpired] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});

  // Pre-fill: passenger 1 = the account holder; email from the account, if they gave one.
  useEffect(() => {
    if (!booking) return;
    setEmail(booking.contactEmail ?? '');
    setNames(Object.fromEntries(booking.seats.map((s, i) => [s.seatId, i === 0 ? user.fullName : ''])));
    if (new Date(`${booking.holdExpiresAt}Z`) < new Date()) setExpired(true);
  }, [booking]);

  const onExpire = useCallback(() => setExpired(true), []);

  if (loading) return <PageLoader />;
  if (error) return <div className="container section"><ErrorBox error={error} /></div>;
  if (booking.status === 'Confirmed') return <Navigate to={`/ticket/${code}`} replace />;

  if (expired || booking.status !== 'Pending') {
    return (
      <div className="container section narrow">
        <EmptyState icon="clock" title="Your seat hold has expired"
          action={<Link className="btn btn-primary" to={`/trip/${booking.tripId}`}>Choose seats again</Link>}>
          Seats are held for 10 minutes. They have been released, but you can select them again if they are still free.
        </EmptyState>
      </div>
    );
  }

  const validate = () => {
    const errs = {};
    booking.seats.forEach((s) => {
      if ((names[s.seatId] ?? '').trim().length < 2) errs[`p${s.seatId}`] = 'Enter the passenger’s full name.';
    });
    if (email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())) errs.contactEmail = 'Enter a valid email address, or leave it empty.';
    if (!agree) errs.agree = 'Please accept the terms to continue.';
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    setFormError(null);
    if (!validate()) return;
    setSaving(true);
    try {
      await api.confirmBooking(code, {
        contactEmail: email.trim() || null,
        passengers: booking.seats.map((s) => ({ seatId: s.seatId, name: names[s.seatId].trim() })),
      });
      toast.success('Booking confirmed! Your e-ticket is ready.');
      navigate(`/ticket/${code}?new=1`, { replace: true });
    } catch (err) {
      setFormError(err);
      if (err.status === 409) setExpired(true);
    } finally {
      setSaving(false);
    }
  };

  const changeSeats = async () => {
    await api.releaseHold(code).catch(() => {});
    navigate(`/trip/${booking.tripId}`);
  };

  return (
    <div className="container checkout-page">
      <ol className="progress-steps" aria-label="Booking progress">
        <li className="done"><Icon name="check" size={16} /> Seats</li>
        <li className="current">Passenger details</li>
        <li>E-ticket</li>
      </ol>

      <div className="booking-layout">
        <form className="checkout-form" onSubmit={submit} noValidate>
          <section className="card">
            <div className="card-head">
              <h2>Passenger details</h2>
              <Countdown until={booking.holdExpiresAt} onExpire={onExpire} />
            </div>
            {booking.seats.map((s, i) => (
              <div key={s.seatId} className={`field passenger-row ${fieldErrors[`p${s.seatId}`] ? 'has-error' : ''}`}>
                <label htmlFor={`p-${s.seatId}`}>
                  Passenger {i + 1} <span className="chip chip-active">Seat {s.seatLabel}</span>
                </label>
                <input id={`p-${s.seatId}`} placeholder="Full name" autoComplete={i === 0 ? 'name' : 'off'}
                  value={names[s.seatId] ?? ''} onChange={(e) => setNames({ ...names, [s.seatId]: e.target.value })} />
                {fieldErrors[`p${s.seatId}`] && <span className="field-error">{fieldErrors[`p${s.seatId}`]}</span>}
              </div>
            ))}
          </section>

          <section className="card">
            <h2>Contact details</h2>
            <div className="contact-verified">
              <Icon name="shield" size={22} />
              <div>
                <strong>{user.fullName}</strong>
                <span>+977 {formatPhone(user.phone)} <span className="badge badge-success">Verified</span></span>
              </div>
            </div>
            <p className="muted small">Your ticket is linked to this mobile number. Show the ticket code at the counter or on the bus.</p>
            <div className={`field ${fieldErrors.contactEmail ? 'has-error' : ''}`}>
              <label htmlFor="c-email">Email for e-ticket (optional)</label>
              <input id="c-email" type="email" autoComplete="email" placeholder="you@example.com"
                value={email} onChange={(e) => setEmail(e.target.value)} />
              {fieldErrors.contactEmail && <span className="field-error">{fieldErrors.contactEmail}</span>}
            </div>
          </section>

          <section className="card">
            <h2>Payment</h2>
            <div className="pay-options">
              <label className="pay-option active">
                <input type="radio" name="pay" defaultChecked />
                <Icon name="money" size={22} />
                <span>
                  <strong>Pay at counter / when boarding</strong>
                  <small>Reserve now and pay cash to the operator before the bus leaves.</small>
                </span>
              </label>
              <div className="pay-option disabled" aria-disabled="true">
                <Icon name="wallet" size={22} />
                <span>
                  <strong>eSewa · Khalti · Mobile banking</strong>
                  <small>Online payment is coming soon.</small>
                </span>
                <span className="badge badge-info">Soon</span>
              </div>
            </div>

            <label className={`check agree ${fieldErrors.agree ? 'has-error' : ''}`}>
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
              <span>
                I agree to the <Link to="/terms" target="_blank">terms and conditions</Link> and the{' '}
                <Link to="/terms#cancellation" target="_blank">cancellation policy</Link>.
              </span>
            </label>
            {fieldErrors.agree && <span className="field-error">{fieldErrors.agree}</span>}

            <ErrorBox error={formError} />
            <div className="form-actions">
              <button type="button" className="btn btn-ghost" onClick={changeSeats}>
                <Icon name="chevron-left" size={18} /> Change seats
              </button>
              <button type="submit" className="btn btn-primary btn-lg" disabled={saving}>
                {saving && <Spinner />} Confirm booking · {formatMoney(booking.totalAmount)}
              </button>
            </div>
          </section>
        </form>

        <aside className="booking-side">
          <section className="card journey-card">
            <h2 className="card-title"><Icon name="bus" size={18} /> Your journey</h2>
            <div className="journey-route">
              <strong>{booking.fromCity}</strong>
              <Icon name="arrow-right" size={18} />
              <strong>{booking.toCity}</strong>
            </div>
            <p className="muted">{formatDate(booking.travelDate)}</p>
            <ul className="journey-points">
              <li>
                <span className="dot" />
                <div><strong>{formatTimeOf(booking.boardingTime)}</strong> {booking.boardingPoint}<small>Boarding</small></div>
              </li>
              <li>
                <span className="dot end" />
                <div><strong>{formatTimeOf(booking.droppingTime)}</strong> {booking.droppingPoint}<small>Dropping</small></div>
              </li>
            </ul>
            <div className="journey-bus">
              <strong>{booking.operatorName}</strong>
              <span>{booking.busType} · {booking.busNumber} · Departs {formatTime(booking.departureTime)}</span>
            </div>
            <dl className="price-rows">
              <div><dt>Seats</dt><dd>{booking.seats.map((s) => s.seatLabel).join(', ')}</dd></div>
              <div><dt>{booking.seats.length} × {formatMoney(booking.seats[0]?.fare)}</dt><dd>{formatMoney(booking.totalAmount)}</dd></div>
              <div className="total"><dt>Total</dt><dd>{formatMoney(booking.totalAmount)}</dd></div>
            </dl>
          </section>
        </aside>
      </div>
    </div>
  );
}
