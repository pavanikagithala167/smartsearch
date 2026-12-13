const HttpError = require('../utils/httpError');

/**
 * Validates query parameters for search endpoints:
 * - prefix: required, single non-blank string
 * - limit: optional positive integer (parsed from query string to number)
 * Stores sanitized values in req.validatedQuery without mutating req.query.
 */
function validateSearchQuery(req, res, next) {
  const rawPrefix = req.query.prefix;

  if (rawPrefix === undefined) {
    return next(
      new HttpError(400, 'Query parameter "prefix" is required')
    );
  }

  if (typeof rawPrefix !== 'string' || rawPrefix.trim().length === 0) {
    return next(
      new HttpError(
        400,
        'Invalid query parameter: "prefix" must be a non-empty string'
      )
    );
  }

  let limit;
  const rawLimit = req.query.limit;

  if (rawLimit !== undefined) {
    if (typeof rawLimit !== 'string') {
      return next(
        new HttpError(
          400,
          'Invalid query parameter: "limit" must be a single positive integer'
        )
      );
    }

    const trimmedLimit = rawLimit.trim();
    if (!/^\d+$/.test(trimmedLimit)) {
      return next(
        new HttpError(
          400,
          'Invalid query parameter: "limit" must be a positive integer'
        )
      );
    }

    const parsedLimit = Number(trimmedLimit);
    if (!Number.isSafeInteger(parsedLimit) || parsedLimit <= 0) {
      return next(
        new HttpError(
          400,
          'Invalid query parameter: "limit" must be a positive integer'
        )
      );
    }

    limit = parsedLimit;
  }

  req.validatedQuery = {
    prefix: rawPrefix.trimStart(),
    limit,
  };

  return next();
}

module.exports = validateSearchQuery;
