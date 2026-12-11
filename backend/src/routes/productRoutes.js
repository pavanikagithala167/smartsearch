const express = require('express');
const productController = require('../controllers/productController');
const validateProductQuery = require('../middleware/validateProductQuery');
const {
  validateCreateProduct,
  validateStockUpdate,
} = require('../middleware/validateProduct');

const router = express.Router();

// GET /api/products (supports optional ?category=... and ?brand=... filters)
router.get('/', validateProductQuery, productController.listProducts);

// POST /api/products (create a new product)
router.post('/', validateCreateProduct, productController.createProduct);

// PATCH /api/products/:id/stock (update only stock quantity)
router.patch('/:id/stock', validateStockUpdate, productController.updateProductStock);

module.exports = router;
