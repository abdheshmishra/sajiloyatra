import { DEPARTURE_SLOTS, formatMoney } from '../utils/format';
import Icon from './Icon';

export const EMPTY_FILTERS = { busTypes: [], slots: [], operators: [], amenities: [], maxPrice: null };

// The filter sidebar on the results page. It only describes the choices;
// SearchPage applies them to the list. `facets` holds the options and their counts.
export default function FilterPanel({ facets, filters, onChange, onClear }) {
  const toggle = (key, value) => {
    const list = filters[key];
    onChange({ ...filters, [key]: list.includes(value) ? list.filter((v) => v !== value) : [...list, value] });
  };

  const activeCount = filters.busTypes.length + filters.slots.length + filters.operators.length
    + filters.amenities.length + (filters.maxPrice != null ? 1 : 0);

  return (
    <div className="filter-panel">
      <div className="filter-head">
        <h2><Icon name="filter" size={18} /> Filters</h2>
        {activeCount > 0 && <button className="link-btn" onClick={onClear}>Clear all ({activeCount})</button>}
      </div>

      <fieldset className="filter-group">
        <legend>Departure time</legend>
        <div className="slot-grid">
          {DEPARTURE_SLOTS.map((s) => (
            <button
              key={s.key}
              type="button"
              className={`slot ${filters.slots.includes(s.key) ? 'active' : ''}`}
              aria-pressed={filters.slots.includes(s.key)}
              onClick={() => toggle('slots', s.key)}
            >
              <Icon name={s.icon} size={20} />
              <span>{s.label}</span>
              <small>{s.hint}</small>
              <em>{facets.slots[s.key] ?? 0}</em>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="filter-group">
        <legend>Bus type</legend>
        {facets.busTypes.map(([type, count]) => (
          <label key={type} className="check">
            <input type="checkbox" checked={filters.busTypes.includes(type)} onChange={() => toggle('busTypes', type)} />
            <span>{type}</span>
            <em>{count}</em>
          </label>
        ))}
      </fieldset>

      {facets.maxFare > facets.minFare && (
        <fieldset className="filter-group">
          <legend>Maximum price</legend>
          <input
            type="range"
            className="range"
            min={facets.minFare}
            max={facets.maxFare}
            step={50}
            value={filters.maxPrice ?? facets.maxFare}
            onChange={(e) => {
              const v = Number(e.target.value);
              onChange({ ...filters, maxPrice: v >= facets.maxFare ? null : v });
            }}
            aria-label="Maximum price"
          />
          <div className="range-labels">
            <span>{formatMoney(facets.minFare)}</span>
            <strong>{formatMoney(filters.maxPrice ?? facets.maxFare)}</strong>
          </div>
        </fieldset>
      )}

      <fieldset className="filter-group">
        <legend>Operators</legend>
        {facets.operators.map(([name, count]) => (
          <label key={name} className="check">
            <input type="checkbox" checked={filters.operators.includes(name)} onChange={() => toggle('operators', name)} />
            <span>{name}</span>
            <em>{count}</em>
          </label>
        ))}
      </fieldset>

      <fieldset className="filter-group">
        <legend>Amenities</legend>
        {facets.amenities.map(([name, count]) => (
          <label key={name} className="check">
            <input type="checkbox" checked={filters.amenities.includes(name)} onChange={() => toggle('amenities', name)} />
            <span>{name}</span>
            <em>{count}</em>
          </label>
        ))}
      </fieldset>
    </div>
  );
}
