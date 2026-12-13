/**
 * SearchSmart X - Inventory-Aware Product Ranking
 * Member 1: Core Algorithm Development
 *
 * Purpose:
 *   Ranks a list of candidate products using inventory availability and
 *   relevance/demand signals without mutating the input array.
 *   Kept completely separate from raw retrieval algorithms (Trie and Linear Search).
 */

/**
 * Safely extracts a finite numeric value from a product field, defaulting to 0.
 * @param {unknown} value
 * @returns {number}
 */
function toSafeNumber(value) {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

/**
 * Compares two product IDs in ascending deterministic order.
 * Supports numeric IDs and string IDs safely.
 * @param {unknown} idA
 * @param {unknown} idB
 * @returns {number}
 */
function compareIdsAscending(idA, idB) {
  const isNumA = typeof idA === "number" && Number.isFinite(idA);
  const isNumB = typeof idB === "number" && Number.isFinite(idB);

  if (isNumA && isNumB) {
    return idA - idB;
  }

  const strA = idA === undefined || idA === null ? "" : String(idA);
  const strB = idB === undefined || idB === null ? "" : String(idB);

  if (strA < strB) return -1;
  if (strA > strB) return 1;
  return 0;
}

/**
 * Ranks products in inventory-aware order and returns a new sorted array.
 *
 * Ranking priority:
 *   1. In-stock products first (stockQuantity > 0)
 *   2. popularityScore descending
 *   3. searchFrequency descending
 *   4. product id ascending
 *
 * Time Complexity:
 *   O(N log N) average and worst case, where N is the number of products
 *   (filtering/copying takes O(N), and V8's Timsort sorts in O(N log N),
 *   or O(N) best case if already ordered).
 *
 * Space Complexity:
 *   O(N) to store the new sorted output array without mutating the input
 *   (plus up to O(N) auxiliary sorting buffer used by Array.prototype.sort).
 *
 * @param {Array<Object>} products - Array of product objects matching the schema.
 * @returns {Array<Object>} New ranked array of product objects.
 */
function rankProducts(products) {
  if (!Array.isArray(products) || products.length === 0) {
    return [];
  }

  // Filter out invalid/null entries and create a shallow copy so the original array is never mutated.
  const validProducts = products.filter(
    (product) =>
      product !== null &&
      typeof product === "object" &&
      !Array.isArray(product)
  );

  if (validProducts.length === 0) {
    return [];
  }

  return validProducts.sort((a, b) => {
    // 1. In-stock products first (stockQuantity > 0).
    const inStockA = toSafeNumber(a.stockQuantity) > 0;
    const inStockB = toSafeNumber(b.stockQuantity) > 0;
    if (inStockA !== inStockB) {
      return inStockA ? -1 : 1;
    }

    // 2. Higher popularityScore first.
    const popularityA = toSafeNumber(a.popularityScore);
    const popularityB = toSafeNumber(b.popularityScore);
    if (popularityA !== popularityB) {
      return popularityB - popularityA;
    }

    // 3. Higher searchFrequency first.
    const frequencyA = toSafeNumber(a.searchFrequency);
    const frequencyB = toSafeNumber(b.searchFrequency);
    if (frequencyA !== frequencyB) {
      return frequencyB - frequencyA;
    }

    // 4. Lower product id first for deterministic tie-breaking.
    return compareIdsAscending(a.id, b.id);
  });
}

module.exports = {
  rankProducts,
};
