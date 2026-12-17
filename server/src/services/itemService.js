const Item = require('../models/Item');
const Household = require('../models/Household');
const AppError = require('../utils/AppError');
const { ACTIVE_STATUSES, CLAIMABLE_STATUSES } = require('../constants');
const { todayUTC, daysUntil, statusForExpiry } = require('../utils/dates');
const { maybeAutoAddFromItem } = require('./shoppingService');

/**
 * Item business rules live here so controllers stay thin and the tricky
 * atomic operations (claim / status) can be read in one place.
 *
 * Household scoping rule: EVERY query in this file includes
 * `household: <the caller's household>`. An id from another household is
 * therefore indistinguishable from a non-existent id -> 404, not 403,
 * so we never leak that the item exists.
 */

const POPULATE = [
  { path: 'owner', select: 'name' },
  { path: 'claimedBy', select: 'name' },
  { path: 'consumedBy', select: 'name' },
];

function toDTO(doc, today = todayUTC()) {
  const obj = typeof doc.toJSON === 'function' ? doc.toJSON() : doc;
  return { ...obj, daysLeft: daysUntil(obj.expiryDate, today) };
}

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function isHouseholdOwner(householdId, userId) {
  return Boolean(
    await Household.exists({ _id: householdId, members: { $elemMatch: { user: userId, role: 'owner' } } })
  );
}

async function findScopedOr404(id, householdId) {
  const item = await Item.findOne({ _id: id, household: householdId });
  if (!item) throw AppError.notFound('Item not found');
  return item;
}

const SORTS = {
  expiryDate: { expiryDate: 1, name: 1 },
  '-expiryDate': { expiryDate: -1, name: 1 },
  name: { name: 1 },
  '-createdAt': { createdAt: -1 },
};

async function listItems(user, query) {
  const { status, location, category, q, mine, includeConsumed, page, limit, sort } = query;
  const filter = { household: user.household };

  if (status) filter.status = status;
  else if (includeConsumed !== 'true') filter.status = { $in: ACTIVE_STATUSES };
  if (location) filter.location = location;
  if (category) filter.category = category;
  if (mine === 'true') filter.owner = user._id;
  if (q) filter.name = { $regex: escapeRegex(q), $options: 'i' };

  const [docs, total] = await Promise.all([
    Item.find(filter)
      .sort(SORTS[sort])
      .skip((page - 1) * limit)
      .limit(limit)
      .populate(POPULATE),
    Item.countDocuments(filter),
  ]);

  const today = todayUTC();
  return {
    items: docs.map((d) => toDTO(d, today)),
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
  };
}

async function getItem(user, id) {
  const item = await findScopedOr404(id, user.household);
  await item.populate(POPULATE);
  return toDTO(item);
}

async function createItem(user, data) {
  const item = await Item.create({
    ...data,
    household: user.household, // never from the client
    owner: user._id, // never from the client
    status: statusForExpiry(data.expiryDate),
  });
  await item.populate(POPULATE);
  return toDTO(item);
}

async function assertCanEdit(item, user) {
  if (String(item.owner) === String(user._id)) return;
  if (await isHouseholdOwner(user.household, user._id)) return;
  throw AppError.forbidden('Only the item owner or the household owner can do that');
}

async function updateItem(user, id, data) {
  const item = await findScopedOr404(id, user.household);
  await assertCanEdit(item, user);
  if (!ACTIVE_STATUSES.includes(item.status)) {
    throw AppError.conflict(`Cannot edit an item that is already ${item.status}`);
  }

  item.set(data);
  if (data.expiryDate) item.status = statusForExpiry(item.expiryDate);
  // save() only $sets modified paths, so a concurrent claim isn't overwritten.
  await item.save();
  await item.populate(POPULATE);
  return toDTO(item);
}

async function deleteItem(user, id) {
  const item = await findScopedOr404(id, user.household);
  await assertCanEdit(item, user);
  await item.deleteOne();
}

/**
 * Claim an item ("I'll eat this tonight").
 *
 * Race safety: the check ("is it unclaimed?") and the write ("set claimedBy")
 * happen in ONE findOneAndUpdate. MongoDB applies a single-document update
 * atomically, so if two requests arrive together, the first one matches and
 * sets claimedBy; the second one's filter `claimedBy: null` no longer matches
 * and it gets null back -> 409. No read-then-write window exists.
 */
