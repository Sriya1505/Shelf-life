const cron = require('node-cron');
const Item = require('../models/Item');
const env = require('../config/env');
const { todayUTC, addDays, SOON_DAYS } = require('../utils/dates');
const { runWeeklyDigestJob } = require('../services/digestService');

/**
 * Daily digest: move items along Fresh -> Use soon -> Expired based on their
 * expiry date. Exported separately from the cron schedule so it can be
 * unit-tested (and run on boot) without waiting for 00:05.
 *
 * Two updateMany calls, Expired first, so an item that is past expiry never
 * gets briefly labelled "Use soon".
 */
async function runExpiryUpdate(now = new Date()) {
  const today = todayUTC(now);
  const soonCutoff = addDays(today, SOON_DAYS);

  const expired = await Item.updateMany(
    { status: { $in: ['Fresh', 'Use soon'] }, expiryDate: { $lt: today } },
    { $set: { status: 'Expired' } }
  );

  const useSoon = await Item.updateMany(
    { status: 'Fresh', expiryDate: { $gte: today, $lte: soonCutoff } },
    { $set: { status: 'Use soon' } }
  );

  return { expired: expired.modifiedCount, useSoon: useSoon.modifiedCount, today };
}

function scheduleExpiryJob() {
  // 00:05 every day in the household's timezone (not the server's).
  const dailyTask = cron.schedule(
    '5 0 * * *',
    async () => {
      try {
        const r = await runExpiryUpdate();
        // eslint-disable-next-line no-console
        console.log(`[expiryJob] ${r.useSoon} -> Use soon, ${r.expired} -> Expired`);
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error('[expiryJob] failed', err);
      }
    },
    { timezone: env.appTimezone }
  );

  // Weekly email digest every Monday at 08:00 in the household's timezone.
  const weeklyTask = cron.schedule(
    '0 8 * * 1',
    async () => {
      try {
        const r = await runWeeklyDigestJob();
        // eslint-disable-next-line no-console
        console.log(`[weeklyDigest] processed ${r.householdsProcessed} household(s)`);
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error('[weeklyDigest] failed', err);
      }
    },
    { timezone: env.appTimezone }
  );

  return { dailyTask, weeklyTask };
}

module.exports = { runExpiryUpdate, runWeeklyDigestJob, scheduleExpiryJob };
