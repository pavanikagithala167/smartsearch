const express = require('express');
const productController = require('../controllers/productController');
const validateProductQuery = require('../middleware/validateProductQuery');

const router = express.Router();

// GET /api/products (supports optional ?category=... and ?brand=... filters)
router.get('/', validateProductQuery, productController.listProducts);

module.exports = router;
