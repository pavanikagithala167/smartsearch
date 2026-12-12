# SearchSmart X — Core Search Algorithms (Member 1)

SearchSmart X is an inventory-aware product search system. This branch (`member1-Core-Algorithm`) contains **Member 1's Core Search Algorithm Development** module: in-memory prefix search over product names and brands using both a **Trie (Prefix Tree)** and **Linear Search**, an **inventory-aware product ranking** engine, a unified **Search Engine** interface for backend integration, and a zero-dependency **unit test suite**.

---

## 1. Project Overview & Member 1 Responsibilities

Member 1 is responsible for the algorithmic core of SearchSmart X under `backend/algorithms/` and its verification suite under `backend/tests/`:

```text
backend/
├── algorithms/
│   ├── trie.js           # Dual-root Trie (name + brand) with insert, remove, update, and prefix search
│   ├── linearSearch.js   # Baseline sequential prefix search over product names and brands
│   ├── ranking.js        # Inventory-aware product ranking (stock, popularity, search frequency, ID)
│   └── searchEngine.js   # Unified interface integrating Trie, Linear Search, and Ranking
└── tests/
    ├── trie.test.js          # 16 unit tests for Trie operations, brand indexing, and edge cases
    ├── linearSearch.test.js  # 10 unit tests for Linear Search, brand matching, and deduplication
    ├── ranking.test.js       # 7 unit tests for ranking priority and non-mutation
    └── searchEngine.test.js  # 10 integration tests for raw vs. ranked search and Trie/Linear parity
```

### Core Responsibilities

- Build and maintain a case-insensitive **Trie** supporting prefix search on both `product.name` and `product.brand`, duplicate product names with distinct IDs, safe removal/updates, and optional result limits.
- Implement a **Linear Search** baseline with identical matching, ID validation, and ID-deduplication semantics for benchmarking and fallback use.
- Keep **inventory-aware ranking** completely decoupled from raw retrieval algorithms.
- Expose a clean CommonJS **Search Engine** API (`initializeSearchEngine`, `searchTrieRaw`, `searchLinearRaw`, `searchTrieRanked`, `searchLinearRanked`) for backend integration.
- Verify correctness, parity, and edge-case safety using Node.js's built-in `node:test` runner.

---

## 2. Trie Data Structure & Operations (`backend/algorithms/trie.js`)

The Trie module stores complete original product object references without mutating them and indexes both **product names** and **product brands**.

### Internal Structure

- **`TrieNode`**:
  - `children`: `Map<string, TrieNode>` (avoids prototype-key collisions such as `"constructor"` or `"toString"`).
  - `products`: `Array<Object>` storing complete product objects whose normalized key ends at this node (supports duplicate names with different IDs).
  - `isEndOfWord`: `boolean` marking terminal nodes.
- **`Trie`**:
  - `this.root`: `TrieNode` indexing normalized `product.name` keys.
  - `this.brandRoot`: `TrieNode` indexing normalized `product.brand` keys (whenever `product.brand` is a non-empty string).
  - Shared internal helpers (`_insertIntoRoot`, `_removeFromRoot`, `_collectPrefixMatches`) handle traversal, node pruning, and deduplicated DFS across both roots.

### Exported Operations

| Export | Signature | Behavior |
| :--- | :--- | :--- |
| `insertProduct` | `insertProduct(product) -> boolean` | Validates `product` (`id` and non-empty `name`), inserts into `root`, cleans up any stale `brandRoot` entry if replacing an existing `(name, id)` whose brand changed, and indexes `product.brand` in `brandRoot` when present. |
| `removeProduct` | `removeProduct(productName, productId?) -> boolean` | Removes the entry matching `productId` (or all products stored at `productName` when `productId` is omitted) from `root`, prunes unused nodes bottom-up, and removes each removed product's `id` from `brandRoot` without affecting other products sharing that brand. |
| `updateProduct` | `updateProduct(oldName, updatedProduct) -> boolean` | Validates `oldName` and `updatedProduct`, removes `(oldName, updatedProduct.id)` from both `root` and `brandRoot` via `removeProduct`, and re-inserts `updatedProduct` via `insertProduct`. |
| `searchPrefix` | `searchPrefix(prefix, limit?) -> Array<Object>` | Collects matching products from `root` and `brandRoot` via iterative DFS, deduplicates by `product.id` using a `Set`, preserves original object references, and stops early once `limit` unique results are collected. |
| `clearTrie` | `clearTrie() -> void` | Resets both `root` and `brandRoot` on the shared default `Trie` instance. |
| `Trie`, `TrieNode` | Class exports | Allows instantiating isolated Trie instances directly. |

> Note: Name-only removal without `productId` (`removeProduct("Apple")`) only removes products whose `name` is `"Apple"` in `this.root`; it does not accidentally delete a different product whose `brand` happens to be `"Apple"`.

---

## 3. Linear Search Implementation (`backend/algorithms/linearSearch.js`)

`linearSearch(products, prefix, limit?)` provides a sequential baseline over an array of product objects:

