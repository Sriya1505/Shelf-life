const { z, dateOnly } = require('./common');
const { CATEGORIES, UNITS, LOCATIONS, ITEM_STATUSES } = require('../constants');

const itemBase = {
  name: z.string().trim().min(1, 'Name is required').max(80),
  category: z.enum(CATEGORIES).default('Other'),
  quantity: z.coerce
    .number({ invalid_type_error: 'Quantity must be a number' })
    .positive('Quantity must be greater than 0')
    .max(100000, 'Quantity is unrealistically large'),
  unit: z.enum(UNITS).default('pcs'),
  location: z.enum(LOCATIONS).default('fridge'),
  expiryDate: dateOnly,
  isShared: z.boolean().default(false),
};

// `status`, `owner`, `household`, `claimedBy` are deliberately NOT accepted:
// the server derives them. .strict() makes extra keys a 400 instead of silently ignored.
const createItemSchema = z.object(itemBase).strict();

const updateItemSchema = z
  .object({
    name: itemBase.name,
    category: z.enum(CATEGORIES),
    quantity: itemBase.quantity,
    unit: z.enum(UNITS),
    location: z.enum(LOCATIONS),
    expiryDate: dateOnly,
    isShared: z.boolean(),
  })
  .partial()
  .strict()
  .refine((obj) => Object.keys(obj).length > 0, { message: 'Provide at least one field to update' });

const listItemsQuery = z.object({
  status: z.enum(ITEM_STATUSES).optional(),
  location: z.enum(LOCATIONS).optional(),
  category: z.enum(CATEGORIES).optional(),
  q: z.string().trim().max(80).optional(),
  mine: z.enum(['true', 'false']).optional(),
  includeConsumed: z.enum(['true', 'false']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.enum(['expiryDate', '-expiryDate', 'name', '-createdAt']).default('expiryDate'),
});

const expiringQuery = z.object({
  days: z.coerce.number().int().min(0).max(30).default(3),
  includeExpired: z.enum(['true', 'false']).default('false'),
});

const claimSchema = z
  .object({
    shared: z.boolean().optional(),
  })
  .strict();

const statusSchema = z
  .object({
    status: z.enum(['Eaten', 'Wasted'], {
      errorMap: () => ({ message: "Status must be 'Eaten' or 'Wasted'" }),
    }),
  })
  .strict();

const barcodeParams = z.object({
  code: z.string().trim().regex(/^\d{8,14}$/, 'Barcode must be 8 to 14 digits'),
});

module.exports = {
  createItemSchema,
  updateItemSchema,
  listItemsQuery,
  expiringQuery,
  claimSchema,
  statusSchema,
  barcodeParams,
};
