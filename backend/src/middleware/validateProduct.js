const HttpError = require('../utils/httpError');

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validateNonEmptyString(value, fieldName, errors) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    errors.push(`"${fieldName}" must be a non-empty string`);
    return null;
  }
  return value.trim();
}

function validateNonNegativeInteger(value, fieldName, errors) {
  if (!Number.isInteger(value) || value < 0) {
    errors.push(`"${fieldName}" must be a non-negative integer`);
    return null;
  }
  return value;
}

/**
 * Validates request body for POST /api/products.
 */
function validateCreateProduct(req, res, next) {
  if (!isPlainObject(req.body)) {
    return next(new HttpError(400, 'Request body must be a JSON object'));
  }

  const errors = [];
  const {
    name,
    category,
    brand,
    price,
    stockQuantity,
    popularityScore,
    searchFrequency,
  } = req.body;

  const cleanName = validateNonEmptyString(name, 'name', errors);
  const cleanCategory = validateNonEmptyString(category, 'category', errors);
  const cleanBrand = validateNonEmptyString(brand, 'brand', errors);

  if (typeof price !== 'number' || !Number.isFinite(price) || price < 0) {
    errors.push('"price" must be a non-negative number');
  }

  const cleanStock = validateNonNegativeInteger(stockQuantity, 'stockQuantity', errors);
  const cleanPopularity = validateNonNegativeInteger(
    popularityScore,
    'popularityScore',
    errors
  );

  let cleanSearchFrequency = 0;
  if (searchFrequency !== undefined) {
    cleanSearchFrequency = validateNonNegativeInteger(
      searchFrequency,
      'searchFrequency',
      errors
    );
  }

  if (errors.length > 0) {
    return next(new HttpError(400, `Validation failed: ${errors.join('; ')}`));
  }

  req.validatedProduct = {
    name: cleanName,
    category: cleanCategory,
    brand: cleanBrand,
    price,
    stockQuantity: cleanStock,
    popularityScore: cleanPopularity,
    searchFrequency: cleanSearchFrequency,
  };

  return next();
}

/**
 * Validates :id param and request body for PATCH /api/products/:id/stock.
 */
function validateStockUpdate(req, res, next) {
  const rawId = req.params.id;
  if (typeof rawId !== 'string' || !/^\d+$/.test(rawId)) {
    return next(
      new HttpError(400, 'Invalid product ID: "id" must be a positive integer')
    );
  }

  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id <= 0) {
    return next(
      new HttpError(400, 'Invalid product ID: "id" must be a positive integer')
    );
  }

  if (!isPlainObject(req.body)) {
    return next(new HttpError(400, 'Request body must be a JSON object'));
  }

  const { stockQuantity } = req.body;
  if (!Number.isInteger(stockQuantity) || stockQuantity < 0) {
    return next(
      new HttpError(
        400,
        'Validation failed: "stockQuantity" must be a non-negative integer'
      )
    );
  }

  req.validatedStockUpdate = {
    id,
    stockQuantity,
  };

  return next();
}

module.exports = {
  validateCreateProduct,
  validateStockUpdate,
};
