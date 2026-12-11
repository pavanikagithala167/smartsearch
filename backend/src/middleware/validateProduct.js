const HttpError = require('../utils/httpError');

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function parsePositiveId(rawId) {
  if (typeof rawId !== 'string' || !/^\d+$/.test(rawId)) {
    return null;
  }

  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id <= 0) {
    return null;
  }

  return id;
}

function validateNonEmptyString(value, fieldName, errors) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    errors.push(`"${fieldName}" must be a non-empty string`);
    return null;
  }
  return value.trim();
}

function validatePrice(value, errors) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    errors.push('"price" must be a non-negative number');
    return null;
  }
  return value;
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
  const cleanPrice = validatePrice(price, errors);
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
    price: cleanPrice,
    stockQuantity: cleanStock,
    popularityScore: cleanPopularity,
    searchFrequency: cleanSearchFrequency,
  };

  return next();
}

/**
 * Validates :id param and request body for PATCH /api/products/:id.
 * Updates only product detail fields (never stockQuantity).
 */
function validateUpdateProduct(req, res, next) {
  const id = parsePositiveId(req.params.id);
  if (id === null) {
    return next(
      new HttpError(400, 'Invalid product ID: "id" must be a positive integer')
    );
  }

  if (!isPlainObject(req.body)) {
    return next(new HttpError(400, 'Request body must be a JSON object'));
  }

  if (Object.keys(req.body).length === 0) {
    return next(
      new HttpError(
        400,
        'Request body cannot be empty; provide at least one product field to update'
      )
    );
  }

  if (req.body.stockQuantity !== undefined) {
    return next(
      new HttpError(
        400,
        '"stockQuantity" cannot be updated through this endpoint; use PATCH /api/products/:id/stock'
      )
    );
  }

  const errors = [];
  const updates = {};

  const stringFields = ['name', 'category', 'brand'];
  for (const field of stringFields) {
    if (req.body[field] !== undefined) {
      const clean = validateNonEmptyString(req.body[field], field, errors);
      if (clean !== null) {
        updates[field] = clean;
      }
    }
  }

  if (req.body.price !== undefined) {
    const cleanPrice = validatePrice(req.body.price, errors);
    if (cleanPrice !== null) {
      updates.price = cleanPrice;
    }
  }

  const intFields = ['popularityScore', 'searchFrequency'];
  for (const field of intFields) {
    if (req.body[field] !== undefined) {
      const cleanInt = validateNonNegativeInteger(req.body[field], field, errors);
      if (cleanInt !== null) {
        updates[field] = cleanInt;
      }
    }
  }

  if (errors.length > 0) {
    return next(new HttpError(400, `Validation failed: ${errors.join('; ')}`));
  }

  if (Object.keys(updates).length === 0) {
    return next(
      new HttpError(
        400,
        'No valid updatable fields provided. Allowed fields: name, category, brand, price, popularityScore, searchFrequency'
      )
    );
  }

  req.validatedProductUpdate = {
    id,
    updates,
  };

  return next();
}

/**
 * Validates :id param and request body for PATCH /api/products/:id/stock.
 */
function validateStockUpdate(req, res, next) {
  const id = parsePositiveId(req.params.id);
  if (id === null) {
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
  validateUpdateProduct,
  validateStockUpdate,
};
