const express = require('express');
const productController = require('../controllers/productController');

const router = express.Router();

// GET /api/products (supports optional ?category=... and ?brand=... filters)
router.get('/', productController.listProducts);

module.exports = router;
