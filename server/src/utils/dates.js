/**
 * Date helpers for expiry logic.
 *
 * Design: an expiry date is a *calendar day*, not an instant. We store it as
 * midnight UTC of that day (e.g. "2026-12-18" -> 2026-12-18T00:00:00.000Z).
 * "Today" is the calendar day in the household's timezone (APP_TIMEZONE),
 * also expressed as midnight UTC. Comparing two UTC-midnight values gives a
 * whole number of days with no DST/offset drift.
 *
 * The bug this avoids: using `new Date()` + server-local setHours(0) means a
 * server running in UTC thinks it is still "yesterday" until 05:30 IST, so
 * items flip to Expired 5.5 hours late (or early, for zones west of UTC).
 */
const env = require('../config/env');

const DAY_MS = 24 * 60 * 60 * 1000;
const SOON_DAYS = 3;
const DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Parse "YYYY-MM-DD" into a UTC-midnight Date. Returns null if invalid (e.g. 2026-02-30). */
function parseDateOnly(value) {
  if (typeof value !== 'string') return null;
  const m = DATE_ONLY_RE.exec(value.trim());
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) {
    return null;
  }
  return date;
}

/** Calendar parts (y, m, d) of an instant as seen in a given IANA timezone. */
function zonedParts(instant, timeZone) {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = Object.fromEntries(fmt.formatToParts(instant).map((p) => [p.type, p.value]));
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
  };
}

/** Today's calendar date in `timeZone`, as a UTC-midnight Date. */
function todayUTC(now = new Date(), timeZone = env.appTimezone) {
  const { year, month, day } = zonedParts(now, timeZone);
  return new Date(Date.UTC(year, month - 1, day));
}

function addDays(date, days) {
  return new Date(date.getTime() + days * DAY_MS);
}

/** Whole days from `today` until `expiryDate` (negative = already expired). */
function daysUntil(expiryDate, today = todayUTC()) {
  return Math.round((new Date(expiryDate).getTime() - today.getTime()) / DAY_MS);
}

/**
 * Derive the automatic status for an item. "Expires today" is still usable
 * (Use soon); it becomes Expired the day after.
 */
function statusForExpiry(expiryDate, today = todayUTC(), soonDays = SOON_DAYS) {
  const left = daysUntil(expiryDate, today);
  if (left < 0) return 'Expired';
  if (left <= soonDays) return 'Use soon';
  return 'Fresh';
}

/** Offset (ms) of `timeZone` from UTC at a given instant. */
function tzOffsetMs(instant, timeZone) {
  const p = zonedParts(instant, timeZone);
  const asUTC = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUTC - Math.floor(instant.getTime() / 1000) * 1000;
}

/** The real instant at which local midnight of y-m-d happens in `timeZone`. */
function zonedMidnight(year, month, day, timeZone) {
  const guess = new Date(Date.UTC(year, month - 1, day));
  return new Date(guess.getTime() - tzOffsetMs(guess, timeZone));
}

/**
 * [start, end) instants of a calendar month in `timeZone`. Used for reports,
 * where consumedAt is a real timestamp rather than a calendar day.
 * @param {string} [monthStr] "YYYY-MM"; defaults to the current month.
 */
function monthRange(monthStr, now = new Date(), timeZone = env.appTimezone) {
  let year;
  let month;
  if (monthStr) {
    [year, month] = monthStr.split('-').map(Number);
  } else {
    ({ year, month } = zonedParts(now, timeZone));
  }
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  return {
    label: `${year}-${String(month).padStart(2, '0')}`,
    start: zonedMidnight(year, month, 1, timeZone),
    end: zonedMidnight(nextYear, nextMonth, 1, timeZone),
  };
}

/** UTC-midnight Date -> "YYYY-MM-DD" */
function toDateOnlyString(date) {
  return new Date(date).toISOString().slice(0, 10);
}

module.exports = {
  DAY_MS,
  SOON_DAYS,
  parseDateOnly,
  todayUTC,
  addDays,
  daysUntil,
  statusForExpiry,
  monthRange,
  zonedMidnight,
  toDateOnlyString,
};
