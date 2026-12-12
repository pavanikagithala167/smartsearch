const express = require('express');
const benchmarkController = require('../controllers/benchmarkController');

const router = express.Router();

// GET /api/benchmark (returns saved benchmark results JSON)
router.get('/', benchmarkController.getBenchmark);

module.exports = router;
