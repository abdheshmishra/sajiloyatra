import { useEffect, useId, useMemo, useRef, useState } from 'react';
import Icon from './Icon';

// A searchable city picker ("combobox"). Type to filter, use ↑ ↓ and Enter to choose,
// Escape to close. Shows the Nepali name and province under each city.
export default function CitySelect({ label, cities, value, onChange, exclude, placeholder, error }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const boxRef = useRef(null);
  const inputRef = useRef(null);

  const selected = cities.find((c) => c.id === value);

  const options = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cities.filter((c) => c.id !== exclude && (
      !q || c.name.toLowerCase().includes(q) || c.nameNepali.includes(q) || c.province.toLowerCase().includes(q)
    ));
  }, [cities, query, exclude]);

  useEffect(() => setActive(0), [query, open]);

  // Close when clicking outside.
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => !boxRef.current?.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const choose = (city) => {
    onChange(city.id);
    setOpen(false);
    setQuery('');
    inputRef.current?.blur();
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, options.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter' && open && options[active]) { e.preventDefault(); choose(options[active]); }
    else if (e.key === 'Escape') setOpen(false);
  };

  return (
    <div className={`field city-field ${error ? 'has-error' : ''}`} ref={boxRef}>
      <label htmlFor={id}>{label}</label>
      <div className="input-icon">
        <Icon name="pin" size={18} />
        <input
          id={id}
          ref={inputRef}
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          autoComplete="off"
          placeholder={placeholder}
          value={open ? query : selected?.name ?? ''}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
        {selected && !open && <span className="city-np">{selected.nameNepali}</span>}
      </div>
      {open && (
        <ul className="city-list" id={`${id}-list`} role="listbox">
          {options.length === 0 && <li className="city-empty">No city matches “{query}”</li>}
          {options.map((c, i) => (
            <li
              key={c.id}
              role="option"
              aria-selected={c.id === value}
              className={i === active ? 'active' : ''}
              onMouseDown={(e) => { e.preventDefault(); choose(c); }}
              onMouseEnter={() => setActive(i)}
            >
              <Icon name="pin" size={16} />
              <span>
                <strong>{c.name}</strong> <span className="muted">{c.nameNepali}</span>
                <small>{c.province} Province</small>
              </span>
            </li>
          ))}
        </ul>
      )}
      {error && <span className="field-error">{error}</span>}
    </div>
  );
}
