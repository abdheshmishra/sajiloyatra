import { useState } from 'react';
import { Link } from 'react-router-dom';
import { dayOffset, formatDuration, formatMoney, formatTime, formatTimeOf } from '../utils/format';
import { Rating } from './Feedback';
import Icon, { amenityIcon } from './Icon';

// One bus in the search results: operator, times, fare, seats left and a "View seats" button.
export default function TripCard({ trip }) {
  const [showStops, setShowStops] = useState(false);
  const plusDays = dayOffset(trip.travelDate, trip.arrivalAt);
  const fewSeats = trip.availableSeats > 0 && trip.availableSeats <= 8;
  const soldOut = trip.availableSeats === 0;

  return (
    <article className={`trip-card ${soldOut ? 'sold-out' : ''}`}>
      <div className="trip-main">
        <div className="trip-operator">
          <h3>{trip.operatorName}</h3>
          <div className="trip-badges">
            <Rating value={trip.operatorRating} />
            <span className={`bus-type bus-type-${trip.busType.toLowerCase()}`}>{trip.busType}</span>
          </div>
          <span className="muted small">{trip.busNumber}</span>
        </div>

        <div className="trip-timeline">
          <div className="trip-time">
            <strong>{formatTime(trip.departureTime)}</strong>
            <span>{trip.boardingPoints[0]}</span>
          </div>
          <div className="trip-duration">
            <span>{formatDuration(trip.durationMinutes)}</span>
            <div className="trip-line" aria-hidden="true"><Icon name="bus" size={16} /></div>
            <span>{trip.distanceKm} km</span>
          </div>
          <div className="trip-time end">
            <strong>
              {formatTimeOf(trip.arrivalAt)}
              {plusDays > 0 && <sup className="plus-day" title="Arrives next day">+{plusDays}</sup>}
            </strong>
            <span>{trip.droppingPoints.at(-1)}</span>
          </div>
        </div>

        <div className="trip-price">
          <strong>{formatMoney(trip.fare)}</strong>
          <span className="muted small">per seat</span>
          <span className={`seats-left ${fewSeats ? 'few' : ''} ${soldOut ? 'none' : ''}`}>
            {soldOut ? 'Sold out' : `${trip.availableSeats} seats left`}
          </span>
          {soldOut ? (
            <button className="btn btn-primary" disabled>Sold out</button>
          ) : (
            <Link to={`/trip/${trip.tripId}`} className="btn btn-primary">View seats</Link>
          )}
        </div>
      </div>

      <div className="trip-foot">
        <ul className="amenities" aria-label="Amenities">
          {trip.amenities.map((a) => (
            <li key={a} title={a}><Icon name={amenityIcon(a)} size={15} /> {a}</li>
          ))}
        </ul>
        <button className="link-btn" onClick={() => setShowStops((s) => !s)} aria-expanded={showStops}>
          Boarding &amp; dropping points <Icon name="chevron-down" size={16} className={showStops ? 'rot' : ''} />
        </button>
      </div>

      {showStops && (
        <div className="trip-stops">
          <div>
            <h4>Boarding points</h4>
            <ul>{trip.boardingPoints.map((p) => <li key={p}><Icon name="pin" size={14} /> {p}</li>)}</ul>
          </div>
          <div>
            <h4>Dropping points</h4>
            <ul>{trip.droppingPoints.map((p) => <li key={p}><Icon name="pin" size={14} /> {p}</li>)}</ul>
          </div>
        </div>
      )}
    </article>
  );
}
