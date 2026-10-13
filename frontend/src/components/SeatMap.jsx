import Icon from './Icon';

// Draws the bus from above: driver at the front, then rows of seats.
// The API sends each seat's Row and Column (0–4, column 2 is the aisle), so the same
// component draws 2x2 Deluxe, 2x1 Sofa and Hiace layouts.
export default function SeatMap({ seats, selectedIds, onToggle, fare }) {
  const rows = Math.max(...seats.map((s) => s.row)) + 1;
  const byPosition = new Map(seats.map((s) => [`${s.row}-${s.column}`, s]));

  return (
    <div className="seat-map">
      <div className="bus-shell">
        <div className="bus-front">
          <span className="door">Door</span>
          <span className="driver" title="Driver"><Icon name="steering" size={26} /></span>
        </div>
        <div className="seat-grid" style={{ gridTemplateRows: `repeat(${rows}, auto)` }}>
          {Array.from({ length: rows }).flatMap((_, row) =>
            [0, 1, 2, 3, 4].map((col) => {
              const seat = byPosition.get(`${row}-${col}`);
              if (!seat) return <span key={`${row}-${col}`} className={col === 2 ? 'aisle' : 'no-seat'} />;

              const selected = selectedIds.includes(seat.id);
              const status = selected ? 'selected' : seat.status.toLowerCase();
              const disabled = seat.status !== 'Available';
              return (
                <button
                  key={seat.id}
                  type="button"
                  className={`seat seat-${status}`}
                  disabled={disabled}
                  aria-pressed={selected}
                  aria-label={`Seat ${seat.label}, ${disabled ? (seat.status === 'Held' ? 'being booked' : 'booked') : selected ? 'selected' : 'available'}`}
                  title={disabled ? `${seat.label}: ${seat.status === 'Held' ? 'being booked by someone' : 'booked'}` : `${seat.label} · Rs. ${fare}`}
                  onClick={() => onToggle(seat)}
                >
                  <span className="seat-label">{seat.label}</span>
                </button>
              );
            }),
          )}
        </div>
      </div>

      <ul className="seat-legend">
        <li><span className="seat seat-available mini" /> Available</li>
        <li><span className="seat seat-selected mini" /> Your seat</li>
        <li><span className="seat seat-booked mini" /> Booked</li>
        <li><span className="seat seat-held mini" /> Being booked</li>
      </ul>
    </div>
  );
}
