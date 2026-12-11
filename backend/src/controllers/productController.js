const productRepository = require('../repositories/productRepository');

/**
 * GET /api/products
 * Optional query params: ?category=...&brand=...
 */
function listProducts(req, res, next) {
  try {
    const category =
      typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const brand =
      typeof req.query.brand === 'string' ? req.query.brand.trim() : '';

    const products = productRepository.getProducts({
      category: category || undefined,
      brand: brand || undefined,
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
