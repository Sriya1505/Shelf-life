/** Shared enums. Imported by models AND validators so they can never drift apart. */
module.exports = {
  ROLES: ['owner', 'member'],
  ITEM_STATUSES: ['Fresh', 'Use soon', 'Expired', 'Eaten', 'Wasted'],
  ACTIVE_STATUSES: ['Fresh', 'Use soon', 'Expired'],
  CLAIMABLE_STATUSES: ['Fresh', 'Use soon'],
  CONSUMED_STATUSES: ['Eaten', 'Wasted'],
  CATEGORIES: [
    'Dairy',
    'Produce',
    'Meat',
    'Bakery',
    'Grains',
    'Snacks',
    'Beverages',
    'Frozen',
    'Condiments',
    'Other',
  ],
  UNITS: ['pcs', 'g', 'kg', 'ml', 'l', 'pack', 'dozen'],
  LOCATIONS: ['fridge', 'shelf', 'freezer'],
  CONSUMED_TTL_DAYS: 90,
};
