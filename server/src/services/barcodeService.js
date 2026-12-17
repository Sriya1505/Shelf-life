const AppError = require('../utils/AppError');
const { CATEGORIES, UNITS } = require('../constants');

const OFF_BASE = 'https://world.openfoodfacts.org/api/v2/product';

const CATEGORY_KEYWORDS = [
  ['Dairy', ['milk', 'dairy', 'cheese', 'yogurt', 'curd', 'butter', 'paneer', 'cream']],
  ['Produce', ['vegetable', 'fruit', 'produce', 'herb', 'salad', 'fresh']],
  ['Meat', ['meat', 'poultry', 'chicken', 'fish', 'seafood', 'egg']],
  ['Bakery', ['bread', 'bakery', 'pastry', 'biscuit', 'bun', 'cake']],
  ['Grains', ['rice', 'pasta', 'noodle', 'cereal', 'oat', 'flour', 'grain', 'pulse', 'lentil']],
  ['Snacks', ['snack', 'chip', 'crisp', 'chocolate', 'cookie', 'nut', 'candy']],
  ['Beverages', ['beverage', 'drink', 'juice', 'soda', 'tea', 'coffee', 'water']],
  ['Frozen', ['frozen', 'ice-cream']],
  ['Condiments', ['sauce', 'condiment', 'spice', 'oil', 'vinegar', 'jam', 'spread', 'honey']],
];

function mapCategory(tags = []) {
  const joined = tags.join(' ').toLowerCase();
  for (const [category, words] of CATEGORY_KEYWORDS) {
    if (words.some((w) => joined.includes(w))) return category;
  }
  return CATEGORIES.includes('Other') ? 'Other' : CATEGORIES[0];
}

function parseQuantity(raw) {
  if (!raw || typeof raw !== 'string') return { quantity: 1, unit: 'pcs' };
  const m = /(\d+(?:[.,]\d+)?)\s*(kg|g|ml|l|pcs|pack|dozen)\b/i.exec(raw);
  if (!m) return { quantity: 1, unit: 'pcs' };
  const qty = Number(m[1].replace(',', '.'));
  const unit = m[2].toLowerCase();
  if (!Number.isFinite(qty) || qty <= 0 || !UNITS.includes(unit)) {
    return { quantity: 1, unit: 'pcs' };
  }
  return { quantity: qty, unit };
}

/**
 * Look up a product barcode using the public Open Food Facts v2 API.
 * Maps product metadata to ShelfLife's category/quantity/unit fields.
 */
async function lookupBarcode(code) {
  const url = `${OFF_BASE}/${encodeURIComponent(code)}.json?fields=product_name,brands,quantity,categories_tags`;
  let res;
  try {
    res = await fetch(url, {
      headers: { 'User-Agent': 'ShelfLife/1.0 (https://github.com/Sriya1505/Shelf-life)' },
      signal: AbortSignal.timeout(6000),
    });
  } catch {
    throw new AppError('Could not reach Open Food Facts API', 502);
  }

  if (res.status === 404) {
    throw AppError.notFound('No product found for that barcode');
  }
  if (!res.ok) {
    throw new AppError('Open Food Facts lookup failed', 502);
  }

  const body = await res.json();
  if (body?.status !== 1 || !body?.product) {
    throw AppError.notFound('No product found for that barcode');
  }

  const p = body.product;
  const rawName = (p.product_name || p.brands || '').trim();
  if (!rawName) {
    throw AppError.notFound('Barcode found, but product name is missing');
  }

  const { quantity, unit } = parseQuantity(p.quantity);
  return {
    barcode: code,
    name: rawName.slice(0, 80),
    category: mapCategory(p.categories_tags),
    quantity,
    unit,
    brand: (p.brands || '').trim() || null,
  };
}

module.exports = { lookupBarcode, mapCategory, parseQuantity };