- Scans `products` in array order and skips malformed entries (non-objects, arrays, missing/blank `name`, or invalid `id`).
- Checks whether `product.name` or `product.brand` (when present as a non-empty string) starts with the normalized prefix.
- Tracks matched IDs in a `Set` (`seenIds`) so a product matching both `name` and `brand` (or repeated with the same `id` in the input array) is returned only once.
- Returns original product references in raw dataset order (unranked) and terminates early once `limit` unique matches are found.

---

## 4. Case-Insensitive Prefix Matching

Both `Trie` and `linearSearch` enforce identical input validation, whitespace normalization, and case-folding:

- **Stored keys (`product.name`, `product.brand`)**: Normalized with `.trim().toLowerCase()`.
- **Search `prefix`**:
  - Must be a string containing at least one non-whitespace character; `""`, `"   "`, `null`, `undefined`, and non-strings return `[]`.
  - Normalized with `prefix.trimStart().toLowerCase()`, which strips leading spaces while keeping trailing spaces (e.g., `"apple "`) exact.
- **Unmatched prefixes**: Return `[]`.
- **Optional `limit`**:
  - When omitted or `null`, all unique matches are returned.
  - Non-numbers, `NaN`, or values `<= 0` return `[]`; positive numbers are floored with `Math.floor(limit)`.
  - Deduplication runs before counting toward `limit`, so a product matching both `name` and `brand` consumes only one result slot.

---

## 5. Duplicate Product-Name Handling Using Unique Product IDs

Multiple catalog items can share the exact same product name (e.g., two listings of `"Sony WH-1000XM5"` or `"Samsung Galaxy S24"` with different IDs and prices). Both search algorithms handle this consistently:

- **ID Validation (`isValidId`)**: Accepts any non-`NaN` number (including `0`) and any non-empty trimmed string. Products missing a valid `id` are rejected by `Trie.insertProduct` and skipped by `linearSearch`.
- **Coexistence at the same Trie node**: `TrieNode.products` holds an array of products, keeping distinct IDs with identical names as separate results.
- **Targeted replacement & removal**: Re-inserting an existing `(name, id)` replaces only that matching ID; `removeProduct(name, id)` and `updateProduct(oldName, updatedProduct)` mutate only the matching `id` while preserving sibling duplicates.
- **Cross-field deduplication**: Searching via `Trie.searchPrefix` or `linearSearch` deduplicates results using `seenIds = new Set()` keyed on `product.id`, ensuring a product matching both `name` and `brand` appears once while distinct-ID products with identical names remain separate.

---

## 6. Inventory-Aware Ranking Rules (`backend/algorithms/ranking.js`)

`rankProducts(products)` returns a **new** sorted array without mutating the input array, filtering out `null`/non-object/array entries and defaulting missing or non-finite numeric fields to `0` (`toSafeNumber`).

Products are ordered strictly by the following four-tier priority:

1. **In-stock products first**: Products with `stockQuantity > 0` always appear before products with `stockQuantity <= 0`.
2. **Popularity score descending**: Higher `popularityScore` ranks higher within the same stock tier.
3. **Search frequency descending**: Higher `searchFrequency` breaks ties when stock status and `popularityScore` are equal.
4. **Product ID ascending**: Deterministic tie-breaker (`compareIdsAscending` handles numeric and string IDs) when all preceding signals match.

---

## 7. Search Engine Integration & Raw vs. Ranked Separation (`backend/algorithms/searchEngine.js`)

The `searchEngine` module binds `trie.js`, `linearSearch.js`, and `ranking.js` behind a unified CommonJS API while keeping raw retrieval separate from ranking:

| Exported Function | Behavior |
| :--- | :--- |
| `initializeSearchEngine(products) -> number` | Clears the Trie (`clearTrie()`), validates and inserts each product via `insertProduct(product)`, and stores the accepted objects in `indexedProducts` without mutating the caller's array. Returns the indexed product count. |
| `searchTrieRaw(prefix, limit?) -> Array<Object>` | Delegates directly to `searchPrefix(prefix, limit)` in raw Trie DFS order without ranking. |
| `searchLinearRaw(prefix, limit?) -> Array<Object>` | Delegates directly to `linearSearch(indexedProducts, prefix, limit)` in dataset order without ranking. |
| `searchTrieRanked(prefix, limit?) -> Array<Object>` | Validates `limit`, fetches **all** matching products via `searchPrefix(prefix)` (without pre-limiting), sorts with `rankProducts()`, and applies `limit` afterward via `rankAndSlice()`. |
| `searchLinearRanked(prefix, limit?) -> Array<Object>` | Validates `limit`, fetches **all** matching products via `linearSearch(indexedProducts, prefix)`, sorts with `rankProducts()`, and applies `limit` afterward via `rankAndSlice()`. |

> **Why `limit` is applied after ranking in ranked mode:** Pre-limiting during raw retrieval could drop high-scoring in-stock items that appear deeper in the Trie or later in the dataset array. Fetching all `R` matches before calling `rankProducts()` guarantees that `searchTrieRanked` and `searchLinearRanked` always return the exact same top-`limit` products.

