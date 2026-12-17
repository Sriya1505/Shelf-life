/**
 * Operational error with an HTTP status code. Anything thrown as an AppError
 * is considered "expected" and its message is safe to show to the client.
 */
class AppError extends Error {
  constructor(message, statusCode = 500, details) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace?.(this, this.constructor);
  }

  static badRequest(msg = 'Bad request', details) {
    return new AppError(msg, 400, details);
  }

  static unauthorized(msg = 'Authentication required') {
    return new AppError(msg, 401);
  }

  static forbidden(msg = 'You are not allowed to do that') {
    return new AppError(msg, 403);
  }

  static notFound(msg = 'Resource not found') {
    return new AppError(msg, 404);
  }

  static conflict(msg = 'Conflict') {
    return new AppError(msg, 409);
  }
}

module.exports = AppError;
