const productRepository = require('../repositories/productRepository');
const searchService = require('../services/searchService');
const HttpError = require('../utils/httpError');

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

/**
 * POST /api/products
 */
function createProduct(req, res, next) {
  try {
    const createdProduct = productRepository.createProduct(req.validatedProduct);
    searchService.syncSearchIndex();

    res.status(201).json({
      success: true,
      data: createdProduct,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/products/:id
 */
function updateProduct(req, res, next) {
  try {
    const { id, updates } = req.validatedProductUpdate;
    const updatedProduct = productRepository.updateProduct(id, updates);

    if (!updatedProduct) {
      return next(new HttpError(404, `Product with ID ${id} not found`));
    }

    searchService.syncSearchIndex();

    res.status(200).json({
      success: true,
      data: updatedProduct,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/products/:id/stock
 */
function updateProductStock(req, res, next) {
  try {
    const { id, stockQuantity } = req.validatedStockUpdate;
    const updatedProduct = productRepository.updateProductStock(id, stockQuantity);

    if (!updatedProduct) {
      return next(new HttpError(404, `Product with ID ${id} not found`));
    }

    searchService.syncSearchIndex();

    res.status(200).json({
      success: true,
      data: updatedProduct,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listProducts,
  createProduct,
  updateProduct,
  updateProductStock,
};
