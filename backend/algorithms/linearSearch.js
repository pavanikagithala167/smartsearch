/**
 * SearchSmart X - Linear Search Implementation
 * Member 1: Core Algorithm Development
 *
 * Purpose:
 *   Provides a baseline O(N) sequential prefix search over an array of products.
 *   Used both as a comparison benchmark against the Trie algorithm and as a
 *   fallback search method.
 *   This module only performs raw prefix matching; product ranking is kept
 *   completely separate in the ranking module.
 */

/**
 * Checks whether a product ID is valid (supports numbers including 0, and non-empty strings).
 * @param {unknown} id
 * @returns {boolean}
 */
function isValidId(id) {
  if (typeof id === "number") {
    return !Number.isNaN(id);
  }
  if (typeof id === "string") {
    return id.trim().length > 0;
  }
  return false;
}

/**
 * Searches an array of product objects for names or brands matching a prefix (case-insensitive).
 * Deduplicates results by product ID while preserving original array order.
 *
 * Time Complexity:
 *   Worst Case: O(N * (L + P)), where N is the number of products, L is the
 *   average product name/brand length (for trim/lowercase normalization), and P is
 *   the prefix length (for startsWith comparison). Stops early once `limit`
 *   unique matches are found.
 *
 * Space Complexity:
 *   O(K) for the returned array and seen-ID set of K matched product references
 *   (where K <= limit), plus O(L + P) temporary space for normalized strings.
 *
 * @param {Array<Object>} products - Array of product objects matching the schema.
 * @param {string} prefix - Search prefix string.
 * @param {number} [limit] - Optional maximum number of matching products to return.
 * @returns {Array<Object>} Complete matching product objects in original array order.
 */
function linearSearch(products, prefix, limit) {
  if (!Array.isArray(products) || products.length === 0) {
    return [];
  }

  if (typeof prefix !== "string" || prefix.trim().length === 0) {
    return [];
  }

  // Validate optional limit; 0, negative, NaN, or non-number limits yield [].
  let maxResults = Infinity;
  if (limit !== undefined && limit !== null) {
    if (typeof limit !== "number" || Number.isNaN(limit) || limit <= 0) {
      return [];
    }
    maxResults = Math.floor(limit);
    if (maxResults <= 0) {
      return [];
    }
  }

  // Trim only leading spaces so trailing spaces in queries like "apple " stay exact.
  const normalizedPrefix = prefix.trimStart().toLowerCase();
  const results = [];
  const seenIds = new Set();

  for (let i = 0; i < products.length; i++) {
    const product = products[i];

    // Skip invalid or malformed product entries safely without crashing.
    if (
      !product ||
      typeof product !== "object" ||
      Array.isArray(product) ||
      typeof product.name !== "string" ||
      product.name.trim().length === 0 ||
      !isValidId(product.id)
    ) {
      continue;
    }

    if (seenIds.has(product.id)) {
      continue;
    }

    const matchesName = product.name
      .trim()
      .toLowerCase()
      .startsWith(normalizedPrefix);
    const matchesBrand =
      typeof product.brand === "string" &&
      product.brand.trim().length > 0 &&
      product.brand.trim().toLowerCase().startsWith(normalizedPrefix);

    if (matchesName || matchesBrand) {
      seenIds.add(product.id);
      // Push the complete original product object without modifying or ranking it.
      results.push(product);

      if (results.length >= maxResults) {
        break; // Stop scanning early once the requested limit is reached.
      }
    }
  }

  return results;
}

module.exports = {
  linearSearch,
};
