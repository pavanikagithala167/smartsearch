const productRepository = require('../repositories/productRepository');

/**
 * GET /api/products
 * Optional query params: ?category=...&brand=...
 */
function listProducts(req, res, next) {
  try {
    const { category, brand } = req.validatedQuery || {};

    const products = productRepository.getProducts({
      category,
      brand,
    });

    res.status(200).json({
      success: true,
      count: products.length,
      data: products,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listProducts,
};
