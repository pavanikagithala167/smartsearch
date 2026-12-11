/**
 * SearchSmart X - Trie (Prefix Tree) Implementation
 * Member 1: Core Algorithm Development
 *
 * Purpose:
 *   Provides fast prefix-based product lookup by product name.
 *   This module only performs raw Trie storage and prefix retrieval.
 *   Product ranking (stock, popularity, search frequency, price) is kept
 *   completely separate in the ranking module.
 *
 * Overall Space Complexity:
 *   O(T + N), where T is the total number of characters across all distinct
 *   product names (shared prefixes are stored only once) and N is the total
 *   number of inserted products.
 */

/**
 * Represents a single node (character step) in the Trie.
 */
class TrieNode {
  constructor() {
    // Map<string, TrieNode> avoids prototype-key collisions (e.g., "constructor", "toString").
    this.children = new Map();

    // Stores complete original product objects whose name ends at this node.
    // Using an array supports duplicate product names with different IDs.
    this.products = [];

    // True when one or more products end at this exact character path.
    this.isEndOfWord = false;
  }
}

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
 * Validates that a product object has a usable ID and non-empty string name.
 * @param {unknown} product
 * @returns {boolean}
 */
function isValidProduct(product) {
  if (!product || typeof product !== "object" || Array.isArray(product)) {
    return false;
  }
  if (typeof product.name !== "string" || product.name.trim().length === 0) {
    return false;
  }
  return isValidId(product.id);
}

/**
 * Normalizes a product name for case-insensitive Trie storage and exact-name removal.
 * @param {string} name
 * @returns {string}
 */
function normalizeName(name) {
  return name.trim().toLowerCase();
}

/**
 * Trie data structure for case-insensitive prefix search over products.
 */
class Trie {
  constructor() {
    this.root = new TrieNode();
  }

  /**
   * Removes all entries from the Trie.
   * Time Complexity: O(1)
   * Space Complexity: O(1)
   */
  clear() {
    this.root = new TrieNode();
  }

  /**
   * Inserts a product into the Trie while preserving the complete original object.
   * Supports duplicate product names as long as their IDs differ.
   * If a product with the exact same name and ID already exists, it is replaced.
   *
   * Time Complexity: O(L + D), where L is the length of product.name and D is the
   *   number of existing products with that exact same name.
   * Space Complexity: O(L) in the worst case for creating new Trie nodes.
   *
   * @param {Object} product - Product object matching the agreed schema.
   * @returns {boolean} True if inserted successfully, false if input is invalid.
   */
  insertProduct(product) {
    if (!isValidProduct(product)) {
      return false;
    }

    const key = normalizeName(product.name);
    let currentNode = this.root;

    // Walk character by character, creating child nodes as needed.
    for (const char of key) {
      if (!currentNode.children.has(char)) {
        currentNode.children.set(char, new TrieNode());
      }
      currentNode = currentNode.children.get(char);
    }

    currentNode.isEndOfWord = true;

    // Prevent duplicate entries for the exact same product ID under the same name.
    const existingIndex = currentNode.products.findIndex(
      (item) => item.id === product.id
    );

    if (existingIndex !== -1) {
      currentNode.products[existingIndex] = product;
    } else {
      currentNode.products.push(product);
    }

    return true;
  }

  /**
   * Removes a product (or all products with a given exact name) from the Trie.
   * - If productId is provided, only the product with that ID is removed.
   * - If productId is omitted (undefined or null), all products with that exact name are removed.
   *
   * Time Complexity: O(L + D), where L is the length of productName and D is the
   *   number of products sharing that exact name (includes pruning unused nodes).
   * Space Complexity: O(L) auxiliary space for tracking the path to prune.
   *
   * @param {string} productName - Exact name of the product to remove.
   * @param {number|string} [productId] - Optional ID to target a single duplicate.
   * @returns {boolean} True if at least one product was removed, false otherwise.
   */
  removeProduct(productName, productId) {
    if (typeof productName !== "string" || productName.trim().length === 0) {
      return false;
    }

    const hasIdFilter = productId !== undefined && productId !== null;
    if (hasIdFilter && !isValidId(productId)) {
      return false;
    }

    const key = normalizeName(productName);
    let currentNode = this.root;

    // Record the traversal path so we can clean up empty branches afterward.
    const path = [];

    for (const char of key) {
      if (!currentNode.children.has(char)) {
        return false; // Product name does not exist in the Trie.
      }
      path.push({ parent: currentNode, char });
      currentNode = currentNode.children.get(char);
    }

    if (!currentNode.isEndOfWord || currentNode.products.length === 0) {
      return false;
    }

    if (hasIdFilter) {
      const targetIndex = currentNode.products.findIndex(
        (item) => item.id === productId
      );
      if (targetIndex === -1) {
        return false; // ID does not match any product stored under this name.
      }
      // Remove only the matching product ID, leaving other duplicates intact.
      currentNode.products.splice(targetIndex, 1);
    } else {
      // No ID supplied: remove all products stored under this exact name.
      currentNode.products = [];
    }

    // Update terminal marker if no products remain at this node.
    if (currentNode.products.length === 0) {
      currentNode.isEndOfWord = false;
    }

    // Prune unused nodes from the bottom up so deleted names don't waste memory.
    let nodeToCheck = currentNode;
    for (let i = path.length - 1; i >= 0; i--) {
      if (nodeToCheck.isEndOfWord || nodeToCheck.children.size > 0) {
        break; // Stop pruning if this node still holds products or child branches.
      }
      const { parent, char } = path[i];
      parent.children.delete(char);
      nodeToCheck = parent;
    }

    return true;
  }

