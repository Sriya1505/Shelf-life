const crypto = require('crypto');
const Household = require('../models/Household');
const User = require('../models/User');
const Item = require('../models/Item');
const ShoppingItem = require('../models/ShoppingItem');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const { ACTIVE_STATUSES } = require('../constants');

// No 0/O/1/I so codes are easy to read out loud.
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateInviteCode(length = 6) {
  let code = '';
  for (let i = 0; i < length; i += 1) {
    code += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
  }
  return code;
}

/** Retry on the (tiny) chance of an inviteCode collision on the unique index. */
async function withUniqueCode(fn, attempts = 5) {
  for (let i = 0; i < attempts; i += 1) {
    try {
      return await fn(generateInviteCode());
    } catch (err) {
      const isCodeClash = err?.code === 11000 && err.keyPattern?.inviteCode;
      if (!isCodeClash || i === attempts - 1) throw err;
    }
  }
  return null;
}

function populated(householdId) {
  return Household.findById(householdId).populate('members.user', 'name email');
}

const createHousehold = asyncHandler(async (req, res) => {
  if (req.user.household) throw AppError.conflict('You already belong to a household');

  const household = await withUniqueCode((inviteCode) =>
    Household.create({
      name: req.body.name,
      inviteCode,
      members: [{ user: req.user._id, role: 'owner' }],
    })
  );

  // Atomic "only if still household-less" guard against double-submits.
  const { modifiedCount } = await User.updateOne(
    { _id: req.user._id, household: null },
    { $set: { household: household._id } }
  );
  if (modifiedCount === 0) {
    await household.deleteOne();
    throw AppError.conflict('You already belong to a household');
  }

  sendSuccess(res, { status: 201, message: 'Household created', data: await populated(household._id) });
});

const joinHousehold = asyncHandler(async (req, res) => {
  const household = await Household.findOne({ inviteCode: req.body.inviteCode });
  if (!household) throw AppError.notFound('No household found with that invite code');

  if (req.user.household) throw AppError.conflict('You already belong to a household');

  const { modifiedCount } = await User.updateOne(
    { _id: req.user._id, household: null },
    { $set: { household: household._id } }
  );
  if (modifiedCount === 0) throw AppError.conflict('You already belong to a household');

  await Household.updateOne(
    { _id: household._id, 'members.user': { $ne: req.user._id } },
    { $push: { members: { user: req.user._id, role: 'member' } } }
  );

  sendSuccess(res, { message: `Joined ${household.name}`, data: await populated(household._id) });
});

const getMyHousehold = asyncHandler(async (req, res) => {
  const household = await populated(req.user.household);
  if (!household) throw AppError.notFound('Household not found');
  sendSuccess(res, { data: { household, myRole: household.roleOf(req.user._id) } });
});

const leaveHousehold = asyncHandler(async (req, res) => {
  const household = await Household.findById(req.user.household);
  if (!household) throw AppError.notFound('Household not found');

  const role = household.roleOf(req.user._id);
  const others = household.members.filter((m) => String(m.user) !== String(req.user._id));

  if (role === 'owner' && others.length > 0) {
    throw AppError.conflict('The owner cannot leave while other members remain');
  }

  if (others.length === 0) {
    // Last person out: remove the household and its data entirely.
    await Promise.all([
      Item.deleteMany({ household: household._id }),
      ShoppingItem.deleteMany({ household: household._id }),
    ]);
    await household.deleteOne();
  } else {
    await Household.updateOne({ _id: household._id }, { $pull: { members: { user: req.user._id } } });
    // Release anything this member had claimed so others can take it.
    await Item.updateMany(
      { household: household._id, claimedBy: req.user._id, status: { $in: ACTIVE_STATUSES } },
      { $set: { claimedBy: null, claimedAt: null, claimedWhileStatus: null } }
    );
  }

  await User.updateOne({ _id: req.user._id }, { $set: { household: null } });
  sendSuccess(res, { message: 'You left the household' });
});

const regenerateInviteCode = asyncHandler(async (req, res) => {
  const updated = await withUniqueCode((inviteCode) =>
    Household.findByIdAndUpdate(req.household._id, { $set: { inviteCode } }, { new: true })
  );
  sendSuccess(res, { message: 'Invite code regenerated', data: { inviteCode: updated.inviteCode } });
});

module.exports = {
  createHousehold,
  joinHousehold,
  getMyHousehold,
  leaveHousehold,
  regenerateInviteCode,
  generateInviteCode,
};