async function claimItem(user, id) {
  const claimed = await Item.findOneAndUpdate(
    {
      _id: id,
      household: user.household,
      claimedBy: null,
      status: { $in: CLAIMABLE_STATUSES },
      // You can claim your own item, anything marked free, or anything about to go off.
      $or: [{ owner: user._id }, { isShared: true }, { status: 'Use soon' }],
    },
    // Pipeline update so we can record the status *at claim time* atomically.
    [{ $set: { claimedBy: user._id, claimedAt: '$$NOW', claimedWhileStatus: '$status' } }],
    { new: true }
  ).populate(POPULATE);

  if (claimed) return toDTO(claimed);

  // Nothing matched: work out why, for a useful status code.
  const item = await Item.findOne({ _id: id, household: user.household }).populate('claimedBy', 'name');
  if (!item) throw AppError.notFound('Item not found');
  if (item.claimedBy) {
    const mine = String(item.claimedBy._id) === String(user._id);
    throw AppError.conflict(mine ? 'You already claimed this item' : `Already claimed by ${item.claimedBy.name}`);
  }
  if (!CLAIMABLE_STATUSES.includes(item.status)) {
    throw AppError.conflict(`Cannot claim an item that is ${item.status}`);
  }
  throw AppError.forbidden("This isn't yours yet: the owner hasn't marked it free and it isn't near expiry");
}

/** Owner marks an item as free for anyone (or takes that back). */
async function setShared(user, id, shared) {
  const updated = await Item.findOneAndUpdate(
    { _id: id, household: user.household, owner: user._id, status: { $in: ACTIVE_STATUSES } },
    { $set: { isShared: shared } },
    { new: true }
  ).populate(POPULATE);
  if (updated) return toDTO(updated);

  const item = await findScopedOr404(id, user.household);
  if (!ACTIVE_STATUSES.includes(item.status)) throw AppError.conflict(`Item is already ${item.status}`);
  throw AppError.forbidden('Only the owner can mark an item as free for anyone');
}

/** Claimer (or item owner) releases a claim. */
async function releaseClaim(user, id) {
  const updated = await Item.findOneAndUpdate(
    {
      _id: id,
      household: user.household,
      claimedBy: { $ne: null },
      status: { $in: ACTIVE_STATUSES },
      $or: [{ claimedBy: user._id }, { owner: user._id }],
    },
    { $set: { claimedBy: null, claimedAt: null, claimedWhileStatus: null } },
    { new: true }
  ).populate(POPULATE);
  if (updated) return toDTO(updated);

  const item = await findScopedOr404(id, user.household);
  if (!item.claimedBy) throw AppError.conflict('Item is not claimed');
  if (!ACTIVE_STATUSES.includes(item.status)) throw AppError.conflict(`Item is already ${item.status}`);
  throw AppError.forbidden('Only the claimer or the owner can release this claim');
}

/**
 * Mark Eaten / Wasted. Only the owner or the claimer may do it, only once.
 * consumedAt is set here and ONLY here -- that is what arms the 90-day TTL.
 */
async function setConsumedStatus(user, id, status) {
  const updated = await Item.findOneAndUpdate(
    {
      _id: id,
      household: user.household,
      status: { $in: ACTIVE_STATUSES },
      $or: [{ owner: user._id }, { claimedBy: user._id }],
    },
    [
      {
        $set: {
          status: { $literal: status },
          consumedAt: '$$NOW',
          consumedBy: user._id,
          // A "rescue" = eaten while it was in Use soon (now or when claimed).
          rescued:
            status === 'Eaten'
              ? {
                  $or: [{ $eq: ['$status', 'Use soon'] }, { $eq: ['$claimedWhileStatus', 'Use soon'] }],
                }
              : false,
        },
      },
    ],
    { new: true }
  ).populate(POPULATE);
  if (updated) {
    await maybeAutoAddFromItem(updated, user._id);
    return toDTO(updated);
  }

  const item = await findScopedOr404(id, user.household);
  if (!ACTIVE_STATUSES.includes(item.status)) throw AppError.conflict(`Item is already ${item.status}`);
  throw AppError.forbidden('Only the owner or the person who claimed it can update its status');
}

/** Radar: items expiring within `days` days, most urgent first. */
async function listExpiring(user, { days, includeExpired }) {
  const today = todayUTC();
  const cutoff = new Date(today.getTime() + days * 24 * 60 * 60 * 1000);

  const expiryDate = { $lte: cutoff };
  if (includeExpired !== 'true') expiryDate.$gte = today;

  const docs = await Item.find({
    household: user.household,
    status: { $in: ACTIVE_STATUSES },
    expiryDate,
  })
    .sort({ expiryDate: 1, name: 1 })
    .limit(200)
    .populate(POPULATE);

  return { today, days, items: docs.map((d) => toDTO(d, today)) };
}

module.exports = {
  listItems,
  getItem,
  createItem,
  updateItem,
  deleteItem,
  claimItem,
  setShared,
  releaseClaim,
  setConsumedStatus,
  listExpiring,
  toDTO,
};
