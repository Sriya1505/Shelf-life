/* eslint-disable no-console */
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Household = require('../models/Household');
const Item = require('../models/Item');
const Recipe = require('../models/Recipe');
const { todayUTC, addDays, statusForExpiry, monthRange, DAY_MS } = require('../utils/dates');
const data = require('./data');

/**
 * Idempotent: removes the previous demo household/users/items and all recipes,
 * then recreates them. Safe to run any number of times.
 */
async function seedDatabase({ now = new Date(), bcryptCost = 10 } = {}) {
  const emails = data.users.map((u) => u.email);

  // 1. Clean up the previous demo run.
  const oldHousehold = await Household.findOne({ inviteCode: data.DEMO_INVITE_CODE });
  if (oldHousehold) {
    await Item.deleteMany({ household: oldHousehold._id });
    await oldHousehold.deleteOne();
  }
  await User.deleteMany({ email: { $in: emails } });
  await Recipe.deleteMany({});

  // 2. Users + household.
  const passwordHash = await bcrypt.hash(data.DEMO_PASSWORD, bcryptCost);
  const created = await User.insertMany(data.users.map(({ name, email }) => ({ name, email, passwordHash })));
  const byKey = Object.fromEntries(data.users.map((u, i) => [u.key, created[i]]));

  const household = await Household.create({
    name: 'Flat 4B',
    inviteCode: data.DEMO_INVITE_CODE,
    members: data.users.map((u) => ({ user: byKey[u.key]._id, role: u.role })),
  });
  await User.updateMany({ _id: { $in: created.map((u) => u._id) } }, { $set: { household: household._id } });

  // 3. Active pantry items, expiry relative to today.
  const today = todayUTC(now);
  const activeItems = data.items.map(([name, category, quantity, unit, location, ownerKey, days, extra = {}]) => {
    const expiryDate = addDays(today, days);
    const status = statusForExpiry(expiryDate, today);
    const doc = {
      household: household._id,
      name,
      category,
      quantity,
      unit,
      location,
      owner: byKey[ownerKey]._id,
      expiryDate,
      status,
      isShared: Boolean(extra.isShared),
    };
    if (extra.claimedBy) {
      doc.claimedBy = byKey[extra.claimedBy]._id;
      doc.claimedAt = now;
      doc.claimedWhileStatus = status;
    }
    return doc;
  });

  // 4. Consumed history inside the current month (clamped so it never spills into last month).
  const { start: monthStart } = monthRange(undefined, now);
  const historyItems = data.history.map(([name, category, ownerKey, status, byKeyName, rescued, daysAgo]) => {
    const consumedAt = new Date(Math.max(monthStart.getTime() + 60 * 60 * 1000, now.getTime() - daysAgo * DAY_MS));
    return {
      household: household._id,
      name,
      category,
      quantity: 1,
      unit: 'pcs',
      location: 'fridge',
      owner: byKey[ownerKey]._id,
      expiryDate: addDays(today, -daysAgo + 1),
      status,
      consumedAt,
      consumedBy: byKey[byKeyName]._id,
      rescued,
    };
  });

  await Item.insertMany([...activeItems, ...historyItems]);
  await Recipe.insertMany(data.recipes);

  return {
    household,
    users: byKey,
    counts: { items: activeItems.length, history: historyItems.length, recipes: data.recipes.length },
  };
}

module.exports = { seedDatabase };

// Allow `npm run seed`
if (require.main === module) {
  const { connectDB, disconnectDB } = require('../config/db');
  (async () => {
    try {
      await connectDB();
      const { counts } = await seedDatabase();
      console.log(
        `Seeded ${counts.items} items, ${counts.history} history records, ${counts.recipes} recipes.`
      );
      console.log(`Household invite code: ${data.DEMO_INVITE_CODE}`);
      console.log(`Log in as ${data.users.map((u) => u.email).join(', ')} / ${data.DEMO_PASSWORD}`);
    } catch (err) {
      console.error('Seed failed:', err);
      process.exitCode = 1;
    } finally {
      await disconnectDB();
    }
  })();
}
