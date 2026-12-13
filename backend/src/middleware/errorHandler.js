const HttpError = require('../utils/httpError');

/**
 * Handles requests to unknown routes with a consistent JSON 404 response.
 */
function notFoundHandler(req, res, next) {
  next(new HttpError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

/**
 * Centralized Express error handler.
 * Sends safe messages for expected 4xx errors and hides internal DB/server details on 500 errors.
 */
function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
    });
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      success: false,
      message: 'Invalid JSON in request body',
    });
  }

  // Log internal details on the server only; never expose DB/stack details to clients
  console.error('Unhandled server error:', err);

  return res.status(500).json({
    success: false,
    message: 'Internal server error',
  });
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
