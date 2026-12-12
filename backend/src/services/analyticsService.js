const analyticsRepository = require('../repositories/analyticsRepository');

/**
 * Retrieves aggregated product and inventory analytics from SQLite.
 * @returns {{
 *   totalProducts: number,
 *   inStockProducts: number,
 *   outOfStockProducts: number,
 *   categoryCounts: Array<{ category: string, count: number }>,
 *   brandCounts: Array<{ brand: string, count: number }>
 * }}
 */
function getAnalyticsSummary() {
  return analyticsRepository.getInventoryAnalytics();
}

module.exports = {
  getAnalyticsSummary,
};
