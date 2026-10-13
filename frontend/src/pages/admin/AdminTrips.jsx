import { useState } from 'react';
import { api } from '../../api/client';
import { EmptyState, ErrorBox, PageLoader, Spinner } from '../../components/Feedback';
import Icon from '../../components/Icon';
import Modal from '../../components/Modal';
import { useToast } from '../../context/ToastContext';
import { useApi } from '../../hooks/useApi';
import { addDaysISO, formatDate, formatMoney, formatTime, todayISO } from '../../utils/format';

// Daily departures: see seats sold per trip, change fare/time, stop sales, schedule new trips.
export default function AdminTrips() {
  const toast = useToast();
  const [date, setDate] = useState(todayISO());
  const [routeId, setRouteId] = useState('');
  const [editing, setEditing] = useState(null);
  const [scheduling, setScheduling] = useState(false);

  const routes = useApi(() => api.admin.routes());
  const { data, loading, error, reload } = useApi(() => api.admin.trips({ date, routeId }), [date, routeId]);

  const remove = async (trip) => {
    if (!window.confirm(`Delete the ${formatTime(trip.departureTime)} ${trip.fromCity} → ${trip.toCity} trip?`)) return;
    try {
      await api.admin.deleteTrip(trip.id);
      toast.success('Trip deleted.');
      reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const totals = (data ?? []).reduce((acc, t) => ({ sold: acc.sold + t.seatsSold, seats: acc.seats + t.totalSeats, revenue: acc.revenue + t.revenue }), { sold: 0, seats: 0, revenue: 0 });

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Trips & schedule</h1>
          <p className="muted">{formatDate(date)} · {totals.sold}/{totals.seats} seats sold · {formatMoney(totals.revenue)}</p>
        </div>
        <button className="btn btn-primary" onClick={() => setScheduling(true)}><Icon name="plus" size={18} /> Schedule trips</button>
      </div>

      <div className="toolbar">
        <button className="btn btn-outline btn-sm" onClick={() => setDate(addDaysISO(date, -1))} aria-label="Previous day"><Icon name="chevron-left" size={16} /></button>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Date" />
        <button className="btn btn-outline btn-sm" onClick={() => setDate(addDaysISO(date, 1))} aria-label="Next day"><Icon name="chevron-right" size={16} /></button>
        <select value={routeId} onChange={(e) => setRouteId(e.target.value)} aria-label="Route" className="grow">
          <option value="">All routes</option>
          {routes.data?.map((r) => <option key={r.id} value={r.id}>{r.fromCity} → {r.toCity}</option>)}
        </select>
      </div>

      <ErrorBox error={error} onRetry={reload} />
      <div className="table-wrap card flush">
        <table className="table">
          <thead>
            <tr><th>Departure</th><th>Route</th><th>Bus</th><th className="num">Fare</th><th>Seats sold</th><th className="num">Revenue</th><th>Sales</th><th /></tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={8}><PageLoader /></td></tr>}
            {!loading && data?.map((t) => {
              const pct = Math.round((t.seatsSold / t.totalSeats) * 100);
              return (
                <tr key={t.id}>
                  <td><strong>{formatTime(t.departureTime)}</strong></td>
                  <td>{t.fromCity} → {t.toCity}</td>
                  <td>{t.busNumber}<span className="sub">{t.operatorName} · {t.busType}</span></td>
                  <td className="num">{formatMoney(t.fare)}</td>
                  <td>
                    <div className="occupancy" title={`${pct}% full`}>
                      <div className="occupancy-bar"><span style={{ width: `${pct}%` }} /></div>
                      <span>{t.seatsSold}/{t.totalSeats}</span>
                    </div>
                  </td>
                  <td className="num">{formatMoney(t.revenue)}</td>
                  <td><span className={`badge ${t.isActive ? 'badge-success' : 'badge-muted'}`}>{t.isActive ? 'On sale' : 'Stopped'}</span></td>
                  <td className="actions">
                    <button className="icon-btn" onClick={() => setEditing(t)} aria-label="Edit trip"><Icon name="edit" size={18} /></button>
                    <button className="icon-btn danger" onClick={() => remove(t)} aria-label="Delete trip"><Icon name="trash" size={18} /></button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!loading && data?.length === 0 && <EmptyState icon="calendar" title="No trips on this date">Use “Schedule trips” to add departures.</EmptyState>}
      </div>

      {editing && (
        <EditTripModal trip={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); toast.success('Trip updated.'); reload(); }} />
      )}
      {scheduling && (
        <ScheduleModal routes={routes.data ?? []} defaultDate={date} onClose={() => setScheduling(false)}
          onSaved={(r) => { setScheduling(false); toast.success(`${r.created} trips created${r.skipped ? `, ${r.skipped} already existed` : ''}.`); reload(); }} />
      )}
    </>
  );
}

function EditTripModal({ trip, onClose, onSaved }) {
  const [form, setForm] = useState({ departureTime: trip.departureTime.slice(0, 5), fare: trip.fare, isActive: trip.isActive });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.admin.updateTrip(trip.id, { ...form, departureTime: `${form.departureTime}:00`, fare: Number(form.fare) });
      onSaved();
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };

  return (
    <Modal title={`${trip.fromCity} → ${trip.toCity}, ${formatDate(trip.travelDate)}`} onClose={onClose}
      footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="trip-form" disabled={busy}>{busy && <Spinner />} Save changes</button></>}>
      <form id="trip-form" onSubmit={save} className="form-grid">
        <div className="field">
          <label htmlFor="t-time">Departure time</label>
          <input id="t-time" type="time" required value={form.departureTime} onChange={(e) => setForm({ ...form, departureTime: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="t-fare">Fare (Rs.)</label>
          <input id="t-fare" type="number" min={1} required value={form.fare} onChange={(e) => setForm({ ...form, fare: e.target.value })} />
        </div>
        <label className="check span-2">
          <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
          <span>On sale (uncheck to stop new bookings for this trip)</span>
        </label>
        <p className="hint span-2">Tickets already sold keep the fare they were bought at.</p>
      </form>
      <ErrorBox error={error} />
    </Modal>
  );
}

function ScheduleModal({ routes, defaultDate, onClose, onSaved }) {
  const buses = useApi(() => api.admin.buses());
  const [form, setForm] = useState({
    routeId: '', busId: '', startDate: defaultDate, endDate: addDaysISO(defaultDate, 29), departureTime: '07:00', fare: '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await api.admin.scheduleTrips({
        ...form, routeId: Number(form.routeId), busId: Number(form.busId), fare: Number(form.fare), departureTime: `${form.departureTime}:00`,
      });
      onSaved(result);
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };

  return (
    <Modal title="Schedule trips" onClose={onClose} size="md"
      footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="schedule-form" disabled={busy}>{busy && <Spinner />} Create trips</button></>}>
      <p className="muted small">Creates one departure per day between the two dates. Days where this bus already leaves at this time are skipped.</p>
      <form id="schedule-form" onSubmit={save} className="form-grid">
        <div className="field span-2">
          <label htmlFor="s-route">Route</label>
          <select id="s-route" required value={form.routeId} onChange={set('routeId')}>
            <option value="">Choose a route</option>
            {routes.map((r) => <option key={r.id} value={r.id}>{r.fromCity} → {r.toCity} ({r.distanceKm} km)</option>)}
          </select>
        </div>
        <div className="field span-2">
          <label htmlFor="s-bus">Bus</label>
          <select id="s-bus" required value={form.busId} onChange={set('busId')}>
            <option value="">Choose a bus</option>
            {buses.data?.filter((b) => b.isActive).map((b) => <option key={b.id} value={b.id}>{b.busNumber} · {b.type} · {b.operatorName}</option>)}
          </select>
        </div>
        <div className="field"><label htmlFor="s-start">From date</label><input id="s-start" type="date" required value={form.startDate} onChange={set('startDate')} /></div>
        <div className="field"><label htmlFor="s-end">To date</label><input id="s-end" type="date" required value={form.endDate} onChange={set('endDate')} /></div>
        <div className="field"><label htmlFor="s-time">Departure time</label><input id="s-time" type="time" required value={form.departureTime} onChange={set('departureTime')} /></div>
        <div className="field"><label htmlFor="s-fare">Fare (Rs.)</label><input id="s-fare" type="number" min={1} required value={form.fare} onChange={set('fare')} /></div>
      </form>
      <ErrorBox error={error} />
    </Modal>
  );
}
