const { z } = require('zod');
const mongoose = require('mongoose');
const { parseDateOnly } = require('../utils/dates');

const objectId = z
  .string()
  .refine((v) => mongoose.isValidObjectId(v), { message: 'Invalid id' });

const idParams = z.object({ id: objectId });

/** "YYYY-MM-DD" string -> UTC-midnight Date, rejecting impossible dates like 2026-02-30. */
const dateOnly = z
  .string({ required_error: 'Date is required', invalid_type_error: 'Date must be a string' })
  .transform((value, ctx) => {
    const date = parseDateOnly(value);
    if (!date) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Must be a valid date (YYYY-MM-DD)' });
      return z.NEVER;
    }
    return date;
  });

module.exports = { z, objectId, idParams, dateOnly };
