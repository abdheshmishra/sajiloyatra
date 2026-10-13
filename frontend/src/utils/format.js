// Formatting helpers for money, dates and times. Every page uses these, so the whole
// app shows "Rs. 1,25,000" and "7:30 AM" the same way.

// en-IN gives the South Asian lakh grouping used in Nepal: 1,25,000.
const moneyFormat = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });

export function formatMoney(amount) {
  return `Rs. ${moneyFormat.format(Number(amount ?? 0))}`;
}

/** "06:30:00" → "6:30 AM" */
export function formatTime(time) {
  if (!time) return '';
  const [h, m] = time.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, '0')} ${suffix}`;
}

/** "2026-10-07T13:30:00" (Nepal local, from the API) → "1:30 PM" */
export function formatTimeOf(dateTime) {
  return dateTime ? formatTime(dateTime.slice(11, 16)) : '';
}

// Dates from the API are plain "yyyy-MM-dd" strings in Nepal time. We parse them as UTC
// so the browser's own time zone can't shift the day.
const toDate = (iso) => new Date(`${iso.slice(0, 10)}T00:00:00Z`);

/** "2026-10-07" → "Wed, 7 Oct 2026" */
export function formatDate(iso, opts = {}) {
  if (!iso) return '';
  return toDate(iso).toLocaleDateString('en-GB', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC', ...opts,
  });
}

/** "2026-10-07" → "7 Oct" */
export function formatDateShort(iso) {
  return formatDate(iso, { weekday: undefined, year: undefined });
}

/** UTC timestamp from the API (e.g. CreatedAt) → "7 Oct 2026, 2:05 PM" in Nepal time */
export function formatTimestamp(utc) {
  if (!utc) return '';
  const value = utc.endsWith('Z') ? utc : `${utc}Z`;
  return new Date(value).toLocaleString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
    hour12: true, timeZone: 'Asia/Kathmandu',
  });
}

/** 420 → "7h", 450 → "7h 30m" */
export function formatDuration(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

/** Today's date in Nepal (UTC+5:45) as "yyyy-MM-dd", whatever the computer's time zone. */
export function todayISO() {
  return new Date(Date.now() + 345 * 60000).toISOString().slice(0, 10);
}

export function addDaysISO(iso, days) {
  const d = toDate(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** "Today", "Tomorrow" or the weekday name. */
export function dayLabel(iso) {
  const today = todayISO();
  if (iso === today) return 'Today';
  if (iso === addDaysISO(today, 1)) return 'Tomorrow';
  return toDate(iso).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' });
}

/** Arrival on a later day than departure? Returns +1, +2 ... or 0. */
export function dayOffset(travelDate, arrivalAt) {
  return Math.round((toDate(arrivalAt) - toDate(travelDate)) / 86400000);
}

/** Time-of-day bucket used by the "Departure time" filter. */
export const DEPARTURE_SLOTS = [
  { key: 'morning', label: 'Morning', hint: '4 AM – 12 PM', icon: 'sunrise', from: 4, to: 12 },
  { key: 'afternoon', label: 'Afternoon', hint: '12 PM – 4 PM', icon: 'sun', from: 12, to: 16 },
  { key: 'evening', label: 'Evening', hint: '4 PM – 8 PM', icon: 'sunset', from: 16, to: 20 },
  { key: 'night', label: 'Night', hint: '8 PM – 4 AM', icon: 'moon', from: 20, to: 28 },
];

export function departureSlot(time) {
  let h = Number(time.slice(0, 2));
  if (h < 4) h += 24;
  return DEPARTURE_SLOTS.find((s) => h >= s.from && h < s.to)?.key ?? 'night';
}
