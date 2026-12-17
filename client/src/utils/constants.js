// Mirrors server/src/constants.js so client-side validation matches the API.
export const CATEGORIES = [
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
];
export const UNITS = ['pcs', 'g', 'kg', 'ml', 'l', 'pack', 'dozen'];
export const LOCATIONS = ['fridge', 'shelf', 'freezer'];
export const STATUSES = ['Fresh', 'Use soon', 'Expired', 'Eaten', 'Wasted'];
export const ACTIVE_STATUSES = ['Fresh', 'Use soon', 'Expired'];
export const CLAIMABLE_STATUSES = ['Fresh', 'Use soon'];

export const LOCATION_ICONS = { fridge: '🧊', shelf: '🗄️', freezer: '❄️' };
export const CATEGORY_ICONS = {
  Dairy: '🥛',
  Produce: '🥬',
  Meat: '🍗',
  Bakery: '🍞',
  Grains: '🌾',
  Snacks: '🍪',
  Beverages: '🧃',
  Frozen: '🧊',
  Condiments: '🧂',
  Other: '📦',
};
