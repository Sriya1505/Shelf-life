const { z } = require('./common');

const suggestionsQuery = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

const wasteReportQuery = z.object({
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Month must be YYYY-MM')
    .optional(),
});

module.exports = { suggestionsQuery, wasteReportQuery };
