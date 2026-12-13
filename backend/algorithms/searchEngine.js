/**
 * SearchSmart X - Combined Search Engine
 * Member 1: Core Algorithm Development
 *
 * Purpose:
 *   Integrates Trie prefix search, Linear Search, and Inventory-Aware Product
 *   Ranking under a unified interface using the same initialized dataset.
 *   Keeps raw retrieval separate from ranking and delegates directly to the
 *   existing algorithm modules without duplicating their logic.
 *
 * Exported Function Signatures (for Member 2 integration):
 *   - initializeSearchEngine(products) -> number
 *   - searchTrieRaw(prefix, limit)     -> Array<Object>
 *   - searchLinearRaw(prefix, limit)   -> Array<Object>
 *   - searchTrieRanked(prefix, limit)  -> Array<Object>
 *   - searchLinearRanked(prefix, limit)-> Array<Object>
 */

const { insertProduct, searchPrefix, clearTrie } = require("./trie");
const { linearSearch } = require("./linearSearch");
const { rankProducts } = require("./ranking");

// Shared copy of the initialized dataset so Trie and Linear Search operate on identical data.
let indexedProducts = [];

/**
 * Normalizes an optional result limit consistently across all search operations.
 * Returns Infinity when omitted, 0 when invalid or non-positive, or a positive integer.
 * @param {number} [limit]
 * @returns {number}
 */
function normalizeLimit(limit) {
  if (limit === undefined || limit === null) {
    return Infinity;
  }
  if (typeof limit !== "number" || Number.isNaN(limit) || limit <= 0) {
    return 0;
  }
  return Math.floor(limit);
}

/**
 * Applies ranking to a full match list and enforces the optional limit afterward.
 * Applying the limit after rankProducts() ensures higher-ranked items are never
 * truncated before sorting.
 * @param {Array<Object>} matches
 * @param {number} maxResults
 * @returns {Array<Object>}
 */
function rankAndSlice(matches, maxResults) {
  if (!Array.isArray(matches) || matches.length === 0 || maxResults <= 0) {
    return [];
  }

  const ranked = rankProducts(matches);
  return Number.isFinite(maxResults) ? ranked.slice(0, maxResults) : ranked;
}

/**
 * Initializes the search engine from a product dataset.
 * Clears any previous Trie index, inserts valid products once via insertProduct(),
 * and stores a new copy of the dataset without mutating the caller's array.
 *
 * Time Complexity: O(N * L), where N is the number of products and L is the average
 *   product name length (plus O(1) to clear the previous Trie).
 * Space Complexity: O(T + N), where T is total characters stored in the Trie and
 *   N is the copied dataset array.
 *
 * @param {Array<Object>} products - Array of product objects matching the schema.
 * @returns {number} Number of valid products indexed.
 */
function initializeSearchEngine(products) {
  clearTrie();
  indexedProducts = [];

  if (!Array.isArray(products) || products.length === 0) {
    return 0;
  }

  // Only keep entries accepted by insertProduct() so Trie and Linear Search
  // operate over the exact same set of valid schema products.
  const validProducts = [];
  for (let i = 0; i < products.length; i++) {
    const product = products[i];
    if (insertProduct(product)) {
      validProducts.push(product);
    }
  }

  indexedProducts = validProducts;
  return indexedProducts.length;
}

/**
 * Performs raw prefix search using the pre-indexed Trie without ranking.
 *
 * Time Complexity: O(P + M), where P is prefix length and M is nodes/products
 *   visited in the matching subtree (stops early once limit is reached).
 * Space Complexity: O(H + K), where H is subtree height and K is returned count.
 *
 * @param {string} prefix - Search prefix string.
 * @param {number} [limit] - Optional maximum number of results.
 * @returns {Array<Object>} Matching complete product objects in raw Trie order.
 */
function searchTrieRaw(prefix, limit) {
  if (indexedProducts.length === 0) {
    return [];
  }
  return searchPrefix(prefix, limit);
}

/**
 * Performs raw prefix search using Linear Search over the initialized dataset
 * without ranking.
 *
 * Time Complexity: O(N * (L + P)), where N is dataset size, L is average name
 *   length, and P is prefix length (stops early once limit is reached).
 * Space Complexity: O(K + L + P), where K is returned product count.
 *
 * @param {string} prefix - Search prefix string.
 * @param {number} [limit] - Optional maximum number of results.
 * @returns {Array<Object>} Matching complete product objects in dataset order.
 */
function searchLinearRaw(prefix, limit) {
  return linearSearch(indexedProducts, prefix, limit);
}

/**
 * Performs Trie prefix search for all matching products, ranks them with
 * rankProducts(), and then applies the optional result limit.
 *
 * Time Complexity: O(P + M + R log R), where P + M is full Trie prefix lookup
 *   for R matching products and R log R is ranking those matches.
 * Space Complexity: O(H + R) for Trie traversal, matched list, and ranked output.
 *
 * @param {string} prefix - Search prefix string.
 * @param {number} [limit] - Optional maximum number of ranked results.
 * @returns {Array<Object>} Ranked matching complete product objects.
 */
function searchTrieRanked(prefix, limit) {
  if (indexedProducts.length === 0) {
    return [];
  }

  const maxResults = normalizeLimit(limit);
  if (maxResults <= 0) {
    return [];
  }

  // Fetch all matches without pre-limiting so ranking sees every candidate.
  const allMatches = searchPrefix(prefix);
  return rankAndSlice(allMatches, maxResults);
}

/**
 * Performs Linear Search for all matching products, ranks them with
 * rankProducts(), and then applies the optional result limit.
 *
 * Time Complexity: O(N * (L + P) + R log R), where N * (L + P) is scanning the
 *   dataset for R matching products and R log R is ranking those matches.
 * Space Complexity: O(R + L + P) for collecting and ranking the R matches.
 *
 * @param {string} prefix - Search prefix string.
 * @param {number} [limit] - Optional maximum number of ranked results.
 * @returns {Array<Object>} Ranked matching complete product objects.
 */
function searchLinearRanked(prefix, limit) {
  if (indexedProducts.length === 0) {
    return [];
  }

  const maxResults = normalizeLimit(limit);
  if (maxResults <= 0) {
    return [];
  }

  // Fetch all matches without pre-limiting so ranking sees every candidate.
  const allMatches = linearSearch(indexedProducts, prefix);
  return rankAndSlice(allMatches, maxResults);
}

module.exports = {
  initializeSearchEngine,
  searchTrieRaw,
  searchLinearRaw,
  searchTrieRanked,
  searchLinearRanked,
};
