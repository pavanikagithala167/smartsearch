const db = require('../../db/database');

/**
 * Computes inventory analytics directly in SQLite using SQL aggregation queries
 * without loading all product rows into JavaScript memory.
 *
 * @returns {{
 *   totalProducts: number,
 *   inStockProducts: number,
 *   outOfStockProducts: number,
 *   categoryCounts: Array<{ category: string, count: number }>,
 *   brandCounts: Array<{ brand: string, count: number }>
 * }}
 */
function getInventoryAnalytics() {
  const stockSummaryStmt = db.prepare(`
    SELECT
      COUNT(*) AS totalProducts,
      COALESCE(SUM(CASE WHEN stock_quantity > 0 THEN 1 ELSE 0 END), 0) AS inStockProducts,
      COALESCE(SUM(CASE WHEN stock_quantity = 0 THEN 1 ELSE 0 END), 0) AS outOfStockProducts
    FROM products
  `);

  const categoryCountsStmt = db.prepare(`
    SELECT
      category,
      COUNT(*) AS count
    FROM products
    GROUP BY category
    ORDER BY count DESC, category ASC
  `);

  const brandCountsStmt = db.prepare(`
    SELECT
      brand,
      COUNT(*) AS count
    FROM products
    GROUP BY brand
    ORDER BY count DESC, brand ASC
  `);

  const stockSummary = stockSummaryStmt.get() || {};
  const categoryCounts = categoryCountsStmt.all().map((row) => ({
    category: row.category,
    count: Number(row.count) || 0,
  }));
  const brandCounts = brandCountsStmt.all().map((row) => ({
    brand: row.brand,
    count: Number(row.count) || 0,
  }));

  return {
    totalProducts: Number(stockSummary.totalProducts) || 0,
    inStockProducts: Number(stockSummary.inStockProducts) || 0,
    outOfStockProducts: Number(stockSummary.outOfStockProducts) || 0,
    categoryCounts,
    brandCounts,
  };
}

module.exports = {
  getInventoryAnalytics,
};
