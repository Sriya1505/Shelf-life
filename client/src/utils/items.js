import { CATEGORIES, UNITS, LOCATIONS } from './constants';

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Local "YYYY-MM-DD" n days from today (what <input type="date"> uses). */
export function localDateString(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function isValidDateOnly(value) {
  const m = DATE_RE.exec(value || '');
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
}

/** Same rules as server/src/validators/itemValidators.js. Returns { field: message }. */
export function validateItem(values) {
  const errors = {};
  const name = (values.name || '').trim();
  if (!name) errors.name = 'Name is required';
  else if (name.length > 80) errors.name = 'Name must be at most 80 characters';

  const qty = Number(values.quantity);
  if (values.quantity === '' || Number.isNaN(qty)) errors.quantity = 'Quantity must be a number';
  else if (qty <= 0) errors.quantity = 'Quantity must be greater than 0';
  else if (qty > 100000) errors.quantity = 'Quantity is unrealistically large';

  if (!UNITS.includes(values.unit)) errors.unit = 'Pick a unit';
  if (!LOCATIONS.includes(values.location)) errors.location = 'Pick a location';
  if (!CATEGORIES.includes(values.category)) errors.category = 'Pick a category';
  if (!isValidDateOnly(values.expiryDate)) errors.expiryDate = 'Enter a valid date';

  return errors;
}

/** "2026-12-18T00:00:00.000Z" -> "18 Dec" (dates are calendar days stored at UTC midnight). */
export function formatDay(iso) {
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

export function expiryLabel(daysLeft) {
  if (daysLeft < -1) return `Expired ${-daysLeft}d ago`;
  if (daysLeft === -1) return 'Expired yesterday';
  if (daysLeft === 0) return 'Expires today';
  if (daysLeft === 1) return 'Tomorrow';
  return `${daysLeft} days left`;
}

export function urgencyLevel(daysLeft) {
  if (daysLeft < 0) return 'red';
  if (daysLeft <= 3) return 'amber';
  return 'green';
}
