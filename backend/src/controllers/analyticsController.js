const analyticsService = require('../services/analyticsService');

/**
 * GET /api/analytics
 * Returns real-time inventory, category, and brand analytics aggregated from SQLite.
 */
function getAnalytics(req, res, next) {
  try {
    const analytics = analyticsService.getAnalyticsSummary();

    res.status(200).json({
      success: true,
      data: analytics,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getAnalytics,
};