  /**
   * Updates an existing product identified by oldName and updatedProduct.id.
   * Safely handles duplicate names and product name changes.
   *
   * Time Complexity: O(L_old + L_new + D), where L_old and L_new are the old and
   *   new name lengths and D is the number of duplicates under oldName.
   * Space Complexity: O(L_old + L_new) for path pruning and new node insertion.
   *
   * @param {string} oldName - Previous name of the product.
   * @param {Object} updatedProduct - Updated product object (must include id and name).
   * @returns {boolean} True if the old product was found and updated, false otherwise.
   */
  updateProduct(oldName, updatedProduct) {
    if (typeof oldName !== "string" || oldName.trim().length === 0) {
      return false;
    }
    if (!isValidProduct(updatedProduct)) {
      return false;
    }

    // Remove only the specific entry matching oldName + updatedProduct.id.
    const removed = this.removeProduct(oldName, updatedProduct.id);
    if (!removed) {
      return false;
    }

    // Insert the updated product under its (possibly new) name.
    return this.insertProduct(updatedProduct);
  }

  /**
   * Finds all products whose names start with the given prefix (case-insensitive).
   * Does not perform any ranking or sorting by score/stock.
   *
   * Time Complexity: O(P + M), where P is the prefix length and M is the number of
   *   nodes/products visited in the matching subtree (stops early once limit is reached).
   * Space Complexity: O(H + K), where H is the subtree depth (for the DFS stack)
   *   and K is the number of returned products.
   *
   * @param {string} prefix - Search prefix string.
   * @param {number} [limit] - Optional maximum number of products to return.
   * @returns {Array<Object>} Matching complete product objects in raw Trie order.
   */
  searchPrefix(prefix, limit) {
    if (typeof prefix !== "string" || prefix.trim().length === 0) {
      return [];
    }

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

    // Trim only leading spaces so prefixes with trailing spaces (e.g. "apple ") stay exact.
    const normalizedPrefix = prefix.trimStart().toLowerCase();
    let currentNode = this.root;

    // Step 1: Navigate to the node representing the end of the prefix.
    for (const char of normalizedPrefix) {
      if (!currentNode.children.has(char)) {
        return []; // Unmatched prefix.
      }
      currentNode = currentNode.children.get(char);
    }

    // Step 2: Collect all products in the subtree below the prefix node using iterative DFS.
    const results = [];
    const stack = [currentNode];

    while (stack.length > 0 && results.length < maxResults) {
      const node = stack.pop();

      if (node.isEndOfWord && node.products.length > 0) {
        for (const product of node.products) {
          results.push(product);
          if (results.length >= maxResults) {
            break;
          }
        }
      }

      if (results.length >= maxResults) {
        break;
      }

      // Push children in reverse insertion order so earlier characters are popped first.
      const children = Array.from(node.children.values());
      for (let i = children.length - 1; i >= 0; i--) {
        stack.push(children[i]);
      }
    }

    return results;
  }
}

// Shared default Trie instance used by the exported module functions.
const defaultTrie = new Trie();

/**
 * Inserts a product into the shared Trie.
 * @param {Object} product
 * @returns {boolean}
 */
function insertProduct(product) {
  return defaultTrie.insertProduct(product);
}

/**
 * Removes a product (or all products with the exact name) from the shared Trie.
 * @param {string} productName
 * @param {number|string} [productId]
 * @returns {boolean}
 */
function removeProduct(productName, productId) {
  return defaultTrie.removeProduct(productName, productId);
}

/**
 * Updates an existing product in the shared Trie using updatedProduct.id.
 * @param {string} oldName
 * @param {Object} updatedProduct
 * @returns {boolean}
 */
function updateProduct(oldName, updatedProduct) {
  return defaultTrie.updateProduct(oldName, updatedProduct);
}

/**
 * Searches the shared Trie for products matching the given prefix.
 * @param {string} prefix
 * @param {number} [limit]
 * @returns {Array<Object>}
 */
function searchPrefix(prefix, limit) {
  return defaultTrie.searchPrefix(prefix, limit);
}

/**
 * Clears all products from the shared Trie (useful for testing/re-indexing).
 */
function clearTrie() {
  defaultTrie.clear();
}

module.exports = {
  insertProduct,
  removeProduct,
  updateProduct,
  searchPrefix,
  Trie,
  TrieNode,
  clearTrie,
};
