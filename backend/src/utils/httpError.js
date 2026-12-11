/**
 * Custom error class for expected HTTP errors (400, 404, etc.).
 * Keeps user-facing HTTP status codes separate from unexpected 500 errors.
 */
class HttpError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.name = 'HttpError';
    this.statusCode = statusCode;
  }
}

module.exports = HttpError;
