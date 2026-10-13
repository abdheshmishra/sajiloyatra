// Nepali mobile numbers: 10 digits starting with 96, 97 or 98.
// Same rules as the backend's Helpers/NepalPhone.cs, so the user gets the error
// immediately instead of after a round trip. The server still checks again.

export const PHONE_ERROR = 'Enter a valid Nepali mobile number: 10 digits starting with 96, 97 or 98.';

/** "+977 984-1234567" → "9841234567", or null if it isn't a Nepali mobile number. */
export function normalizeNepalPhone(input) {
  let digits = String(input ?? '').replace(/\D/g, '');
  if (digits.startsWith('00977')) digits = digits.slice(5);
  else if (digits.startsWith('977') && digits.length === 13) digits = digits.slice(3);
  return /^9[678]\d{8}$/.test(digits) ? digits : null;
}

/** "9841234567" → "984-1234567" (easier to read back). */
export function formatPhone(phone) {
  return phone && phone.length === 10 ? `${phone.slice(0, 3)}-${phone.slice(3)}` : phone ?? '';
}
