const db = require('../../db/database');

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
      id,
      name,
      category,
      brand,
      price,
      stock_quantity AS stockQuantity,
      popularity_score AS popularityScore,
      search_frequency AS searchFrequency
    FROM products
    ${whereClause}
    ORDER BY id ASC
  `;

  const stmt = db.prepare(sql);
  return stmt.all(...params);
}

module.exports = {
  getProducts,
};
