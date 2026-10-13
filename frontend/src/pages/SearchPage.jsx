import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { EmptyState, ErrorBox } from '../components/Feedback';
import FilterPanel, { EMPTY_FILTERS } from '../components/FilterPanel';
import Icon from '../components/Icon';
import SearchForm, { loadCities } from '../components/SearchForm';
import TripCard from '../components/TripCard';
import { useApi } from '../hooks/useApi';
import { addDaysISO, dayLabel, departureSlot, formatDate, todayISO } from '../utils/format';

const SORTS = [
  { key: 'departure', label: 'Earliest', fn: (a, b) => a.departureTime.localeCompare(b.departureTime) },
  { key: 'price', label: 'Cheapest', fn: (a, b) => a.fare - b.fare },
  { key: 'rating', label: 'Top rated', fn: (a, b) => b.operatorRating - a.operatorRating },
  { key: 'seats', label: 'Most seats', fn: (a, b) => b.availableSeats - a.availableSeats },
  { key: 'duration', label: 'Fastest', fn: (a, b) => a.durationMinutes - b.durationMinutes },
];

// Counts how many trips have each value, for "Deluxe (3)" style labels.
const countBy = (items) => Object.entries(items.reduce((acc, k) => ({ ...acc, [k]: (acc[k] ?? 0) + 1 }), {}));

// /search?from=1&to=2&date=2026-10-07
export default function SearchPage() {
  const [params] = useSearchParams();
  const from = Number(params.get('from'));
  const to = Number(params.get('to'));
  const date = params.get('date') ?? todayISO();

  const [cities, setCities] = useState([]);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [sort, setSort] = useState('departure');
  const [showFilters, setShowFilters] = useState(false);
  const [editing, setEditing] = useState(false);

  useEffect(() => { loadCities().then(setCities).catch(() => {}); }, []);
  useEffect(() => setFilters(EMPTY_FILTERS), [from, to, date]);

  const { data: trips, loading, error, reload } = useApi(
    () => api.searchTrips({ fromCityId: from, toCityId: to, date }), [from, to, date]);

  const fromCity = cities.find((c) => c.id === from);
  const toCity = cities.find((c) => c.id === to);

  // Options + counts for the filter panel, built from today's results.
  const facets = useMemo(() => {
    const list = trips ?? [];
    const fares = list.map((t) => t.fare);
    return {
      busTypes: countBy(list.map((t) => t.busType)),
      operators: countBy(list.map((t) => t.operatorName)),
      amenities: countBy(list.flatMap((t) => t.amenities)).sort((a, b) => b[1] - a[1]),
      slots: Object.fromEntries(countBy(list.map((t) => departureSlot(t.departureTime)))),
      minFare: fares.length ? Math.min(...fares) : 0,
      maxFare: fares.length ? Math.max(...fares) : 0,
    };
  }, [trips]);

  const visible = useMemo(() => {
    const f = filters;
    return (trips ?? [])
      .filter((t) => !f.busTypes.length || f.busTypes.includes(t.busType))
      .filter((t) => !f.slots.length || f.slots.includes(departureSlot(t.departureTime)))
      .filter((t) => !f.operators.length || f.operators.includes(t.operatorName))
      .filter((t) => f.amenities.every((a) => t.amenities.includes(a)))
      .filter((t) => f.maxPrice == null || t.fare <= f.maxPrice)
      .sort(SORTS.find((s) => s.key === sort).fn);
  }, [trips, filters, sort]);

  // Date strip: 7 days around the chosen date, never before today.
  const today = todayISO();
  const stripStart = [-3, -2, -1].map((n) => addDaysISO(date, n)).find((d) => d >= today) ?? date;
  const days = Array.from({ length: 7 }, (_, i) => addDaysISO(stripStart, i));
  const link = (d) => `/search?from=${from}&to=${to}&date=${d}`;

  return (
    <div className="search-page">
      {/* ---- summary bar ---- */}
      <section className="search-summary">
        <div className="container">
          <div className="summary-row">
            <div className="summary-route">
              <h1>
                {fromCity?.name ?? '…'} <Icon name="arrow-right" size={20} /> {toCity?.name ?? '…'}
              </h1>
              <span>{formatDate(date)} · {trips ? `${trips.length} buses` : 'Searching…'}</span>
            </div>
            <button className="btn btn-light" onClick={() => setEditing((e) => !e)} aria-expanded={editing}>
              <Icon name={editing ? 'x' : 'edit'} size={18} /> {editing ? 'Close' : 'Modify'}
            </button>
          </div>
          {editing && (
            <div className="summary-form">
              <SearchForm compact initial={{ from, to, date }} onSearched={() => setEditing(false)} />
            </div>
          )}
        </div>
      </section>

      {/* ---- date strip ---- */}
      <nav className="container date-strip" aria-label="Choose another date">
        <Link
          className={`date-nav ${date <= today ? 'disabled' : ''}`}
          to={link(addDaysISO(date, -1))}
          aria-label="Previous day"
          aria-disabled={date <= today}
          onClick={(e) => date <= today && e.preventDefault()}
        >
          <Icon name="chevron-left" />
        </Link>
        <div className="date-days">
          {days.map((d) => (
            <Link key={d} to={link(d)} className={`date-day ${d === date ? 'active' : ''}`} aria-current={d === date ? 'date' : undefined}>
              <span>{dayLabel(d)}</span>
              <strong>{formatDate(d, { weekday: undefined, year: undefined })}</strong>
            </Link>
          ))}
        </div>
        <Link className="date-nav" to={link(addDaysISO(date, 1))} aria-label="Next day">
          <Icon name="chevron-right" />
        </Link>
      </nav>

      <div className="container results-layout">
        <aside className={`results-filters ${showFilters ? 'open' : ''}`}>
          <FilterPanel facets={facets} filters={filters} onChange={setFilters} onClear={() => setFilters(EMPTY_FILTERS)} />
          <button className="btn btn-primary btn-block filters-done" onClick={() => setShowFilters(false)}>
            Show {visible.length} buses
          </button>
        </aside>

        <section className="results-list" aria-live="polite">
          <div className="sort-bar">
            <button className="btn btn-outline filters-toggle" onClick={() => setShowFilters(true)}>
              <Icon name="filter" size={18} /> Filters
            </button>
            <span className="sort-label">Sort by</span>
            <div className="sort-options" role="tablist">
              {SORTS.map((s) => (
                <button key={s.key} role="tab" aria-selected={sort === s.key}
                  className={`sort-btn ${sort === s.key ? 'active' : ''}`} onClick={() => setSort(s.key)}>
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <ErrorBox error={error} onRetry={reload} />

          {loading && Array.from({ length: 4 }).map((_, i) => <div key={i} className="trip-card skeleton tall" />)}

          {!loading && trips && trips.length === 0 && (
            <EmptyState title="No buses on this date" icon="bus"
              action={<Link className="btn btn-primary" to={link(addDaysISO(date, 1))}>Check next day</Link>}>
              There are no buses from {fromCity?.name} to {toCity?.name} on {formatDate(date)}. Try another date.
            </EmptyState>
          )}

          {!loading && trips?.length > 0 && visible.length === 0 && (
            <EmptyState title="No buses match your filters" icon="filter"
              action={<button className="btn btn-outline" onClick={() => setFilters(EMPTY_FILTERS)}>Clear filters</button>}>
              Remove some filters to see more buses.
            </EmptyState>
          )}

          {!loading && visible.map((t) => <TripCard key={t.tripId} trip={t} />)}
        </section>
      </div>
    </div>
  );
}
