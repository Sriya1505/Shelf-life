// Run with: npm test  (uses Node's built-in test runner, no extra libraries)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { radarColumn, buildRadarZones, placeOnRuler } from './radar.js';

test('radarColumn maps days left to ruler columns', () => {
  assert.equal(radarColumn(-5), 0); // expired zone
  assert.equal(radarColumn(-1), 0);
  assert.equal(radarColumn(0), 1); // today
  assert.equal(radarColumn(1), 2);
  assert.equal(radarColumn(7), 8); // last day on a 7-day ruler
  assert.equal(radarColumn(8), -1); // beyond horizon
  assert.equal(radarColumn(3, 3), 4);
  assert.equal(radarColumn(4, 3), -1);
  assert.equal(radarColumn(NaN), -1);
});

test('buildRadarZones labels days from the server date, not the browser clock', () => {
  const zones = buildRadarZones('2026-12-31T00:00:00.000Z', 3, 'en-GB');
  assert.deepEqual(
    zones.map((z) => [z.column, z.label, z.sublabel]),
    [
      [0, 'Expired', 'Before today'],
      [1, 'Today', '31 Dec'],
      [2, 'Tomorrow', '1 Jan'],
      [3, 'Sat', '2 Jan'],
      [4, 'Sun', '3 Jan'],
    ]
  );
});

test('placeOnRuler stacks items sharing a day and drops far-future items', () => {
  const items = [
    { name: 'Milk', daysLeft: 1 },
    { name: 'Bread', daysLeft: 1 },
    { name: 'Lemons', daysLeft: -2 },
    { name: 'Coriander', daysLeft: -1 },
    { name: 'Rice', daysLeft: 180 },
  ];
  const cols = placeOnRuler(items, 7);
  assert.deepEqual(cols.get(2).map((i) => i.name), ['Bread', 'Milk']);
  assert.deepEqual(cols.get(0).map((i) => i.name), ['Lemons', 'Coriander']); // most overdue first
  assert.equal([...cols.values()].flat().some((i) => i.name === 'Rice'), false);
});
