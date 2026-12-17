/**
 * Wraps an async route handler so rejected promises reach the central
 * error middleware instead of becoming unhandled rejections (Express 4
 * does not do this on its own).
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = asyncHandler;
