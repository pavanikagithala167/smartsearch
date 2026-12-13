const express = require('express');
const analyticsController = require('../controllers/analyticsController');

const router = express.Router();

// GET /api/analytics (returns SQLite product & stock analytics)
router.get('/', analyticsController.getAnalytics);

module.exports = router;
