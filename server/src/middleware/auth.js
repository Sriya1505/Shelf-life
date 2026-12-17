const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const Household = require('../models/Household');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

function signToken(userId) {
  return jwt.sign({ sub: String(userId) }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

/**
 * Verifies the Bearer token and loads the user fresh from the DB. We do NOT
 * trust a household id inside the token: membership can change (join/leave)
 * after the token was issued, so the DB is the source of truth.
 */
const protect = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw AppError.unauthorized('Authentication required');
  }

  const payload = jwt.verify(token, env.jwtSecret); // throws -> errorHandler maps to 401
  const user = await User.findById(payload.sub);
  if (!user) throw AppError.unauthorized('User no longer exists');

  req.user = user;
  next();
});

/** Household-scoped routes need the user to belong to a household. */
const requireHousehold = (req, _res, next) => {
  if (!req.user?.household) {
    return next(AppError.forbidden('Join or create a household first'));
  }
  return next();
};

/** Restrict to a household role, e.g. requireRole('owner'). */
const requireRole = (...roles) =>
  asyncHandler(async (req, _res, next) => {
    const household = await Household.findById(req.user.household);
    if (!household) throw AppError.notFound('Household not found');
    const role = household.roleOf(req.user._id);
    if (!roles.includes(role)) throw AppError.forbidden(`Only a household ${roles.join('/')} can do that`);
    req.household = household;
    next();
  });

module.exports = { protect, requireHousehold, requireRole, signToken };
