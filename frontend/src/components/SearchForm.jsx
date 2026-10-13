import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { addDaysISO, dayLabel, formatDateShort, todayISO } from '../utils/format';
import CitySelect from './CitySelect';
import Icon from './Icon';

// Cities rarely change, so we load them once and share them between every SearchForm.
let citiesCache = null;
export function loadCities() {
  if (!citiesCache) citiesCache = api.cities().catch((e) => { citiesCache = null; throw e; });
  return citiesCache;
}
/** Called after an admin adds or renames a city, so the next search form reloads the list. */
export function resetCitiesCache() {
  citiesCache = null;
}

// The From / To / Date form on the home page and (in compact form) on the results page.
export default function SearchForm({ initial = {}, compact = false, onSearched }) {
  const navigate = useNavigate();
  const today = todayISO();
  const [cities, setCities] = useState([]);
  const [from, setFrom] = useState(initial.from ?? null);
  const [to, setTo] = useState(initial.to ?? null);
  const [date, setDate] = useState(initial.date ?? addDaysISO(today, 1));
  const [errors, setErrors] = useState({});

  useEffect(() => {
    loadCities().then(setCities).catch(() => setErrors({ form: 'Could not load cities. Refresh the page.' }));
  }, []);

  // Keep in sync when the URL changes (e.g. clicking a different date on the results page).
  useEffect(() => {
    if (initial.from) setFrom(initial.from);
    if (initial.to) setTo(initial.to);
    if (initial.date) setDate(initial.date);
  }, [initial.from, initial.to, initial.date]);

  const swap = () => {
    setFrom(to);
    setTo(from);
  };

  const submit = (e) => {
    e.preventDefault();
    const errs = {};
    if (!from) errs.from = 'Choose where you’re leaving from.';
    if (!to) errs.to = 'Choose your destination.';
    if (from && to && from === to) errs.to = 'Destination must be different.';
    if (!date || date < today) errs.date = 'Choose today or a later date.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    navigate(`/search?from=${from}&to=${to}&date=${date}`);
    onSearched?.();
  };

  return (
    <form className={`search-form ${compact ? 'compact' : ''}`} onSubmit={submit} noValidate>
      <div className="search-cities">
        <CitySelect label="From" placeholder="Leaving from" cities={cities} value={from}
          onChange={setFrom} exclude={to} error={errors.from} />
        <button type="button" className="swap-btn" onClick={swap} aria-label="Swap From and To">
          <Icon name="swap" size={18} />
        </button>
        <CitySelect label="To" placeholder="Going to" cities={cities} value={to}
          onChange={setTo} exclude={from} error={errors.to} />
      </div>

      <div className={`field date-field ${errors.date ? 'has-error' : ''}`}>
        <label htmlFor="travel-date">Travel date</label>
        <div className="input-icon">
          <Icon name="calendar" size={18} />
          <input id="travel-date" type="date" min={today} max={addDaysISO(today, 60)}
            value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        {!compact && (
          <div className="quick-dates">
            {[0, 1, 2].map((n) => {
              const d = addDaysISO(today, n);
              return (
                <button type="button" key={d} className={`chip ${date === d ? 'chip-active' : ''}`} onClick={() => setDate(d)}>
                  {n < 2 ? dayLabel(d) : formatDateShort(d)}
                </button>
              );
            })}
          </div>
        )}
        {errors.date && <span className="field-error">{errors.date}</span>}
      </div>

      <button type="submit" className="btn btn-primary btn-lg search-btn">
        <Icon name="search" size={20} /> {compact ? 'Modify search' : 'Search buses'}
      </button>
      {errors.form && <p className="field-error" role="alert">{errors.form}</p>}
    </form>
  );
}
