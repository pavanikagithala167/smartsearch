const benchmarkService = require('../services/benchmarkService');

/**
 * GET /api/benchmark
 * Returns the saved Trie vs Linear Search benchmark results from results.json.
 */
function getBenchmark(req, res, next) {
  try {
    const benchmarkData = benchmarkService.getBenchmarkResults();

    res.status(200).json({
      success: true,
      data: benchmarkData,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getBenchmark,
};
