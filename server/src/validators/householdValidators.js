const { z } = require('./common');

const createHouseholdSchema = z.object({
  name: z.string().trim().min(2, 'Household name must be at least 2 characters').max(60),
});

const joinHouseholdSchema = z.object({
  inviteCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{6}$/, 'Invite code must be 6 letters/numbers'),
});

module.exports = { createHouseholdSchema, joinHouseholdSchema };
