const { ZodError } = require('zod');
const mongoose = require('mongoose');
const env = require('../config/env');
const AppError = require('../utils/AppError');

function notFound(req, _res, next) {
  next(AppError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

/** Translate known library errors into { status, message, errors }. */
function normalise(err) {
  if (err instanceof AppError) {
    return { status: err.statusCode, message: err.message, errors: err.details };
  }

  if (err instanceof ZodError) {
    return {
      status: 400,
      message: 'Validation failed',
      errors: err.issues.map((i) => ({ field: i.path.join('.') || null, message: i.message })),
    };
  }

  if (err instanceof mongoose.Error.ValidationError) {
    return {
      status: 400,
      message: 'Validation failed',
      errors: Object.values(err.errors).map((e) => ({ field: e.path, message: e.message })),
    };
  }

  if (err instanceof mongoose.Error.CastError) {
    return { status: 400, message: `Invalid value for ${err.path}` };
  }

  if (err?.code === 11000) {
    const field = Object.keys(err.keyValue || err.keyPattern || {})[0] || 'field';
    return { status: 409, message: `That ${field} is already in use` };
  }

  if (err?.name === 'TokenExpiredError') {
    return { status: 401, message: 'Session expired, please log in again' };
  }
  if (err?.name === 'JsonWebTokenError' || err?.name === 'NotBeforeError') {
    return { status: 401, message: 'Invalid authentication token' };
  }

  // Malformed JSON body from express.json()
  if (err?.type === 'entity.parse.failed') {
    return { status: 400, message: 'Malformed JSON body' };
  }
  if (err?.type === 'entity.too.large') {
    return { status: 413, message: 'Request body too large' };
  }

  return { status: 500, message: 'Something went wrong on our side' };
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  const { status, message, errors } = normalise(err);

  if (status >= 500 && env.nodeEnv !== 'test') {
    // eslint-disable-next-line no-console
    console.error(`[error] ${req.method} ${req.originalUrl}`, err);
  }

  const body = { success: false, message, data: null };
  if (errors) body.errors = errors;
  if (status >= 500 && env.nodeEnv === 'development') body.stack = err.stack;

  res.status(status).json(body);
}

module.exports = { errorHandler, notFound };
