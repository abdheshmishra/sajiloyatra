import { useState } from 'react';
import { api } from '../../api/client';
import { ErrorBox, PageLoader, Spinner } from '../../components/Feedback';
import Icon from '../../components/Icon';
import Modal from '../../components/Modal';
import { useToast } from '../../context/ToastContext';
import { useApi } from '../../hooks/useApi';
import { formatDuration } from '../../utils/format';

export default function AdminRoutes() {
  const toast = useToast();
  const { data, loading, error, reload } = useApi(() => api.admin.routes());
  const cities = useApi(() => api.cities());
  const [editing, setEditing] = useState(null);

  const remove = async (r) => {
    if (!window.confirm(`Delete route ${r.fromCity} → ${r.toCity}?`)) return;
    try {
      await api.admin.deleteRoute(r.id);
      toast.success('Route deleted.');
      reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <>
      <div className="page-head">
        <div><h1>Routes & stops</h1><p className="muted">{data?.length ?? 0} routes</p></div>
        <button className="btn btn-primary" onClick={() => setEditing({})}><Icon name="plus" size={18} /> Add route</button>
      </div>
      <ErrorBox error={error} onRetry={reload} />
      <div className="table-wrap card flush">
        <table className="table">
          <thead><tr><th>Route</th><th>Distance</th><th>Duration</th><th>Boarding points</th><th>Dropping points</th><th>Popular</th><th /></tr></thead>
          <tbody>
            {loading && <tr><td colSpan={7}><PageLoader /></td></tr>}
            {data?.map((r) => (
              <tr key={r.id}>
                <td><strong>{r.fromCity} → {r.toCity}</strong></td>
                <td>{r.distanceKm} km</td>
                <td>{formatDuration(r.durationMinutes)}</td>
                <td className="small">{r.stops.filter((s) => s.type === 'Boarding').map((s) => s.name).join(', ')}</td>
                <td className="small">{r.stops.filter((s) => s.type === 'Dropping').map((s) => s.name).join(', ')}</td>
                <td>{r.isPopular ? <Icon name="star" size={16} filled className="star" /> : '—'}</td>
                <td className="actions">
                  <button className="icon-btn" onClick={() => setEditing(r)} aria-label="Edit route"><Icon name="edit" size={18} /></button>
                  <button className="icon-btn danger" onClick={() => remove(r)} aria-label="Delete route"><Icon name="trash" size={18} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editing && (
        <RouteModal route={editing} cities={cities.data ?? []} onClose={() => setEditing(null)}
          onSaved={() => { toast.success('Route saved.'); setEditing(null); reload(); }} />
      )}
    </>
  );
}

function RouteModal({ route, cities, onClose, onSaved }) {
  const isNew = !route.id;
  const [form, setForm] = useState({
    fromCityId: route.fromCityId ?? '', toCityId: route.toCityId ?? '', distanceKm: route.distanceKm ?? '',
    durationMinutes: route.durationMinutes ?? '', isPopular: route.isPopular ?? false,
    stops: route.stops ?? [
      { name: '', type: 'Boarding', minutesFromStart: 0 },
      { name: '', type: 'Dropping', minutesFromStart: 0 },
    ],
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const setStop = (i, key, value) => setForm({ ...form, stops: form.stops.map((s, j) => (j === i ? { ...s, [key]: value } : s)) });
  const addStop = (type) => setForm({ ...form, stops: [...form.stops, { name: '', type, minutesFromStart: type === 'Dropping' ? Number(form.durationMinutes) || 0 : 0 }] });
  const removeStop = (i) => setForm({ ...form, stops: form.stops.filter((_, j) => j !== i) });

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const body = {
      ...form,
      fromCityId: Number(form.fromCityId), toCityId: Number(form.toCityId),
      distanceKm: Number(form.distanceKm), durationMinutes: Number(form.durationMinutes),
      stops: form.stops.map((s) => ({ ...s, minutesFromStart: Number(s.minutesFromStart) })),
    };
    try {
      if (isNew) await api.admin.createRoute(body); else await api.admin.updateRoute(route.id, body);
      onSaved();
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };

  return (
    <Modal title={isNew ? 'Add route' : `Edit ${route.fromCity} → ${route.toCity}`} onClose={onClose} size="lg"
      footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="route-form" disabled={busy}>{busy && <Spinner />} Save route</button></>}>
      <form id="route-form" onSubmit={save}>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="r-from">From</label>
            <select id="r-from" required value={form.fromCityId} onChange={(e) => setForm({ ...form, fromCityId: e.target.value })}>
              <option value="">Choose city</option>
              {cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="r-to">To</label>
            <select id="r-to" required value={form.toCityId} onChange={(e) => setForm({ ...form, toCityId: e.target.value })}>
              <option value="">Choose city</option>
              {cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="r-km">Distance (km)</label>
            <input id="r-km" type="number" min={1} required value={form.distanceKm} onChange={(e) => setForm({ ...form, distanceKm: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="r-min">Travel time (minutes)</label>
            <input id="r-min" type="number" min={30} required value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })} />
          </div>
          <label className="check span-2">
            <input type="checkbox" checked={form.isPopular} onChange={(e) => setForm({ ...form, isPopular: e.target.checked })} />
            <span>Show on the home page under “Popular routes”</span>
          </label>
        </div>

        <h3 className="mt-3">Stops</h3>
        <p className="hint">“Minutes from start” is the time after departure when the bus reaches that stop.</p>
        <div className="stop-editor">
          {form.stops.map((s, i) => (
            <div className="stop-row" key={s.id ?? `new-${i}`}>
              <select value={s.type} onChange={(e) => setStop(i, 'type', e.target.value)} aria-label="Stop type">
                <option>Boarding</option><option>Dropping</option>
              </select>
              <input placeholder="Stop name" required value={s.name} onChange={(e) => setStop(i, 'name', e.target.value)} aria-label="Stop name" />
              <input type="number" min={0} value={s.minutesFromStart} onChange={(e) => setStop(i, 'minutesFromStart', e.target.value)} aria-label="Minutes from start" />
              <button type="button" className="icon-btn danger" onClick={() => removeStop(i)} aria-label="Remove stop"><Icon name="trash" size={18} /></button>
            </div>
          ))}
        </div>
        <div className="row-gap">
          <button type="button" className="btn btn-outline btn-sm" onClick={() => addStop('Boarding')}><Icon name="plus" size={16} /> Boarding point</button>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => addStop('Dropping')}><Icon name="plus" size={16} /> Dropping point</button>
        </div>
      </form>
      <ErrorBox error={error} />
    </Modal>
  );
}
