const Item = require('../src/models/Item');
const { runExpiryUpdate } = require('../src/jobs/expiryJob');
const { todayUTC, addDays, parseDateOnly, statusForExpiry, daysUntil, monthRange } = require('../src/utils/dates');
const { useTestDB } = require('./helpers');
const mongoose = require('mongoose');

describe('utils/dates', () => {
  it('computes "today" in the app timezone, not the server/UTC date', () => {
    // 19:00 UTC on Dec 16 is already 00:30 on Dec 17 in India.
    const now = new Date('2026-12-16T19:00:00Z');
    expect(todayUTC(now, 'Asia/Kolkata').toISOString()).toBe('2026-12-17T00:00:00.000Z');
    expect(todayUTC(now, 'UTC').toISOString()).toBe('2026-12-16T00:00:00.000Z');
    // ...and still Dec 16 in New York.
    expect(todayUTC(now, 'America/New_York').toISOString()).toBe('2026-12-16T00:00:00.000Z');
  });

  it('parses YYYY-MM-DD strictly', () => {
    expect(parseDateOnly('2026-12-18').toISOString()).toBe('2026-12-18T00:00:00.000Z');
    expect(parseDateOnly('2026-02-30')).toBeNull();
    expect(parseDateOnly('2028-02-29')).not.toBeNull(); // leap year
    expect(parseDateOnly('18/12/2026')).toBeNull();
    expect(parseDateOnly(20261218)).toBeNull();
  });

  it('derives status with "today" counted as Use soon', () => {
    const today = parseDateOnly('2026-12-16');
    expect(statusForExpiry(parseDateOnly('2026-12-15'), today)).toBe('Expired');
    expect(statusForExpiry(parseDateOnly('2026-12-16'), today)).toBe('Use soon');
    expect(statusForExpiry(parseDateOnly('2026-12-19'), today)).toBe('Use soon');
    expect(statusForExpiry(parseDateOnly('2026-12-20'), today)).toBe('Fresh');
    expect(daysUntil(parseDateOnly('2026-12-19'), today)).toBe(3);
  });

  it('month range uses local midnight in the app timezone', () => {
    const { start, end, label } = monthRange('2026-12', new Date(), 'Asia/Kolkata');
    expect(label).toBe('2026-12');
    expect(start.toISOString()).toBe('2026-11-30T18:30:00.000Z');
    expect(end.toISOString()).toBe('2026-12-31T18:30:00.000Z');
  });
});

describe('jobs/expiryJob runExpiryUpdate', () => {
  useTestDB();

  it('moves Fresh -> Use soon and Fresh/Use soon -> Expired, leaving consumed items alone', async () => {
    const now = new Date('2026-12-16T06:00:00Z');
    const today = todayUTC(now);
    const base = {
      household: new mongoose.Types.ObjectId(),
      owner: new mongoose.Types.ObjectId(),
      quantity: 1,
    };
    await Item.insertMany([
      { ...base, name: 'fresh-far', status: 'Fresh', expiryDate: addDays(today, 10) },
      { ...base, name: 'fresh-soon', status: 'Fresh', expiryDate: addDays(today, 3) },
      { ...base, name: 'fresh-past', status: 'Fresh', expiryDate: addDays(today, -1) },
      { ...base, name: 'soon-past', status: 'Use soon', expiryDate: addDays(today, -2) },
      { ...base, name: 'eaten-past', status: 'Eaten', expiryDate: addDays(today, -2), consumedAt: now },
    ]);

    const result = await runExpiryUpdate(now);
    expect(result).toMatchObject({ useSoon: 1, expired: 2 });

    const byName = Object.fromEntries((await Item.find().lean()).map((i) => [i.name, i.status]));
    expect(byName).toEqual({
      'fresh-far': 'Fresh',
      'fresh-soon': 'Use soon',
      'fresh-past': 'Expired',
      'soon-past': 'Expired',
      'eaten-past': 'Eaten',
    });

    // Idempotent: a second run changes nothing.
    expect(await runExpiryUpdate(now)).toMatchObject({ useSoon: 0, expired: 0 });
  });

  it('has a TTL index on consumedAt', async () => {
    const indexes = await Item.collection.indexes();
    const ttl = indexes.find((i) => i.key.consumedAt === 1 && i.expireAfterSeconds !== undefined);
    expect(ttl.expireAfterSeconds).toBe(90 * 24 * 60 * 60);
  });
});