---

## 8. Algorithm Time & Space Complexity

Derived directly from the current implementations:

| Operation | Time Complexity | Space Complexity | Implementation Notes |
| :--- | :--- | :--- | :--- |
| `Trie.insertProduct` | `O(L_name + L_brand + D)` | `O(L_name + L_brand)` | Walks name and brand characters; `D` is entries at the terminal node scanned for matching `id`. Overall Trie storage is `O(T + N)` across `T` distinct prefix characters and `N` products. |
| `Trie.removeProduct` | `O(L_name + D + R * (L_brand + D_b))` | `O(L_name + L_brand + R)` | `R` is removed items (`1` with `productId`, `D` without); includes bottom-up pruning of empty nodes in both roots. |
| `Trie.updateProduct` | `O(L_old + L_new + D)` | `O(L_old + L_new)` | Combines `removeProduct` on old name/brand with `insertProduct` on new name/brand. |
| `Trie.searchPrefix` | `O(P + M)` | `O(H + K)` | `P` = prefix length; `M` = nodes/products visited in matching name/brand subtrees (stops early at `limit`). `H` = max subtree depth for the iterative DFS stack; `K` = unique matches in `results` and `seenIds` (`K <= limit`). |
| `linearSearch` | `O(N * (L + P))` | `O(K + L + P)` | `N` = input array length; `L` = average name/brand length normalized; `P` = prefix length (stops early at `limit`). `K` = unique matches in `results` and `seenIds`. |
| `rankProducts` | `O(R log R)` | `O(R)` | Filters/copies `R` candidate products (`O(R)`) and sorts via `Array.prototype.sort` (`O(R log R)`). |
| `searchTrieRanked` | `O(P + M + R log R)` | `O(H + R)` | Collects all `R` matches via Trie before sorting and slicing. |
| `searchLinearRanked` | `O(N * (L + P) + R log R)` | `O(R + L + P)` | Collects all `R` matches via Linear Search before sorting and slicing. |

---

## 9. Testing Methodology & Actual Test Results

### Methodology

- Tests are written with Node.js's built-in `node:test` (`describe`, `it`, `beforeEach`) and `node:assert/strict`, requiring no external test frameworks.
- Coverage includes:
  - Product-name and brand prefix matching (lowercase, uppercase, mixed case).
  - Deduplication when a product matches both `name` and `brand` (or shares an ID in array input), including `limit` slot preservation.
  - Duplicate product names with distinct IDs across insert, targeted remove, bulk remove, update, raw search, and ranked search.
  - Brand index synchronization during `removeProduct`, `updateProduct`, and same-`(name, id)` replacement.
  - Empty, whitespace-only, unmatched, and malformed inputs (`null`, `undefined`, non-strings, invalid limits, missing/invalid product IDs, numeric ID `0`).
  - Strict ranking order verification and non-mutation of input arrays.
  - Parity verification confirming `searchTrieRaw` and `searchLinearRaw` return identical sets of matching product IDs, and `searchTrieRanked` and `searchLinearRanked` return identical ordered results.

### Running the Tests

From the repository root:

```powershell
node --test backend/tests/*.test.js
```

### Verified Test Results (Node.js `v26.15.0` on `member1-Core-Algorithm`)

| Test Suite | File | Passed | Failed |
| :--- | :--- | :---: | :---: |
| Linear Search Algorithm Tests | `backend/tests/linearSearch.test.js` | 10 | 0 |
| Product Ranking Algorithm Tests | `backend/tests/ranking.test.js` | 7 | 0 |
| Combined Search Engine Tests | `backend/tests/searchEngine.test.js` | 10 | 0 |
| Trie (Prefix Tree) Algorithm Tests | `backend/tests/trie.test.js` | 16 | 0 |
| **Total** | **4 suites** | **43** | **0** |

---

## 10. Technologies Used

- **Runtime:** Node.js (verified on `v26.15.0`)
- **Language:** JavaScript (CommonJS module format)
- **Testing:** Built-in `node:test` and `node:assert/strict`
- **Dependencies:** Zero external npm dependencies

---

## 11. Files Developed by Member 1

- `backend/algorithms/trie.js` — Trie (`TrieNode`, `Trie`) for name and brand prefix search
- `backend/algorithms/linearSearch.js` — Linear Search baseline for name and brand prefix search
- `backend/algorithms/ranking.js` — Inventory-aware ranking comparator (`rankProducts`)
- `backend/algorithms/searchEngine.js` — Unified search engine interface (`initializeSearchEngine`, raw and ranked search functions)
- `backend/tests/trie.test.js` — Trie unit test suite
- `backend/tests/linearSearch.test.js` — Linear Search unit test suite
- `backend/tests/ranking.test.js` — Ranking unit test suite
- `backend/tests/searchEngine.test.js` — Combined Search Engine unit & parity test suite
- `README.md` — Member 1 technical documentation
