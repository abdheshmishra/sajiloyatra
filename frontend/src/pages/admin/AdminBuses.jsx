import { useMemo, useState } from 'react';
import { api } from '../../api/client';
import { ErrorBox, PageLoader, Spinner } from '../../components/Feedback';
import Icon from '../../components/Icon';
import Modal from '../../components/Modal';
import { useToast } from '../../context/ToastContext';
import { useApi } from '../../hooks/useApi';

const BUS_TYPES = [
  { value: 'Deluxe', seats: 41 }, { value: 'Tourist', seats: 41 }, { value: 'AC', seats: 41 },
  { value: 'Sofa', seats: 30 }, { value: 'Hiace', seats: 14 },
];
const AMENITIES = ['AC', 'WiFi', 'Charging port', 'Water bottle', 'Blanket', 'Reading light', 'Pushback seat'];

export default function AdminBuses() {
  const toast = useToast();
  const { data, loading, error, reload } = useApi(() => api.admin.buses());
  const operators = useApi(() => api.admin.operators());
  const [editing, setEditing] = useState(null); // null = closed, {} = new, bus = edit
  const [search, setSearch] = useState('');

  const list = useMemo(() => {
    const q = search.toLowerCase();
    return (data ?? []).filter((b) => !q || b.busNumber.toLowerCase().includes(q) || b.operatorName.toLowerCase().includes(q) || b.type.toLowerCase().includes(q));
  }, [data, search]);

  const remove = async (bus) => {
    if (!window.confirm(`Delete bus ${bus.busNumber}?`)) return;
    try {
      await api.admin.deleteBus(bus.id);
      toast.success('Bus deleted.');
      reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <>
      <div className="page-head">
        <div><h1>Buses</h1><p className="muted">{data?.length ?? 0} buses</p></div>
        <button className="btn btn-primary" onClick={() => setEditing({})}><Icon name="plus" size={18} /> Add bus</button>
      </div>
      <div className="toolbar">
        <div className="input-icon grow">
          <Icon name="search" size={18} />
          <input placeholder="Search number, operator or type" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search buses" />
        </div>
      </div>
      <ErrorBox error={error} onRetry={reload} />
      <div className="table-wrap card flush">
        <table className="table">
          <thead><tr><th>Bus number</th><th>Type</th><th>Operator</th><th>Seats</th><th>Amenities</th><th>Upcoming trips</th><th>Status</th><th /></tr></thead>
          <tbody>
            {loading && <tr><td colSpan={8}><PageLoader /></td></tr>}
            {list.map((b) => (
              <tr key={b.id}>
                <td><strong>{b.busNumber}</strong></td>
                <td><span className="bus-type">{b.type}</span></td>
                <td>{b.operatorName}</td>
                <td>{b.seatCount}</td>
                <td className="small muted">{b.amenities.join(', ')}</td>
                <td>{b.upcomingTrips}</td>
                <td><span className={`badge ${b.isActive ? 'badge-success' : 'badge-muted'}`}>{b.isActive ? 'Active' : 'Inactive'}</span></td>
                <td className="actions">
                  <button className="icon-btn" onClick={() => setEditing(b)} aria-label={`Edit ${b.busNumber}`}><Icon name="edit" size={18} /></button>
                  <button className="icon-btn danger" onClick={() => remove(b)} aria-label={`Delete ${b.busNumber}`}><Icon name="trash" size={18} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && (
        <BusModal bus={editing} operators={operators.data ?? []} onClose={() => setEditing(null)}
          onSaved={() => { toast.success(editing.id ? 'Bus updated.' : 'Bus added with its seats.'); setEditing(null); reload(); }} />
      )}
    </>
  );
}

function BusModal({ bus, operators, onClose, onSaved }) {
  const isNew = !bus.id;
  const [form, setForm] = useState({
    busNumber: bus.busNumber ?? '', type: bus.type ?? 'Deluxe', operatorId: bus.operatorId ?? '',
    amenities: bus.amenities ?? ['Charging port', 'Water bottle'], isActive: bus.isActive ?? true,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const toggleAmenity = (a) => setForm({
    ...form, amenities: form.amenities.includes(a) ? form.amenities.filter((x) => x !== a) : [...form.amenities, a],
  });

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const body = { ...form, operatorId: Number(form.operatorId) };
      if (isNew) await api.admin.createBus(body); else await api.admin.updateBus(bus.id, body);
      onSaved();
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };

  return (
    <Modal title={isNew ? 'Add bus' : `Edit ${bus.busNumber}`} onClose={onClose}
      footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="bus-form" disabled={busy}>{busy && <Spinner />} {isNew ? 'Add bus' : 'Save changes'}</button></>}>
      <form id="bus-form" onSubmit={save} className="form-grid">
        <div className="field">
          <label htmlFor="b-num">Bus number</label>
          <input id="b-num" required placeholder="Ba 2 Kha 1234" value={form.busNumber} onChange={(e) => setForm({ ...form, busNumber: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="b-type">Bus type</label>
          <select id="b-type" value={form.type} disabled={!isNew} onChange={(e) => setForm({ ...form, type: e.target.value })}>
            {BUS_TYPES.map((t) => <option key={t.value} value={t.value}>{t.value} ({t.seats} seats)</option>)}
          </select>
          {!isNew && <span className="hint">The type sets the seat layout, so it can’t change.</span>}
        </div>
        <div className="field span-2">
          <label htmlFor="b-op">Operator</label>
          <select id="b-op" required value={form.operatorId} onChange={(e) => setForm({ ...form, operatorId: e.target.value })}>
            <option value="">Choose an operator</option>
            {operators.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </div>
        <fieldset className="span-2 amenity-pick">
          <legend>Amenities</legend>
          {AMENITIES.map((a) => (
            <label key={a} className="check">
              <input type="checkbox" checked={form.amenities.includes(a)} onChange={() => toggleAmenity(a)} /> <span>{a}</span>
            </label>
          ))}
        </fieldset>
        <label className="check span-2">
          <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
          <span>Active (inactive buses are hidden from search)</span>
        </label>
      </form>
      <ErrorBox error={error} />
    </Modal>
  );
}
