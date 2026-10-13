// The ONLY file that talks to the backend. Components call functions on `api`,
// never fetch() directly. That keeps URLs, the auth header and error handling in one place.

const BASE_URL = import.meta.env.VITE_API_URL ?? '';
const TOKEN_KEY = 'sy_token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

/** Error thrown for any non-2xx response. `fieldErrors` holds validation messages per field. */
export class ApiError extends Error {
  constructor(message, status, fieldErrors = {}) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

/**
 * Turns an ASP.NET Core ProblemDetails response ({ title, errors }) into a readable message.
 * Validation errors look like: { errors: { Phone: ["Enter a 10-digit mobile number..."] } }
 */
async function readError(res) {
  let body = null;
  try { body = await res.json(); } catch { /* not JSON */ }

  const fieldErrors = {};
  if (body?.errors) {
    for (const [field, messages] of Object.entries(body.errors)) {
      // "Passengers[0].Name" → "passengers[0].name" so forms can match field names easily
      fieldErrors[field.charAt(0).toLowerCase() + field.slice(1)] = messages[0];
    }
  }
  const firstFieldError = Object.values(fieldErrors)[0];

  let message = body?.title || 'Something went wrong. Please try again.';
  if (firstFieldError && body?.title?.startsWith('One or more validation errors')) message = firstFieldError;
  // 429 from the rate limiter has no body; OTP limits send their own message ("wait 42 seconds").
  if (res.status === 429 && !body?.title) message = 'Too many attempts. Please wait a minute and try again.';
  const error = new ApiError(message, res.status, fieldErrors);
  error.retryAfter = Number(res.headers.get('Retry-After')) || 0;
  return error;
}

async function request(path, { method = 'GET', body } = {}) {
  const headers = { Accept: 'application/json' };
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let res;
  try {
    res = await fetch(BASE_URL + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Can’t reach the server. Check your internet connection and try again.', 0);
  }

  if (res.status === 401 && token) {
    // Token expired or invalid: log out everywhere (AuthContext listens for this event).
    tokenStore.clear();
    window.dispatchEvent(new Event('sy:unauthorized'));
  }
  if (!res.ok) throw await readError(res);
  if (res.status === 204) return null;
  return res.json();
}

const qs = (params) => {
  const s = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') s.set(k, v);
  });
  const str = s.toString();
  return str ? `?${str}` : '';
};

export const api = {
  // ---- public catalogue ----
  cities: () => request('/api/cities'),
  popularRoutes: () => request('/api/routes/popular'),
  operators: () => request('/api/operators'),
  stats: () => request('/api/stats'),

  // ---- search & seats ----
  searchTrips: ({ fromCityId, toCityId, date }) =>
    request(`/api/trips/search${qs({ fromCityId, toCityId, date })}`),
  trip: (id) => request(`/api/trips/${id}`),

  // ---- account ----
  sendOtp: (phone) => request('/api/auth/otp/send', { method: 'POST', body: { phone } }),
  verifyOtp: (phone, code) => request('/api/auth/otp/verify', { method: 'POST', body: { phone, code } }),
  staffLogin: (data) => request('/api/auth/staff-login', { method: 'POST', body: data }),
  me: () => request('/api/auth/me'),
  updateProfile: (data) => request('/api/auth/profile', { method: 'PUT', body: data }),
  changePassword: (data) => request('/api/auth/password', { method: 'PUT', body: data }),

  // ---- bookings ----
  createHold: (data) => request('/api/bookings', { method: 'POST', body: data }),
  confirmBooking: (code, data) => request(`/api/bookings/${code}/confirm`, { method: 'POST', body: data }),
  releaseHold: (code) => request(`/api/bookings/${code}/release`, { method: 'POST' }),
  myBookings: () => request('/api/bookings/mine'),
  booking: (code) => request(`/api/bookings/${code}`),
  lookupBooking: (code, phone) => request(`/api/bookings/lookup${qs({ code, phone })}`),
  cancelBooking: (code, reason) => request(`/api/bookings/${code}/cancel`, { method: 'POST', body: { reason } }),

  // ---- admin ----
  admin: {
    dashboard: () => request('/api/admin/dashboard'),

    createCity: (data) => request('/api/admin/cities', { method: 'POST', body: data }),
    updateCity: (id, data) => request(`/api/admin/cities/${id}`, { method: 'PUT', body: data }),
    deleteCity: (id) => request(`/api/admin/cities/${id}`, { method: 'DELETE' }),

    operators: () => request('/api/admin/operators'),
    createOperator: (data) => request('/api/admin/operators', { method: 'POST', body: data }),
    updateOperator: (id, data) => request(`/api/admin/operators/${id}`, { method: 'PUT', body: data }),
    deleteOperator: (id) => request(`/api/admin/operators/${id}`, { method: 'DELETE' }),

    buses: () => request('/api/admin/buses'),
    createBus: (data) => request('/api/admin/buses', { method: 'POST', body: data }),
    updateBus: (id, data) => request(`/api/admin/buses/${id}`, { method: 'PUT', body: data }),
    deleteBus: (id) => request(`/api/admin/buses/${id}`, { method: 'DELETE' }),

    routes: () => request('/api/admin/routes'),
    createRoute: (data) => request('/api/admin/routes', { method: 'POST', body: data }),
    updateRoute: (id, data) => request(`/api/admin/routes/${id}`, { method: 'PUT', body: data }),
    deleteRoute: (id) => request(`/api/admin/routes/${id}`, { method: 'DELETE' }),

    trips: ({ date, routeId }) => request(`/api/admin/trips${qs({ date, routeId })}`),
    scheduleTrips: (data) => request('/api/admin/trips/schedule', { method: 'POST', body: data }),
    updateTrip: (id, data) => request(`/api/admin/trips/${id}`, { method: 'PUT', body: data }),
    deleteTrip: (id) => request(`/api/admin/trips/${id}`, { method: 'DELETE' }),

    bookings: (params) => request(`/api/admin/bookings${qs(params)}`),
    booking: (code) => request(`/api/admin/bookings/${code}`),
    markPaid: (code) => request(`/api/admin/bookings/${code}/mark-paid`, { method: 'POST' }),
    cancelBooking: (code, reason) => request(`/api/admin/bookings/${code}/cancel`, { method: 'POST', body: { reason } }),

    users: (params) => request(`/api/admin/users${qs(params)}`),
  },
};
