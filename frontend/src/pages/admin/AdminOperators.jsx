import { useState } from 'react';
import { api } from '../../api/client';
import { ErrorBox, PageLoader, Rating, Spinner } from '../../components/Feedback';
import Icon from '../../components/Icon';
import Modal from '../../components/Modal';
import { useToast } from '../../context/ToastContext';
import { useApi } from '../../hooks/useApi';

export default function AdminOperators() {
  const toast = useToast();
  const { data, loading, error, reload } = useApi(() => api.admin.operators());
  const [editing, setEditing] = useState(null);

  const remove = async (o) => {
    if (!window.confirm(`Delete ${o.name}?`)) return;
    try {
      await api.admin.deleteOperator(o.id);
      toast.success('Operator deleted.');
      reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <>
      <div className="page-head">
        <div><h1>Operators</h1><p className="muted">Bus companies selling on SajiloYatra</p></div>
        <button className="btn btn-primary" onClick={() => setEditing({})}><Icon name="plus" size={18} /> Add operator</button>
      </div>
      <ErrorBox error={error} onRetry={reload} />
      <div className="table-wrap card flush">
        <table className="table">
          <thead><tr><th>Name</th><th>Phone</th><th>Email</th><th>Rating</th><th>Buses</th><th>Status</th><th /></tr></thead>
          <tbody>
            {loading && <tr><td colSpan={7}><PageLoader /></td></tr>}
            {data?.map((o) => (
              <tr key={o.id}>
                <td><strong>{o.name}</strong></td>
                <td>{o.phone}</td>
                <td className="small">{o.email}</td>
                <td><Rating value={o.rating} /></td>
                <td>{o.busCount}</td>
                <td><span className={`badge ${o.isActive ? 'badge-success' : 'badge-muted'}`}>{o.isActive ? 'Active' : 'Inactive'}</span></td>
                <td className="actions">
                  <button className="icon-btn" onClick={() => setEditing(o)} aria-label={`Edit ${o.name}`}><Icon name="edit" size={18} /></button>
                  <button className="icon-btn danger" onClick={() => remove(o)} aria-label={`Delete ${o.name}`}><Icon name="trash" size={18} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editing && (
        <OperatorModal operator={editing} onClose={() => setEditing(null)}
          onSaved={() => { toast.success('Operator saved.'); setEditing(null); reload(); }} />
      )}
    </>
  );
}

function OperatorModal({ operator, onClose, onSaved }) {
  const isNew = !operator.id;
  const [form, setForm] = useState({
    name: operator.name ?? '', phone: operator.phone ?? '', email: operator.email ?? '',
    rating: operator.rating ?? 4, isActive: operator.isActive ?? true,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const body = { ...form, rating: Number(form.rating) };
      if (isNew) await api.admin.createOperator(body); else await api.admin.updateOperator(operator.id, body);
      onSaved();
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };

  return (
    <Modal title={isNew ? 'Add operator' : `Edit ${operator.name}`} onClose={onClose}
      footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="op-form" disabled={busy}>{busy && <Spinner />} Save</button></>}>
      <form id="op-form" onSubmit={save} className="form-grid">
        <div className="field span-2"><label htmlFor="o-name">Company name</label><input id="o-name" required value={form.name} onChange={set('name')} /></div>
        <div className="field"><label htmlFor="o-phone">Phone</label><input id="o-phone" required value={form.phone} onChange={set('phone')} /></div>
        <div className="field"><label htmlFor="o-email">Email</label><input id="o-email" type="email" value={form.email} onChange={set('email')} /></div>
        <div className="field"><label htmlFor="o-rating">Rating (0–5)</label><input id="o-rating" type="number" min={0} max={5} step={0.1} value={form.rating} onChange={set('rating')} /></div>
        <label className="check">
          <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
          <span>Active</span>
        </label>
      </form>
      <ErrorBox error={error} />
    </Modal>
  );
}
