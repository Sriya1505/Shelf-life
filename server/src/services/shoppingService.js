const ShoppingItem = require('../models/ShoppingItem');
const Item = require('../models/Item');
const AppError = require('../utils/AppError');
const { ACTIVE_STATUSES, CONSUMED_STATUSES } = require('../constants');

function normaliseName(name) {
  return String(name || '').trim().toLowerCase();
}

/**
 * Automatically add a consumed item to the household shopping list if:
 *  - no active item with the same name remains on the shelves, and
 *  - no unchecked shopping list item with the same name already exists.
 */
async function maybeAutoAddFromItem(item, userId) {
  const key = normaliseName(item.name);
  if (!key) return null;

  const [activeItems, uncheckedList] = await Promise.all([
    Item.find({ household: item.household, status: { $in: ACTIVE_STATUSES } }).select('name').lean(),
    ShoppingItem.find({ household: item.household, checked: false }).select('name').lean(),
  ]);

  const hasActive = activeItems.some((a) => normaliseName(a.name) === key);
  const onList = uncheckedList.some((s) => normaliseName(s.name) === key);
  if (hasActive || onList) return null;

  return ShoppingItem.create({
    household: item.household,
    name: item.name.trim(),
    category: item.category || 'Other',
    quantity: item.quantity || 1,
    unit: item.unit || 'pcs',
    source: 'auto',
    checked: false,
    addedBy: userId,
  });
}

async function listShoppingItems(user) {
  return ShoppingItem.find({ household: user.household })
    .sort({ checked: 1, createdAt: -1 })
    .populate('addedBy', 'name');
}

async function addShoppingItem(user, data) {
  const doc = await ShoppingItem.create({
    ...data,
    household: user.household,
    source: 'manual',
    addedBy: user._id,
  });
  return doc.populate('addedBy', 'name');
}

async function updateShoppingItem(user, id, data) {
  const updated = await ShoppingItem.findOneAndUpdate(
    { _id: id, household: user.household },
    { $set: data },
    { new: true }
  ).populate('addedBy', 'name');
  if (!updated) throw AppError.notFound('Shopping list item not found');
  return updated;
}

async function deleteShoppingItem(user, id) {
  const deleted = await ShoppingItem.findOneAndDelete({ _id: id, household: user.household });
  if (!deleted) throw AppError.notFound('Shopping list item not found');
}

async function clearChecked(user) {
  const res = await ShoppingItem.deleteMany({ household: user.household, checked: true });
  return { deletedCount: res.deletedCount };
}

/**
 * Scan recently consumed (Eaten/Wasted) pantry items and add any missing
 * staples that aren't currently active in the pantry or already unchecked.
 */
async function syncFromConsumed(user) {
  const [consumed, active, unchecked] = await Promise.all([
    Item.find({ household: user.household, status: { $in: CONSUMED_STATUSES } })
      .sort({ consumedAt: -1 })
      .limit(50)
      .lean(),
    Item.find({ household: user.household, status: { $in: ACTIVE_STATUSES } }).select('name').lean(),
    ShoppingItem.find({ household: user.household, checked: false }).select('name').lean(),
  ]);

  const seen = new Set([
    ...active.map((a) => normaliseName(a.name)),
    ...unchecked.map((s) => normaliseName(s.name)),
  ]);

  const toCreate = [];
  for (const item of consumed) {
    const key = normaliseName(item.name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    toCreate.push({
      household: user.household,
      name: item.name.trim(),
      category: item.category || 'Other',
      quantity: item.quantity || 1,
      unit: item.unit || 'pcs',
      source: 'auto',
      checked: false,
      addedBy: user._id,
    });
  }

  if (toCreate.length) {
    await ShoppingItem.insertMany(toCreate);
  }
  const items = await listShoppingItems(user);
  return { added: toCreate.length, items };
}

module.exports = {
  maybeAutoAddFromItem,
  listShoppingItems,
  addShoppingItem,
  updateShoppingItem,
  deleteShoppingItem,
  clearChecked,
  syncFromConsumed,
};
