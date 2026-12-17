/**
 * Pure date-to-position helpers for the Expiry Radar ruler.
 * Column 0 is the "Expired" zone; column 1 is today; column k+1 is k days out.
 * No React or browser APIs here, so it runs under `node --test`.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/** Ruler column for an item, or -1 if it's beyond the horizon. */
export function radarColumn(daysLeft, horizon = 7) {
  if (!Number.isFinite(daysLeft)) return -1;
  if (daysLeft < 0) return 0;
  if (daysLeft > horizon) return -1;
  return Math.floor(daysLeft) + 1;
}

/**
 * The ruler's zones, labelled from the server's "today" (a UTC-midnight ISO
 * string for the household's calendar day). Labels are formatted in UTC so a
 * browser in another timezone can't shift the dates by one.
 */
export function buildRadarZones(todayIso, horizon = 7, locale) {
  const today = new Date(todayIso).getTime();
  const zones = [{ column: 0, key: 'expired', label: 'Expired', sublabel: 'Before today' }];
  for (let d = 0; d <= horizon; d += 1) {
    const date = new Date(today + d * DAY_MS);
    let label;
    if (d === 0) label = 'Today';
    else if (d === 1) label = 'Tomorrow';
    else label = date.toLocaleDateString(locale, { weekday: 'short', timeZone: 'UTC' });
    zones.push({
      column: d + 1,
      key: `d${d}`,
      label,
      sublabel: date.toLocaleDateString(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }),
      daysLeft: d,
    });
  }
  return zones;
}

/** Group items into zones (stacking items that share a day), most urgent first inside a zone. */
export function placeOnRuler(items, horizon = 7) {
  const columns = new Map();
  for (const item of items) {
    const col = radarColumn(item.daysLeft, horizon);
    if (col < 0) continue;
    if (!columns.has(col)) columns.set(col, []);
    columns.get(col).push(item);
  }
  for (const list of columns.values()) {
    list.sort((a, b) => a.daysLeft - b.daysLeft || a.name.localeCompare(b.name));
  }
  return columns;
}
