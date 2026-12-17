const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Household = require('../models/Household');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const { signToken } = require('../middleware/auth');

const BCRYPT_COST = process.env.NODE_ENV === 'test' ? 4 : 12; // cheap hashes keep the test suite fast

// Used to make "unknown email" take as long as "wrong password" (no user enumeration by timing).
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_COST);

async function buildSession(user) {
  const household = user.household
    ? await Household.findById(user.household).populate('members.user', 'name email')
    : null;
  return { token: signToken(user._id), user: user.toJSON(), household };
}

const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  if (await User.exists({ email })) {
    throw AppError.conflict('An account with that email already exists');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  // A concurrent duplicate still hits the unique index -> 11000 -> 409 in errorHandler.
  const user = await User.create({ name, email, passwordHash });

  sendSuccess(res, { status: 201, message: 'Account created', data: await buildSession(user) });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+passwordHash');

  const ok = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);
  if (!user || !ok) {
    throw AppError.unauthorized('Invalid email or password');
  }

  sendSuccess(res, { message: 'Logged in', data: await buildSession(user) });
});

const me = asyncHandler(async (req, res) => {
  const session = await buildSession(req.user);
  delete session.token;
  sendSuccess(res, { data: session });
});

module.exports = { register, login, me };
