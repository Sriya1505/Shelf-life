const { z } = require('./common');
const { CATEGORIES, UNITS } = require('../constants');

const createShoppingItemSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required').max(80),
    category: z.enum(CATEGORIES).default('Other'),
    quantity: z.coerce
      .number({ invalid_type_error: 'Quantity must be a number' })
      .positive('Quantity must be greater than 0')
      .max(100000)
      .default(1),
    unit: z.enum(UNITS).default('pcs'),
  })
  .strict();

const updateShoppingItemSchema = z
  .object({
    checked: z.boolean().optional(),
    quantity: z.coerce.number().positive('Quantity must be greater than 0').max(100000).optional(),
  })
  .strict()
  .refine((obj) => Object.keys(obj).length > 0, { message: 'Provide at least one field to update' });

module.exports = { createShoppingItemSchema, updateShoppingItemSchema };
