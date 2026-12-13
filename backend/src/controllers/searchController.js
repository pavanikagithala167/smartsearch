const searchService = require('../services/searchService');

/**
 * Creates a uniform Express handler for all search endpoints.
 */
function createSearchHandler(searchFn) {
  return (req, res, next) => {
    try {
      const { prefix, limit } = req.validatedQuery;
      const results = searchFn(prefix, limit);

      res.status(200).json({
        success: true,
        count: results.length,
        data: results,
      });
    } catch (error) {
      next(error);
    }
  };
}

const searchProducts = createSearchHandler(searchService.searchRanked);
const searchWithTrie = createSearchHandler(searchService.searchTrie);
const searchWithLinear = createSearchHandler(searchService.searchLinear);

module.exports = {
  searchProducts,
  searchWithTrie,
  searchWithLinear,
};
