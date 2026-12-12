const express = require('express');
const searchController = require('../controllers/searchController');
const validateSearchQuery = require('../middleware/validateSearchQuery');

const router = express.Router();

// GET /api/search?prefix=...&limit=... (ranked Trie search)
router.get('/', validateSearchQuery, searchController.searchProducts);

// GET /api/search/trie?prefix=...&limit=... (unranked raw Trie search)
router.get('/trie', validateSearchQuery, searchController.searchWithTrie);

// GET /api/search/linear?prefix=...&limit=... (unranked raw Linear Search)
router.get('/linear', validateSearchQuery, searchController.searchWithLinear);

module.exports = router;
