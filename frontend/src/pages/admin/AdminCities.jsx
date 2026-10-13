import { useState } from 'react';
import { api } from '../../api/client';
import { ErrorBox, PageLoader, Spinner } from '../../components/Feedback';
import Icon from '../../components/Icon';
import Modal from '../../components/Modal';
import { resetCitiesCache } from '../../components/SearchForm';
import { useToast } from '../../context/ToastContext';
import { useApi } from '../../hooks/useApi';

const PROVINCES = ['Koshi', 'Madhesh', 'Bagmati', 'Gandaki', 'Lumbini', 'Karnali', 'Sudurpashchim'];

export default function AdminCities() {
  const toast = useToast();
  const { data, loading, error, reload } = useApi(() => api.cities());
  const [editing, setEditing] = useState(null);

  const remove = async (c) => {
    if (!window.confirm(`Delete ${c.name}?`)) return;
    try {
      await api.admin.deleteCity(c.id);
      toast.success('City deleted.');
      reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <>
      <div className="page-head">
        <div><h1>Cities</h1><p className="muted">Places shown in the From / To boxes</p></div>
        <button className="btn btn-primary" onClick={() => setEditing({})}><Icon name="plus" size={18} /> Add city</button>
      </div>
      <ErrorBox error={error} onRetry={reload} />
      <div className="table-wrap card flush">
        <table className="table">
          <thead><tr><th>Name</th><th>Nepali name</th><th>Province</th><th /></tr></thead>
          <tbody>
            {loading && <tr><td colSpan={4}><PageLoader /></td></tr>}
            {data?.map((c) => (
              <tr key={c.id}>
                <td><strong>{c.name}</strong></td>
                <td>{c.nameNepali}</td>
                <td>{c.province}</td>
                <td className="actions">
                  <button className="icon-btn" onClick={() => setEditing(c)} aria-label={`Edit ${c.name}`}><Icon name="edit" size={18} /></button>
                  <button className="icon-btn danger" onClick={() => remove(c)} aria-label={`Delete ${c.name}`}><Icon name="trash" size={18} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editing && (
        <CityModal city={editing} onClose={() => setEditing(null)}
          onSaved={() => { toast.success('City saved.'); setEditing(null); reload(); }} />
      )}
    </>
  );
}

function CityModal({ city, onClose, onSaved }) {
  const isNew = !city.id;
  const [form, setForm] = useState({ name: city.name ?? '', nameNepali: city.nameNepali ?? '', province: city.province ?? 'Bagmati' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (isNew) await api.admin.createCity(form); else await api.admin.updateCity(city.id, form);
      resetCitiesCache();
      onSaved();
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };

  return (
    <Modal title={isNew ? 'Add city' : `Edit ${city.name}`} onClose={onClose} size="sm"
      footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="city-form" disabled={busy}>{busy && <Spinner />} Save</button></>}>
      <form id="city-form" onSubmit={save}>
        <div className="field"><label htmlFor="c-name">Name</label><input id="c-name" required value={form.name} onChange={set('name')} /></div>
        <div className="field"><label htmlFor="c-np">Nepali name</label><input id="c-np" value={form.nameNepali} onChange={set('nameNepali')} /></div>
        <div className="field">
          <label htmlFor="c-prov">Province</label>
          <select id="c-prov" value={form.province} onChange={set('province')}>
            {PROVINCES.map((p) => <option key={p}>{p}</option>)}
          </select>
        </div>
      </form>
      <ErrorBox error={error} />
    </Modal>
  );
}
