const productRepository = require('../repositories/productRepository');
const {
  initializeSearchEngine,
  searchTrieRaw,
  searchLinearRaw,
  searchTrieRanked,
} = require('../../algorithms/searchEngine');

let isInitialized = false;
let indexedCount = 0;

/**
 * Loads all products from SQLite and builds the in-memory search engine index
 * (Trie + Linear Search dataset). Replaces any previous index.
 * @returns {number} Number of products indexed.
 */
function initializeSearchIndex() {
  const products = productRepository.getProducts();
  indexedCount = initializeSearchEngine(products);
  isInitialized = true;
  return indexedCount;
}

/**
 * Ensures the search index has been initialized once without rebuilding on every GET.
 */
function ensureSearchIndexInitialized() {
  if (!isInitialized) {
    initializeSearchIndex();
  }
}

/**
 * Safely re-synchronizes the search index after a product write (POST or PATCH).
 * Errors are logged without failing the completed SQLite write; marks index dirty
 * so the next search will retry initialization.
 */
function syncSearchIndex() {
  try {
    return initializeSearchIndex();
  } catch (error) {
    isInitialized = false;
    console.error('Failed to synchronize search index:', error.message);
    return 0;
  }
}

/**
 * Ranked Trie prefix search (stock-aware and popularity-aware).
 */
function searchRanked(prefix, limit) {
  ensureSearchIndexInitialized();
  return searchTrieRanked(prefix, limit);
}

/**
 * Unranked raw Trie prefix search.
 */
function searchTrie(prefix, limit) {
  ensureSearchIndexInitialized();
  return searchTrieRaw(prefix, limit);
}

/**
 * Unranked raw Linear Search prefix search.
 */
function searchLinear(prefix, limit) {
  ensureSearchIndexInitialized();
  return searchLinearRaw(prefix, limit);
}

function getIndexStatus() {
  return {
    isInitialized,
    indexedCount,
  };
}

module.exports = {
  initializeSearchIndex,
  syncSearchIndex,
  searchRanked,
  searchTrie,
  searchLinear,
  getIndexStatus,
};
