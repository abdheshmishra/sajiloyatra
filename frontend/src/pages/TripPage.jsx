import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client';
import { ErrorBox, PageLoader, Rating, Spinner } from '../components/Feedback';
import Icon, { amenityIcon } from '../components/Icon';
import SeatMap from '../components/SeatMap';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useApi } from '../hooks/useApi';
import { formatDate, formatDuration, formatMoney, formatTime, formatTimeOf } from '../utils/format';

// The selection is saved in sessionStorage, so it survives the trip to the login page.
const storageKey = (tripId) => `sy_selection_${tripId}`;

// /trip/15 → choose seats, boarding point and dropping point, then Continue.
export default function TripPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();
  const { data, loading, error, reload } = useApi(() => api.trip(id), [id]);

  const saved = JSON.parse(sessionStorage.getItem(storageKey(id)) ?? 'null');
  const [selected, setSelected] = useState(saved?.seatIds ?? []);
  const [boardingId, setBoardingId] = useState(saved?.boardingId ?? null);
  const [droppingId, setDroppingId] = useState(saved?.droppingId ?? null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  // Once the trip loads: drop saved seats that are no longer free, and pre-select
  // the first boarding point and the last dropping point (the most common choice).
  useEffect(() => {
    if (!data) return;
    const free = new Set(data.seats.filter((s) => s.status === 'Available').map((s) => s.id));
    setSelected((ids) => ids.filter((sid) => free.has(sid)));
    setBoardingId((b) => (data.boardingStops.some((s) => s.id === b) ? b : data.boardingStops[0]?.id ?? null));
    setDroppingId((d) => (data.droppingStops.some((s) => s.id === d) ? d : data.droppingStops.at(-1)?.id ?? null));
  }, [data]);

  useEffect(() => {
    sessionStorage.setItem(storageKey(id), JSON.stringify({ seatIds: selected, boardingId, droppingId }));
  }, [id, selected, boardingId, droppingId]);

  if (loading) return <PageLoader label="Loading seats…" />;
  if (error) return <div className="container section"><ErrorBox error={error} onRetry={reload} /></div>;

  const { trip, seats, boardingStops, droppingStops, maxSeatsPerBooking } = data;
  const seatLabels = seats.filter((s) => selected.includes(s.id)).map((s) => s.label);
  const total = trip.fare * selected.length;

  const toggleSeat = (seat) => {
    setSubmitError(null);
    if (selected.includes(seat.id)) {
      setSelected(selected.filter((x) => x !== seat.id));
    } else if (selected.length >= maxSeatsPerBooking) {
      toast.info(`You can book up to ${maxSeatsPerBooking} seats at a time.`);
    } else {
      setSelected([...selected, seat.id]);
    }
  };

  const proceed = async () => {
    if (!user) {
      toast.info('Please log in to continue. Your seats are saved.');
      navigate('/login', { state: { from: `/trip/${id}` } });
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const booking = await api.createHold({
        tripId: trip.tripId, seatIds: selected, boardingStopId: boardingId, droppingStopId: droppingId,
      });
      sessionStorage.removeItem(storageKey(id));
      navigate(`/checkout/${booking.ticketCode}`);
    } catch (err) {
      setSubmitError(err);
      if (err.status === 409) reload(); // someone took a seat: refresh the map
    } finally {
      setSubmitting(false);
    }
  };

  const canContinue = selected.length > 0 && boardingId && droppingId && !submitting;

  return (
    <div className="trip-page">
      <section className="trip-header">
        <div className="container trip-header-inner">
          <div>
            <button type="button" className="back-link" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))}>
              <Icon name="chevron-left" size={18} /> Back to results
            </button>
            <h1>{trip.fromCity} <Icon name="arrow-right" size={20} /> {trip.toCity}</h1>
            <p>
              {formatDate(trip.travelDate)} · {formatTime(trip.departureTime)} – {formatTimeOf(trip.arrivalAt)} · {formatDuration(trip.durationMinutes)}
            </p>
          </div>
          <div className="trip-header-bus">
            <strong>{trip.operatorName}</strong>
            <span>
              <Rating value={trip.operatorRating} /> <span className="bus-type">{trip.busType}</span> {trip.busNumber}
            </span>
          </div>
        </div>
      </section>

      <div className="container booking-layout">
        <section className="card seat-card">
          <div className="card-head">
            <h2>Select your seats</h2>
            <span className="muted">{trip.availableSeats} of {trip.totalSeats} available · {formatMoney(trip.fare)} per seat</span>
          </div>
          <SeatMap seats={seats} selectedIds={selected} onToggle={toggleSeat} fare={trip.fare} />
          <ul className="amenities center">
            {trip.amenities.map((a) => <li key={a}><Icon name={amenityIcon(a)} size={15} /> {a}</li>)}
          </ul>
        </section>

        <aside className="booking-side">
          <section className="card">
            <h2 className="card-title"><Icon name="pin" size={18} /> Boarding point</h2>
            <div className="stop-list" role="radiogroup" aria-label="Boarding point">
              {boardingStops.map((s) => (
                <label key={s.id} className={`stop-option ${boardingId === s.id ? 'active' : ''}`}>
                  <input type="radio" name="boarding" checked={boardingId === s.id} onChange={() => setBoardingId(s.id)} />
                  <span className="stop-time">{formatTimeOf(s.time)}</span>
                  <span className="stop-name">{s.name}</span>
                </label>
              ))}
            </div>
          </section>

          <section className="card">
            <h2 className="card-title"><Icon name="pin" size={18} /> Dropping point</h2>
            <div className="stop-list" role="radiogroup" aria-label="Dropping point">
              {droppingStops.map((s) => (
                <label key={s.id} className={`stop-option ${droppingId === s.id ? 'active' : ''}`}>
                  <input type="radio" name="dropping" checked={droppingId === s.id} onChange={() => setDroppingId(s.id)} />
                  <span className="stop-time">{formatTimeOf(s.time)}</span>
                  <span className="stop-name">{s.name}</span>
                </label>
              ))}
            </div>
          </section>

          <section className="card summary-card">
            <h2 className="card-title"><Icon name="ticket" size={18} /> Booking summary</h2>
            {selected.length === 0 ? (
              <p className="muted">Tap a seat on the map to select it.</p>
            ) : (
              <>
                <div className="seat-chips">
                  {seatLabels.map((l) => <span key={l} className="chip chip-active">{l}</span>)}
                </div>
                <dl className="price-rows">
                  <div><dt>{selected.length} × {formatMoney(trip.fare)}</dt><dd>{formatMoney(total)}</dd></div>
                  <div className="total"><dt>Total</dt><dd>{formatMoney(total)}</dd></div>
                </dl>
              </>
            )}
            <ErrorBox error={submitError} />
            <button className="btn btn-primary btn-lg btn-block" disabled={!canContinue} onClick={proceed}>
              {submitting ? <Spinner /> : null}
              {selected.length ? `Continue with ${selected.length} seat${selected.length > 1 ? 's' : ''}` : 'Select seats to continue'}
            </button>
            <p className="tiny muted center">Seats are held for 10 minutes while you enter details.</p>
          </section>
        </aside>
      </div>

      {/* Sticky bar on phones, so the button is always reachable */}
      {selected.length > 0 && (
        <div className="mobile-cta">
          <div>
            <strong>{formatMoney(total)}</strong>
            <span>{seatLabels.join(', ')}</span>
          </div>
          <button className="btn btn-primary" disabled={!canContinue} onClick={proceed}>Continue</button>
        </div>
      )}
    </div>
  );
}
