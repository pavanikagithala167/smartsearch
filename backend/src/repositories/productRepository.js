const db = require('../../db/database');
const HttpError = require('../utils/httpError');

const PRODUCT_COLUMNS = `
  id,
  name,
  category,
  brand,
  price,
  stock_quantity AS stockQuantity,
  popularity_score AS popularityScore,
  search_frequency AS searchFrequency
`;

function isUniqueConstraintError(error) {
  if (!error || error.code !== 'ERR_SQLITE_ERROR') {
    return false;
  }

  return (
    error.errcode === 1555 ||
    error.errcode === 2067 ||
    /UNIQUE constraint failed|PRIMARY KEY constraint failed/i.test(error.message)
  );
}

/**
 * Fetch products from SQLite with optional category and brand filters.
 * Uses parameterized SQL queries to prevent SQL injection.
 */
function getProducts({ category, brand } = {}) {
  const conditions = [];
  const params = [];

  if (category) {
    conditions.push('category = ? COLLATE NOCASE');
    params.push(category);
  }

  if (brand) {
    conditions.push('brand = ? COLLATE NOCASE');
    params.push(brand);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const sql = `
    SELECT
      ${PRODUCT_COLUMNS}
    FROM products
    ${whereClause}
    ORDER BY id ASC
  `;

  const stmt = db.prepare(sql);
  return stmt.all(...params);
}

/**
 * Fetch a single product by its integer primary key ID.
 */
function getProductById(id) {
  const stmt = db.prepare(`
    SELECT
      ${PRODUCT_COLUMNS}
    FROM products
    WHERE id = ?
  `);

  return stmt.get(id) || null;
}

/**
 * Insert a new product and return the created record in camelCase format.
 */
function createProduct({
  name,
  category,
  brand,
  price,
  stockQuantity,
  popularityScore,
  searchFrequency = 0,
}) {
  const stmt = db.prepare(`
    INSERT INTO products (
      name,
      category,
      brand,
      price,
      stock_quantity,
      popularity_score,
      search_frequency
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  try {
    const result = stmt.run(
      name,
      category,
      brand,
      price,
      stockQuantity,
      popularityScore,
      searchFrequency
    );

    return getProductById(Number(result.lastInsertRowid));
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new HttpError(
        409,
        'Product conflict: a product with this unique identifier already exists'
      );
    }
    throw error;
  }
}

const UPDATABLE_COLUMN_MAP = {
  name: 'name',
  category: 'category',
  brand: 'brand',
  price: 'price',
  popularityScore: 'popularity_score',
  searchFrequency: 'search_frequency',
};

/**
 * Update allowed product detail fields (excluding stock_quantity) by ID.
 * Returns the updated product or null if no matching product exists.
 */
function updateProduct(id, updates) {
  const setClauses = [];
  const params = [];

  for (const [field, column] of Object.entries(UPDATABLE_COLUMN_MAP)) {
    if (updates[field] !== undefined) {
      setClauses.push(`${column} = ?`);
      params.push(updates[field]);
    }
  }

  if (setClauses.length === 0) {
    return null;
  }

  params.push(id);

  const stmt = db.prepare(`
    UPDATE products
    SET ${setClauses.join(', ')}
    WHERE id = ?
  `);

  const result = stmt.run(...params);
  if (result.changes === 0) {
    return null;
  }

  return getProductById(id);
}

/**
 * Update only stock_quantity for a product by ID. Returns updated product or null if not found.
 */
function updateProductStock(id, stockQuantity) {
  const stmt = db.prepare(`
    UPDATE products
    SET stock_quantity = ?
    WHERE id = ?
  `);

  const result = stmt.run(stockQuantity, id);
  if (result.changes === 0) {
    return null;
  }

  return getProductById(id);
}

module.exports = {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  updateProductStock,
};
