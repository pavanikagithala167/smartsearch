const HttpError = require('../utils/httpError');

const ALLOWED_FILTERS = ['category', 'brand'];

/**
 * Validates optional `category` and `brand` query parameters for GET /api/products.
 * - Rejects non-string values (such as repeated params like ?category=a&category=b)
 * - Trims leading/trailing spaces
 * - Treats empty strings as no filter
 */
function validateProductQuery(req, res, next) {
  const sanitized = {};

  for (const field of ALLOWED_FILTERS) {
    const rawValue = req.query[field];

    if (rawValue === undefined) {
      continue;
    }

    if (typeof rawValue !== 'string') {
      return next(
        new HttpError(
          400,
          `Invalid query parameter: "${field}" must be a single string value`
        )
      );
    }

    const trimmed = rawValue.trim();
    if (trimmed.length > 0) {
      sanitized[field] = trimmed;
    }
  }

  req.validatedQuery = sanitized;
  return next();
}

module.exports = validateProductQuery;
