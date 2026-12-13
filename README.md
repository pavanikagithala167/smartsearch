# SearchSmart X (`smartsearch`) — Inventory-Aware Intelligent Product Search Engine

SearchSmart X is a full-stack, inventory-aware e-commerce product search and catalog management system. It combines custom in-memory **Trie (Prefix Tree)** and **Linear Search** algorithms with **inventory-aware product ranking**, a **Node.js + Express + SQLite** REST backend, an automated **Trie vs. Linear Search** benchmarking suite over a 10,000-product catalog, and a **React + Vite + Recharts** interactive dashboard.

---

## Problem Statement

E-commerce catalogs with thousands of SKUs require instant autocomplete and prefix search as users type, often issuing a new query on every keystroke. Two common bottlenecks degrade user experience in naive search implementations:

1. **Inefficient Repeated Prefix Scans:** Scanning an entire catalog sequentially (`O(N * (L + P))`) or running repeated database queries on every keystroke wastes CPU cycles as catalog size `N` grows—especially on misses (`0` matching products) or selective prefixes where the search must still inspect all `N` records.
2. **Inventory-Unaware Search Results:** Returning matches in arbitrary insertion order or alphabetical order frequently surfaces out-of-stock (`stockQuantity === 0`) or low-demand items above available, popular products, hurting conversion and catalog usability.

**SearchSmart X** addresses both problems by indexing normalized product names and brands in an in-memory dual-root **Trie** (`O(P + M)` raw prefix retrieval) decoupled from a deterministic **inventory-aware ranking** pipeline (`stockQuantity > 0` first, then `popularityScore`, `searchFrequency`, and `id`), backed by SQLite persistence and empirical benchmarking against a Linear Search baseline.

---

## 1. Project Overview & Objectives

- **Fast Prefix Lookup:** Support case-insensitive prefix search across both **product names** and **product brands** using a dual-root Trie (`O(P + M)`), alongside a sequential Linear Search baseline (`O(N * (L + P))`).
- **Inventory-Aware Ranking:** Keep raw retrieval separate from ranking and prioritize in-stock items ahead of out-of-stock items, followed by popularity score, search frequency, and product ID.
- **Live Inventory Management:** Persist catalog items and stock changes in SQLite (`node:sqlite`) while synchronizing the in-memory search index on writes.
- **Analytics & Benchmarking:** Provide real-time SQL-aggregated catalog analytics and reproducible Trie vs. Linear Search latency comparisons across dataset sizes from `100` to `10,000` products.

---

## 2. Project Architecture

```text
smartsearch/
├── backend/
│   ├── algorithms/          # Member 1: Core data structures, ranking & unified search engine
│   │   ├── trie.js          # Dual-root Trie (name + brand) with insert, remove, update, search
│   │   ├── linearSearch.js  # Sequential prefix search baseline over names and brands
│   │   ├── ranking.js       # Inventory-aware product ranking (stock, popularity, frequency, ID)
│   │   └── searchEngine.js  # Unified interface for raw and ranked Trie/Linear search
│   ├── benchmarks/          # Member 2: Standalone benchmark script & measured output
│   │   ├── benchmark.js
│   │   └── results.json
│   ├── data/
│   │   └── products.json    # 10,000-product seed dataset
│   ├── db/                  # SQLite connection, schema, seed script, and local DB file
│   │   ├── database.js
│   │   ├── schema.sql
│   │   └── seed.js
│   ├── src/                 # Member 2: Express HTTP API layered architecture
│   │   ├── app.js           # Express app setup, CORS, JSON parser, route mounting, error handlers
│   │   ├── server.js        # Loads .env, initializes search index from SQLite, starts server
│   │   ├── routes/          # Express routes (products, search, benchmark, analytics)
│   │   ├── controllers/     # Request/response orchestration and error forwarding
│   │   ├── services/        # Business logic and in-memory search index synchronization
│   │   ├── repositories/    # Parameterized SQLite queries and SQL aggregations
│   │   ├── middleware/      # Query/body validation and centralized error handling
│   │   └── utils/           # Custom HttpError class
│   ├── tests/               # Unit tests (Member 1) & HTTP integration tests (Member 2)
│   ├── .env.example
│   └── package.json
├── frontend/                # Member 3: React + Vite + Recharts SPA
│   ├── src/
│   │   ├── components/      # Search, Inventory, Analytics, and Benchmark dashboards & modals
│   │   ├── services/api.js  # Centralized fetch API client (VITE_API_BASE_URL)
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── index.html
│   ├── vite.config.js       # Dev server (port 5173) and /api proxy to http://localhost:5000
│   ├── .env.example
│   └── package.json
└── README.md
```

### Request Flow & Search Index Lifecycle

1. On startup ([backend/src/server.js](backend/src/server.js)), the server loads `backend/.env`, opens SQLite via [backend/db/database.js](backend/db/database.js), applies [backend/db/schema.sql](backend/db/schema.sql), and calls `initializeSearchIndex()` to load all products into the in-memory Trie and Linear Search array once.
2. `GET` search requests read directly from the in-memory index without querying SQLite on every request.
3. Product writes (`POST /api/products`, `PATCH /api/products/:id`, `PATCH /api/products/:id/stock`) persist to SQLite first and then call `syncSearchIndex()` so the in-memory search index stays synchronized.
4. All expected `4xx` validation/not-found errors (`HttpError`), malformed JSON body errors (`SyntaxError`), and unexpected `500` errors flow through [backend/src/middleware/errorHandler.js](backend/src/middleware/errorHandler.js).

---

## 3. Technology Stack

- **Core Algorithms & Testing:** Zero-dependency JavaScript (CommonJS), Node.js built-in `node:test` and `node:assert/strict`
- **Backend:** Node.js (tested on `v24.12.0` / `v26.15.0`, using built-in `node:sqlite` `DatabaseSync` and `perf_hooks`), Express (`^5.3.0`), `cors` (`^2.8.6`), `dotenv` (`^18.0.10`)
- **Database:** SQLite (`backend/db/smartsearch.db`, schema in [backend/db/schema.sql](backend/db/schema.sql))
- **Frontend:** React (`^18.3.1`), Vite (`^6.0.11`), Recharts (`^2.15.0`)

---

## 4. Team Contributions Overview

| Member | Role | Primary Modules |
| :--- | :--- | :--- |
| **Member 1** | Core Algorithm Developer | `backend/algorithms/*`, algorithm unit/integration tests in `backend/tests/` |
| **Member 2** | Backend Developer | `backend/src/*`, `backend/db/*`, `backend/data/products.json`, `backend/benchmarks/*`, API integration tests |
| **Member 3** | Frontend Developer (MD Gaffar) | `frontend/*` (Search, Inventory, Analytics, and Benchmark dashboards, API client) |

---

## 5. Member 1 – Core Search Algorithms & Ranking

### Responsibilities

- Build and maintain a case-insensitive **Trie** supporting prefix search on both `product.name` and `product.brand`, duplicate product names with distinct IDs, safe removal/updates, and optional result limits.
- Implement a **Linear Search** baseline with identical matching, ID validation, and ID-deduplication semantics for benchmarking and fallback use.
- Keep **inventory-aware ranking** completely decoupled from raw retrieval algorithms.
- Expose a unified CommonJS **Search Engine** API (`initializeSearchEngine`, `searchTrieRaw`, `searchLinearRaw`, `searchTrieRanked`, `searchLinearRanked`) for backend integration.
- Verify correctness, parity, and edge-case safety using Node.js's built-in `node:test` runner.

### 5.1 Trie Data Structure & Operations ([backend/algorithms/trie.js](backend/algorithms/trie.js))

The Trie stores complete original product object references without mutating them and indexes both **product names** and **product brands**:

- **`TrieNode`**:
  - `children`: `Map<string, TrieNode>` (avoids prototype-key collisions such as `"constructor"` or `"toString"`).
  - `products`: `Array<Object>` storing complete product objects whose normalized key ends at this node (supports duplicate names with different IDs).
  - `isEndOfWord`: `boolean` marking terminal nodes.
- **`Trie`**:
  - `this.root`: `TrieNode` indexing normalized `product.name` keys.
  - `this.brandRoot`: `TrieNode` indexing normalized `product.brand` keys (whenever `product.brand` is a non-empty string).
  - Shared internal helpers (`_insertIntoRoot`, `_removeFromRoot`, `_collectPrefixMatches`) handle traversal, bottom-up node pruning, and deduplicated iterative DFS across both roots.

| Export | Signature | Behavior |
| :--- | :--- | :--- |
| `insertProduct` | `insertProduct(product) -> boolean` | Validates `product` (`id` and non-empty `name`), inserts into `root`, cleans up any stale `brandRoot` entry if replacing an existing `(name, id)` whose brand changed, and indexes `product.brand` in `brandRoot` when present. |
| `removeProduct` | `removeProduct(productName, productId?) -> boolean` | Removes the entry matching `productId` (or all products stored at `productName` when `productId` is omitted) from `root`, prunes unused nodes bottom-up, and removes each removed product's `id` from `brandRoot` without affecting other products sharing that brand. |
| `updateProduct` | `updateProduct(oldName, updatedProduct) -> boolean` | Validates `oldName` and `updatedProduct`, removes `(oldName, updatedProduct.id)` from both `root` and `brandRoot` via `removeProduct`, and re-inserts `updatedProduct` via `insertProduct`. |
| `searchPrefix` | `searchPrefix(prefix, limit?) -> Array<Object>` | Collects matching products from `root` and `brandRoot` via iterative DFS, deduplicates by `product.id` using a `Set`, preserves original object references, and stops early once `limit` unique results are collected. |
| `clearTrie` | `clearTrie() -> void` | Resets both `root` and `brandRoot` on the shared default `Trie` instance. |
| `Trie`, `TrieNode` | Class exports | Allows instantiating isolated Trie instances directly. |

> **Note:** Name-only removal without `productId` (`removeProduct("Apple")`) only removes products whose `name` is `"Apple"` in `this.root`; it does not accidentally delete a different product whose `brand` happens to be `"Apple"`.

### 5.2 Linear Search Baseline ([backend/algorithms/linearSearch.js](backend/algorithms/linearSearch.js))

`linearSearch(products, prefix, limit?)` provides a sequential baseline over an array of product objects:

- Scans `products` in array order and skips malformed entries (non-objects, arrays, missing/blank `name`, or invalid `id`).
- Checks whether `product.name` or `product.brand` (when present as a non-empty string) starts with the normalized prefix.
- Tracks matched IDs in a `Set` (`seenIds`) so a product matching both `name` and `brand` (or repeated with the same `id` in the input array) is returned only once.
- Returns original product references in raw dataset order (unranked) and terminates early once `limit` unique matches are found.

### 5.3 Case-Insensitive Matching & Duplicate Product-Name Handling

Both `Trie` and `linearSearch` enforce identical normalization, validation, and duplicate-handling semantics:

- **Key & Prefix Normalization:**
  - Stored keys (`product.name`, `product.brand`) are normalized with `.trim().toLowerCase()`.
  - Search `prefix` must be a string containing at least one non-whitespace character (`""`, `"   "`, `null`, `undefined`, and non-strings return `[]`). Leading whitespace is trimmed (`prefix.trimStart().toLowerCase()`) while trailing spaces (e.g., `"apple "`) stay exact.
- **Optional `limit`:**
  - When omitted or `null`, all unique matches are returned.
  - Non-numbers, `NaN`, or values `<= 0` return `[]`; positive numbers are floored with `Math.floor(limit)`.
  - Deduplication runs before counting toward `limit`, so a product matching both `name` and `brand` consumes only one slot.
- **Duplicate Product Names with Unique IDs:**
  - `isValidId` accepts any non-`NaN` number (including `0`) and any non-empty trimmed string.
  - `TrieNode.products` holds an array of products so multiple listings with identical names and distinct IDs coexist and are returned separately.
  - `removeProduct(name, id)` and `updateProduct(oldName, updatedProduct)` mutate only the matching `id` while preserving sibling duplicates.

### 5.4 Inventory-Aware Ranking Rules ([backend/algorithms/ranking.js](backend/algorithms/ranking.js))

`rankProducts(products)` returns a **new** sorted array without mutating the input array, filtering invalid entries and defaulting missing or non-finite numeric fields to `0` (`toSafeNumber`). Products are ordered strictly by:

1. **In-stock products first:** Products with `stockQuantity > 0` always rank ahead of products with `stockQuantity <= 0`.
2. **Popularity score descending:** Higher `popularityScore` ranks higher within the same stock tier.
3. **Search frequency descending:** Higher `searchFrequency` breaks ties when stock status and `popularityScore` are equal.
4. **Product ID ascending:** Deterministic tie-breaker (`compareIdsAscending` supports numeric and string IDs) when all preceding signals match.

### 5.5 Search Engine Integration & Raw vs. Ranked Separation ([backend/algorithms/searchEngine.js](backend/algorithms/searchEngine.js))

| Exported Function | Behavior |
| :--- | :--- |
| `initializeSearchEngine(products) -> number` | Clears the Trie (`clearTrie()`), validates and inserts each product via `insertProduct(product)`, and stores accepted objects in `indexedProducts` without mutating the caller's array. Returns the indexed count. |
| `searchTrieRaw(prefix, limit?) -> Array<Object>` | Delegates to `searchPrefix(prefix, limit)` in raw Trie DFS order without ranking. |
| `searchLinearRaw(prefix, limit?) -> Array<Object>` | Delegates to `linearSearch(indexedProducts, prefix, limit)` in dataset order without ranking. |
| `searchTrieRanked(prefix, limit?) -> Array<Object>` | Validates `limit`, fetches **all** matching products via `searchPrefix(prefix)` (without pre-limiting), sorts with `rankProducts()`, and applies `limit` afterward via `rankAndSlice()`. |
| `searchLinearRanked(prefix, limit?) -> Array<Object>` | Validates `limit`, fetches **all** matching products via `linearSearch(indexedProducts, prefix)`, sorts with `rankProducts()`, and applies `limit` afterward via `rankAndSlice()`. |

> **Why `limit` is applied after ranking in ranked mode:** Pre-limiting during raw retrieval could drop high-scoring in-stock items located deeper in the Trie or later in the dataset array. Fetching all `R` matches before calling `rankProducts()` guarantees that `searchTrieRanked` and `searchLinearRanked` always return the exact same top-`limit` products.

### 5.6 Algorithm Time & Space Complexity

| Operation | Time Complexity | Space Complexity | Implementation Notes |
| :--- | :--- | :--- | :--- |
| `Trie.insertProduct` | `O(L_name + L_brand + D)` | `O(L_name + L_brand)` | Walks name and brand characters; `D` is entries at the terminal node scanned for matching `id`. Overall Trie storage is `O(T + N)` across `T` distinct prefix characters and `N` products. |
| `Trie.removeProduct` | `O(L_name + D + R * (L_brand + D_b))` | `O(L_name + L_brand + R)` | `R` is removed items (`1` with `productId`, `D` without); includes bottom-up pruning of empty nodes in both roots. |
| `Trie.updateProduct` | `O(L_old + L_new + D)` | `O(L_old + L_new)` | Combines `removeProduct` on old name/brand with `insertProduct` on new name/brand. |
| `Trie.searchPrefix` / `searchTrieRaw` | `O(P + M)` | `O(H + K)` | `P` = prefix length; `M` = nodes/products visited in matching name/brand subtrees (stops early at `limit`). `H` = max subtree depth for the iterative DFS stack; `K` = unique matches in `results` and `seenIds` (`K <= limit`). |
| `linearSearch` / `searchLinearRaw` | `O(N * (L + P))` | `O(K + L + P)` | `N` = input array length; `L` = average name/brand length normalized; `P` = prefix length (stops early at `limit`). `K` = unique matches in `results` and `seenIds`. |
| `rankProducts` | `O(R log R)` | `O(R)` | Filters/copies `R` candidate products (`O(R)`) and sorts via `Array.prototype.sort` (`O(R log R)`). |
| `searchTrieRanked` | `O(P + M + R log R)` | `O(H + R)` | Collects all `R` matches via Trie before sorting and slicing. |
| `searchLinearRanked` | `O(N * (L + P) + R log R)` | `O(R + L + P)` | Collects all `R` matches via Linear Search before sorting and slicing. |

### 5.7 Algorithm Testing Methodology & Verified Results

- Tests use Node.js's built-in `node:test` (`describe`, `it`, `beforeEach`) and `node:assert/strict` with zero external dependencies.
- Coverage includes name and brand prefix matching (lower/upper/mixed case), name+brand deduplication with `limit` slot preservation, duplicate product names with distinct IDs across insert/remove/update/search, brand-index synchronization, invalid/edge-case inputs (`null`, `undefined`, non-strings, invalid limits, numeric ID `0`), ranking strictness & non-mutation, and Trie vs. Linear parity.

Run Member 1's algorithm tests from the repository root:

```powershell
node --test backend/tests/trie.test.js backend/tests/linearSearch.test.js backend/tests/ranking.test.js backend/tests/searchEngine.test.js
```

| Test Suite | File | Passed | Failed |
| :--- | :--- | :---: | :---: |
| Linear Search Algorithm Tests | [backend/tests/linearSearch.test.js](backend/tests/linearSearch.test.js) | 10 | 0 |
| Product Ranking Algorithm Tests | [backend/tests/ranking.test.js](backend/tests/ranking.test.js) | 7 | 0 |
| Combined Search Engine Tests | [backend/tests/searchEngine.test.js](backend/tests/searchEngine.test.js) | 10 | 0 |
| Trie (Prefix Tree) Algorithm Tests | [backend/tests/trie.test.js](backend/tests/trie.test.js) | 16 | 0 |
| **Total (Verified on Node.js `v26.15.0`)** | **4 suites** | **43** | **0** |

### Files Developed by Member 1

- [backend/algorithms/trie.js](backend/algorithms/trie.js)
- [backend/algorithms/linearSearch.js](backend/algorithms/linearSearch.js)
- [backend/algorithms/ranking.js](backend/algorithms/ranking.js)
- [backend/algorithms/searchEngine.js](backend/algorithms/searchEngine.js)
- [backend/tests/trie.test.js](backend/tests/trie.test.js)
- [backend/tests/linearSearch.test.js](backend/tests/linearSearch.test.js)
- [backend/tests/ranking.test.js](backend/tests/ranking.test.js)
- [backend/tests/searchEngine.test.js](backend/tests/searchEngine.test.js)

---

## 6. Member 2 – Backend Setup & REST API Documentation

### 6.1 Backend Setup Instructions (Windows PowerShell)

All backend commands should be run from the `backend` folder:

```powershell
Set-Location backend
```

1. **Install dependencies:**
   ```powershell
   npm.cmd install
   ```
2. **Configure environment variables (optional):**
   Defaults are defined in [backend/.env.example](backend/.env.example) (`PORT=5000`, `DB_PATH=./db/smartsearch.db`). To customize them, copy `.env.example` to `.env`:
   ```powershell
   Copy-Item .env.example .env
   ```
3. **Seed the SQLite database:**
   Loads the 10,000 products from [backend/data/products.json](backend/data/products.json) into `backend/db/smartsearch.db` using `INSERT OR IGNORE` inside a SQLite transaction (safe to re-run without duplicating IDs):
   ```powershell
   npm.cmd run seed
   ```
4. **Start the backend server:**
   ```powershell
   npm.cmd start
   ```
   For development with automatic restarts on file changes (`node --watch src/server.js`):
   ```powershell
   npm.cmd run dev
   ```
   The server listens on `http://localhost:5000` (or the `PORT` configured in `backend/.env`).
5. **Run the benchmark script (optional):**
   Generates/updates [backend/benchmarks/results.json](backend/benchmarks/results.json) consumed by `GET /api/benchmark`:
   ```powershell
   node benchmarks/benchmark.js
   ```
6. **Run the full backend test suite (algorithms + API integration):**
   Tests must run sequentially (`--test-concurrency=1`) so integration suites sharing the SQLite database do not conflict:
   ```powershell
   npm.cmd test -- --test-concurrency=1
   ```

### 6.2 Implemented API Endpoints

All endpoints return JSON. Unless noted otherwise, successful responses use `{ "success": true, ... }` and error responses use `{ "success": false, "message": "..." }`.

#### Health Check

##### `GET /api/health`
- **Purpose:** Verifies that the Express backend is running.
- **Parameters:** None.
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "SearchSmart X backend is running"
  }
  ```

#### Products (Inventory Management)

##### `GET /api/products`
- **Purpose:** Lists products from SQLite ordered by `id ASC`, with optional filtering.
- **Query Parameters:**
  - `category` *(optional, string)* — Case-insensitive exact match (`COLLATE NOCASE`). Leading/trailing whitespace is trimmed; blank strings are ignored.
  - `brand` *(optional, string)* — Case-insensitive exact match (`COLLATE NOCASE`). Leading/trailing whitespace is trimmed; blank strings are ignored.
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "count": 2,
    "data": [
      {
        "id": 1,
        "name": "Track Pants Aeroready (Size L) - Core Black",
        "category": "Clothing",
        "brand": "Adidas",
        "price": 25.49,
        "stockQuantity": 348,
        "popularityScore": 435,
        "searchFrequency": 2485
      }
    ]
  }
  ```

##### `POST /api/products`
- **Purpose:** Creates a new product in SQLite and synchronizes the in-memory search index.
- **Request Body (JSON object):**
  - `name` *(required, non-empty string)*
  - `category` *(required, non-empty string)*
  - `brand` *(required, non-empty string)*
  - `price` *(required, finite number `>= 0`)*
  - `stockQuantity` *(required, integer `>= 0`)*
  - `popularityScore` *(required, integer `>= 0`)*
  - `searchFrequency` *(optional, integer `>= 0`, defaults to `0`)*
- **Response (`201 Created`):**
  ```json
  {
    "success": true,
    "data": {
      "id": 10001,
      "name": "Wireless Mouse Pro",
      "category": "Accessories",
      "brand": "Logitech",
      "price": 49.99,
      "stockQuantity": 25,
      "popularityScore": 500,
      "searchFrequency": 0
    }
  }
  ```

##### `PATCH /api/products/:id`
- **Purpose:** Updates one or more product detail fields in SQLite and synchronizes the in-memory search index. Does **not** allow changing `stockQuantity`.
- **Path Parameters:** `id` *(required, positive integer)*
- **Request Body (JSON object, at least one allowed field required):**
  - Allowed fields: `name`, `category`, `brand` (non-empty strings), `price` (finite number `>= 0`), `popularityScore`, `searchFrequency` (integers `>= 0`).
  - Passing `stockQuantity` returns `400 Bad Request` directing callers to `PATCH /api/products/:id/stock`.
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "id": 1,
      "name": "Updated Product Name",
      "category": "Clothing",
      "brand": "Adidas",
      "price": 29.99,
      "stockQuantity": 348,
      "popularityScore": 450,
      "searchFrequency": 2485
    }
  }
  ```
- **Not Found (`404 Not Found`):** Returned when no product exists with `:id`.

##### `PATCH /api/products/:id/stock`
- **Purpose:** Updates only `stockQuantity` for a product in SQLite and synchronizes the in-memory search index.
- **Path Parameters:** `id` *(required, positive integer)*
- **Request Body (JSON object):** `stockQuantity` *(required, integer `>= 0`)*
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "id": 1,
      "name": "Track Pants Aeroready (Size L) - Core Black",
      "category": "Clothing",
      "brand": "Adidas",
      "price": 25.49,
      "stockQuantity": 0,
      "popularityScore": 435,
      "searchFrequency": 2485
    }
  }
  ```
- **Not Found (`404 Not Found`):** Returned when no product exists with `:id`.

#### Search

All search endpoints share query validation via [backend/src/middleware/validateSearchQuery.js](backend/src/middleware/validateSearchQuery.js):
- `prefix` *(required, non-blank string)* — Case-insensitive prefix match. Leading whitespace is trimmed while trailing spaces (e.g., `"apple "`) are preserved.
- `limit` *(optional, positive integer)* — Maximum number of returned results.

##### `GET /api/search?prefix=...&limit=...`
- **Purpose:** Primary ranked product search using the Trie index followed by inventory-aware ranking (`searchTrieRanked`).
- **Behavior:** Collects all matching products from the Trie, sorts the full match set using the ranking rules in Section 5.4, and then slices to `limit` (if provided).
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "count": 1,
    "data": [
      {
        "id": 8,
        "name": "AirPods Max Standard (USB-C Case) - Midnight",
        "category": "Headphones",
        "brand": "Apple",
        "price": 340,
        "stockQuantity": 0,
        "popularityScore": 268,
        "searchFrequency": 0
      }
    ]
  }
  ```

##### `GET /api/search/trie?prefix=...&limit=...`
- **Purpose:** Raw (unranked) Trie prefix search (`searchTrieRaw`), useful for comparing raw retrieval behavior against Linear Search.
- **Behavior:** Returns matching products in Trie DFS traversal order without ranking, stopping early once `limit` matches are collected.
- **Response (`200 OK`):** Same `{ "success": true, "count": ..., "data": [...] }` structure.

##### `GET /api/search/linear?prefix=...&limit=...`
- **Purpose:** Raw (unranked) sequential Linear Search (`searchLinearRaw`) over the initialized product array.
- **Behavior:** Scans initialized products in array order without ranking, stopping early once `limit` matches are collected.
- **Response (`200 OK`):** Same `{ "success": true, "count": ..., "data": [...] }` structure.

#### Benchmark

##### `GET /api/benchmark`
- **Purpose:** Returns the saved Trie vs. Linear Search benchmark results from [backend/benchmarks/results.json](backend/benchmarks/results.json). Does **not** re-run the benchmark script when requested.
- **Parameters:** None.
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "generatedAt": "2026-12-12T09:09:44.676Z",
      "environment": { "nodeVersion": "v24.12.0", "platform": "win32", "arch": "x64" },
      "configuration": {
        "datasetPath": "backend/data/products.json",
        "totalProductsLoaded": 10000,
        "datasetSizes": [100, 500, 1000, 5000, 10000],
        "warmupIterations": 100,
        "measurementRounds": 10,
        "iterationsPerRound": 50,
        "totalMeasuredIterations": 500,
        "resultLimit": null,
        "prefixes": [
          { "type": "Short (1 char)", "prefix": "m" },
          { "type": "Medium (3 chars)", "prefix": "iph" },
          { "type": "Long (6 chars)", "prefix": "iphone" },
          { "type": "No-match", "prefix": "zzz" }
        ]
      },
      "buildMetrics": [
        { "datasetSize": 100, "indexedCount": 100, "trieBuildTimeMs": 1.7899 }
      ],
      "results": [
        {
          "datasetSize": 100,
          "indexedCount": 100,
          "prefixType": "Short (1 char)",
          "prefix": "m",
          "matchCount": 16,
          "idsMatched": true,
          "trieAvgMs": 0.032262,
          "linearAvgMs": 0.01326,
          "speedupRatio": 0.41,
          "trieBuildTimeMs": 1.7899
        }
      ],
      "summary": {
        "totalCases": 20,
        "trieFasterCases": 15,
        "linearFasterCases": 5,
        "equalLatencyCases": 0,
        "allIdsVerified": true,
        "minSpeedupRatio": 0.41,
        "maxSpeedupRatio": 6912.25
      }
    }
  }
  ```
- **Error Responses:** `404 Not Found` if `results.json` is missing; `500 Internal Server Error` if `results.json` contains invalid JSON or an invalid payload structure.

#### Analytics

##### `GET /api/analytics`
- **Purpose:** Returns real-time product, stock, category, and brand counts computed directly in SQLite via SQL aggregation (`COUNT(*)`, `COALESCE(SUM(CASE ...), 0)`, and `GROUP BY`) without loading all product rows into JavaScript.
- **Parameters:** None.
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "totalProducts": 10000,
      "inStockProducts": 8777,
      "outOfStockProducts": 1223,
      "categoryCounts": [
        { "category": "Accessories", "count": 1667 },
        { "category": "Headphones", "count": 1667 },
        { "category": "Laptops", "count": 1667 },
        { "category": "Mobiles", "count": 1667 },
        { "category": "Clothing", "count": 1666 },
        { "category": "Home Appliances", "count": 1666 }
      ],
      "brandCounts": [
        { "brand": "Apple", "count": 1069 },
        { "brand": "Samsung", "count": 733 }
      ]
    }
  }
  ```
  *(Groups in `categoryCounts` and `brandCounts` are ordered by `count DESC`, then alphabetically ascending.)*

### 6.3 Validation Errors & Common Setup Issues

| Status | Trigger | Example Message |
| :---: | :--- | :--- |
| `400` | Missing or blank `prefix` on `/api/search*` | `"Query parameter \"prefix\" is required"` / `"Invalid query parameter: \"prefix\" must be a non-empty string"` |
| `400` | Invalid `limit` on `/api/search*` (non-integer, `<= 0`, repeated param) | `"Invalid query parameter: \"limit\" must be a positive integer"` |
| `400` | Repeated `category` or `brand` query param on `/api/products` | `"Invalid query parameter: \"category\" must be a single string value"` |
| `400` | Invalid JSON body or non-object body | `"Invalid JSON in request body"` / `"Request body must be a JSON object"` |
| `400` | Invalid/missing fields on `POST /api/products`, invalid `:id`, empty `PATCH` body, or `stockQuantity` passed to `PATCH /api/products/:id` | `"Validation failed: ..."` or `"\"stockQuantity\" cannot be updated through this endpoint; use PATCH /api/products/:id/stock"` |
| `404` | Unknown route, unknown product `:id`, or missing `results.json` on `GET /api/benchmark` | `"Route not found: ..."`, `"Product with ID ... not found"`, or `"Benchmark results file not found..."` |
| `409` | SQLite unique/primary key conflict on `POST /api/products` | `"Product conflict: a product with this unique identifier already exists"` |
| `500` | Invalid JSON/structure in `results.json` or unhandled DB/server error | `"Benchmark results file contains invalid JSON."` / `"Internal server error"` |

#### Common Setup Issues (Windows PowerShell)

1. **`npm` blocked by PowerShell execution policy (`npm.ps1 cannot be loaded`):** Use `npm.cmd` instead of `npm` (e.g., `npm.cmd install`, `npm.cmd run seed`, `npm.cmd test -- --test-concurrency=1`).
2. **`GET /api/benchmark` returns `404`:** `backend/benchmarks/results.json` has not been generated yet. Run `node benchmarks/benchmark.js` from `backend/`.
3. **Database has `0` products on startup or `GET /api/analytics`:** Run `npm.cmd run seed` from `backend/` to populate `backend/db/smartsearch.db`.
4. **Tests fail when run in parallel:** Always pass `--test-concurrency=1` (`npm.cmd test -- --test-concurrency=1`) so integration test files execute sequentially against SQLite.
5. **`ExperimentalWarning: SQLite is an experimental feature` in console output:** Expected informational warning from Node.js `node:sqlite`; ensure you are using a Node.js version that includes `node:sqlite` (requires Node.js `>= 22.5.0`, tested on `v24.12.0` and `v26.15.0`).

---

## 7. Trie vs. Linear Search Benchmark

### 7.1 Benchmark Methodology ([backend/benchmarks/benchmark.js](backend/benchmarks/benchmark.js))

- **Dataset subsets:** Tests slices of `100`, `500`, `1,000`, `5,000`, and `10,000` products from [backend/data/products.json](backend/data/products.json).
- **Derived prefixes:** Selects real prefixes from product names in the smallest subset (`"m"` for 1 char, `"iph"` for 3 chars, `"iphone"` for 6 chars) plus `"zzz"` verified to have 0 matches across all 10,000 products.
- **Fair timing controls:**
  - Measures `initializeSearchEngine(subset)` separately using `performance.now()` (`perf_hooks`).
  - Verifies identical returned product IDs (order-independent) before timing.
  - Runs `100` warm-up iterations per algorithm per query before measurement.
  - Measures `500` iterations per algorithm per query (`10` alternating rounds × `50` calls), switching which algorithm runs first each round.
  - Omits `limit` so both algorithms collect every matching product (`searchTrieRaw` vs. `searchLinearRaw`).

### 7.2 Actual Benchmark Findings ([backend/benchmarks/results.json](backend/benchmarks/results.json))

Measured on `2026-12-12T09:09:44.676Z` (Node `v24.12.0`, `win32 x64`). All `20 / 20` cases passed product ID parity verification (`allIdsVerified: true`). Overall, Trie was faster in **15 / 20** cases and Linear Search was faster in **5 / 20** cases (`Linear Avg / Trie Avg` speedup ranged from `0.41x` to `6912.25x`).

#### Build Time by Dataset Size

| Dataset Size | Indexed Count | Trie Build Time (ms) |
| ---: | ---: | ---: |
| 100 | 100 | 1.7899 |
| 500 | 500 | 8.5000 |
| 1,000 | 1,000 | 5.0159 |
| 5,000 | 5,000 | 23.5179 |
| 10,000 | 10,000 | 46.0782 |

#### Search Latency Measurements

| Dataset Size | Prefix | Matches | Trie Avg (ms) | Linear Avg (ms) | Speedup (`Linear / Trie`) |
| ---: | :--- | ---: | ---: | ---: | ---: |
| 100 | `"m"` (1 char) | 16 | 0.032262 | 0.013260 | 0.41x |
| 100 | `"iph"` (3 chars) | 8 | 0.019332 | 0.022039 | 1.14x |
| 100 | `"iphone"` (6 chars) | 8 | 0.008959 | 0.005727 | 0.64x |
| 100 | `"zzz"` (no-match) | 0 | 0.000082 | 0.004792 | 58.29x |
| 500 | `"m"` (1 char) | 53 | 0.042008 | 0.026357 | 0.63x |
| 500 | `"iph"` (3 chars) | 29 | 0.017794 | 0.025384 | 1.43x |
| 500 | `"iphone"` (6 chars) | 29 | 0.018021 | 0.027118 | 1.50x |
| 500 | `"zzz"` (no-match) | 0 | 0.000087 | 0.026289 | 302.86x |
| 1,000 | `"m"` (1 char) | 91 | 0.091717 | 0.067113 | 0.73x |
| 1,000 | `"iph"` (3 chars) | 50 | 0.034984 | 0.068824 | 1.97x |
| 1,000 | `"iphone"` (6 chars) | 50 | 0.034303 | 0.065334 | 1.90x |
| 1,000 | `"zzz"` (no-match) | 0 | 0.000097 | 0.056187 | 580.44x |
| 5,000 | `"m"` (1 char) | 447 | 0.413867 | 0.402694 | 0.97x |
| 5,000 | `"iph"` (3 chars) | 237 | 0.139030 | 0.401243 | 2.89x |
| 5,000 | `"iphone"` (6 chars) | 237 | 0.136709 | 0.374796 | 2.74x |
| 5,000 | `"zzz"` (no-match) | 0 | 0.000115 | 0.307306 | 2672.22x |
| 10,000 | `"m"` (1 char) | 880 | 0.578908 | 0.791717 | 1.37x |
| 10,000 | `"iph"` (3 chars) | 471 | 0.313742 | 0.931391 | 2.97x |
| 10,000 | `"iphone"` (6 chars) | 471 | 0.340264 | 1.211580 | 3.56x |
| 10,000 | `"zzz"` (no-match) | 0 | 0.000159 | 1.097665 | 6912.25x |

**Key takeaway from the measured data:**
- On **unmatched prefixes (`"zzz"`)**, the Trie finishes in `0.00008–0.00016 ms` because it exits at the first missing character, outperforming Linear Search by `58.29x` (100 items) up to `6912.25x` (10,000 items).
- On **specific prefixes (`"iph"`, `"iphone"`)**, the Trie scales far better as catalog size grows, reaching `2.97x` (`"iph"`) and `3.56x` (`"iphone"`) faster than Linear Search at `10,000` products.
- On **small datasets (`100–5,000`) for the broad 1-character prefix (`"m"`)** (and `"iphone"` at `100` items), Linear Search was faster (`0.41x–0.97x`) because traversing a broad Trie subtree with an iterative stack and `Array.from(node.children.values())` has higher constant-factor overhead when many items match; by `10,000` items, the Trie pulls ahead even on `"m"` (`1.37x`).

---

## Why We Selected Trie

SearchSmart X uses an in-memory **dual-root Trie (Prefix Tree)** (`root` for `product.name` and `brandRoot` for `product.brand` in [backend/algorithms/trie.js](backend/algorithms/trie.js)) as its primary search data structure. Its selection is based on prefix-lookup characteristics compared against common alternatives:

| Approach | Prefix Lookup Time | Extra Index Space | Comparison with SearchSmart X's Dual-Root Trie |
| :--- | :--- | :--- | :--- |
| **Dual-Root Trie (Actual Implementation)** | `O(P + M)` | `O(T + N)` | Walks `P` prefix characters directly to the matching subtree, exits immediately on non-matching prefixes (`0.000159 ms` for `"zzz"` at 10k items), and supports both `name` and `brand` prefix search with duplicate-name handling (`TrieNode.products[]`) and `Set` ID deduplication. |
| **Linear Search (Implemented Baseline)** | `O(N * (L + P))` | `O(1)` extra index (`O(N)` array already held) | Implemented in [backend/algorithms/linearSearch.js](backend/algorithms/linearSearch.js) for benchmarking and comparison. Scans every product and normalizes strings on each query, scaling linearly with `N` (`1.097665 ms` on `"zzz"` at 10k items vs. `0.000159 ms` for Trie). |
| **SQL Prefix Search (`LIKE 'prefix%'`) (Alternative, Not Used)** | Depends on B-Tree index (`O(log N + M)`) or full table scan (`O(N)`) | B-Tree index on normalized column(s) | Requires a SQLite round-trip and row hydration on every keystroke, and a standard SQLite `TEXT` index requires normalized expression/collation indexing across two columns (`name` and `brand`) to avoid table scans. SearchSmart X reserves SQLite for durable writes and `GROUP BY` analytics, serving search reads from memory. |
| **Sorted Array + Binary Search (Alternative, Not Used)** | `O(P log N + M)` | `O(N)` per index | Binary search can locate a prefix range (`lower_bound` / `upper_bound`), but maintaining sorted order on live `POST`/`PATCH` mutations requires `O(N)` array shifts unless rebuilt, and dual-field (`name` + `brand`) lookups require two separate sorted arrays. A Trie avoids array shifting and naturally shares character prefixes. |

*Note:* Only the **Dual-Root Trie** and **Linear Search** are implemented in SearchSmart X; SQL `LIKE` search and sorted-array binary search are architectural alternatives evaluated during design, not implemented code paths.

---

## Trade-offs & Optimisations

### 1. Trie Memory Overhead vs. Query Latency
- **Trade-off:** Maintaining two Trie roots (`root` for names, `brandRoot` for brands) plus the `indexedProducts` array in [backend/algorithms/searchEngine.js](backend/algorithms/searchEngine.js) uses `O(T + N)` memory, where `T` is the total distinct prefix characters across names and brands and `N` is the catalog size. By contrast, Linear Search requires no auxiliary tree nodes.
- **Mitigation / Optimization:** `TrieNode` stores references to the original product objects rather than cloning fields, uses `Map<string, TrieNode>` (preventing prototype-key collisions such as `"constructor"` or `"toString"`), and prunes empty nodes bottom-up in `_removeFromRoot()` when products are removed or updated.

### 2. Prefix Matching vs. Substring / Fuzzy Search
- **Trade-off:** A standard Trie matches **prefixes** (`"iph"` → `"iPhone 16 Pro"`, `"app"` → `"Apple"`), not arbitrary mid-string substrings (`"pro"` matching `"AirPods Pro"`) or typo-tolerant fuzzy queries.
- **Optimization:** Indexing both `product.name` and `product.brand` in separate roots allows brand-led queries (e.g., searching `"Samsung"` or `"Apple"`) to match products whose names do not start with the brand name, without paying the memory/index-build blowup of suffix trees or n-gram inverted indices.

### 3. Ranking and Sorting Cost (`O(R log R)`)
- **Trade-off:** In `searchTrieRanked()` ([backend/algorithms/searchEngine.js](backend/algorithms/searchEngine.js)), applying `limit` *before* ranking would discard high-scoring in-stock items located deeper in the Trie. Consequently, ranked search collects all `R` matching products first and sorts the full match array via `rankProducts()` (`O(R log R)`) before slicing to `limit`.
- **Potential Optimization:** For broad prefixes where `R` is large and `limit = K` is small (e.g., `K = 8` autocomplete suggestions), replacing a full `O(R log R)` sort with a bounded size-`K` min-heap (`O(R log K)`) or caching ranked results for hot short prefixes would reduce sorting overhead without changing result order.

### 4. Full Search-Index Rebuild After Product Writes
- **Trade-off:** In the current backend ([backend/src/controllers/productController.js](backend/src/controllers/productController.js) and [backend/src/services/searchService.js](backend/src/services/searchService.js)), every `POST /api/products`, `PATCH /api/products/:id`, and `PATCH /api/products/:id/stock` calls `syncSearchIndex()`, which delegates to `initializeSearchIndex()`. That reloads all products from SQLite and rebuilds the entire Trie and `indexedProducts` array (`46.0782 ms` measured build time at `10,000` items) rather than mutating only the affected record.
- **Why / Optimization Path:** Full reload guarantees strict parity between SQLite and memory after writes and is acceptable for a 10,000-item catalog with infrequent inventory edits. At larger scale or higher write throughput, `searchService.js` can call `insertProduct()` and `updateProduct()`—which are already implemented in [backend/algorithms/trie.js](backend/algorithms/trie.js)—to perform `O(L)` incremental updates instead of `O(N * L)` full rebuilds.

### 5. Cases Where Linear Search Outperforms Trie
- **Measured Observation:** In [backend/benchmarks/results.json](backend/benchmarks/results.json), Linear Search beat the Trie in **5 / 20** benchmark cases: broad 1-character prefix `"m"` on datasets of `100` (`0.41x`), `500` (`0.63x`), `1,000` (`0.73x`), and `5,000` (`0.97x`) items, and `"iphone"` at `100` items (`0.64x`).
- **Root Cause & Optimization:** When a broad prefix matches a large subtree on a small array, `_collectPrefixMatches()` incurs per-node DFS stack operations, `Set` lookups, and `Array.from(node.children.values())` array allocations at every visited node ([backend/algorithms/trie.js](backend/algorithms/trie.js)), whereas a tight `for` loop over a small array has minimal constant overhead and good CPU cache locality. At `10,000` products, asymptotic scaling takes over and the Trie wins across every tested prefix (`1.37x` on `"m"`, `2.97x` on `"iph"`, `3.56x` on `"iphone"`, and `6912.25x` on `"zzz"`). Avoiding `Array.from()` allocation during DFS (iterating `node.children.values()` directly or caching child arrays) would further reduce Trie constant factors.

### 6. Render Free-Tier SQLite Ephemeral Persistence & Startup Seeding
- **Trade-off:** SQLite (`node:sqlite` via [backend/db/database.js](backend/db/database.js)) keeps setup zero-dependency and runs SQL `GROUP BY` analytics locally in milliseconds, but on Render's free tier the container filesystem is ephemeral.
- **Mitigation:** On server startup, `initializeStartupState()` in [backend/src/server.js](backend/src/server.js) checks `seedIfEmpty()` ([backend/db/seed.js](backend/db/seed.js)) and automatically seeds all `10,000` products from [backend/data/products.json](backend/data/products.json) whenever the `products` table is empty. Any products or stock edits written at runtime do not survive a Render filesystem reset or redeploy.

---

## 8. Member 3 – Frontend Application & Setup

**Name:** MD Gaffar  
**Role:** Member 3 – Frontend Developer  
**College:** Sreenidhi Institute of Science and Technology (SNIST)  
**Department:** Artificial Intelligence and Machine Learning (AIML)  
**GitHub:** https://github.com/mdgaffar7869

### 8.1 Frontend Setup Instructions (Windows PowerShell)

Run frontend commands from the `frontend` folder (with the backend server running on port `5000` for local development):

```powershell
Set-Location frontend
```

1. **Install dependencies:**
   ```powershell
   npm.cmd install
   ```
2. **Configure API base URL (optional for local dev):**
   See [frontend/.env.example](frontend/.env.example):
   - By default (or with `VITE_API_BASE_URL=/api`), [frontend/vite.config.js](frontend/vite.config.js) proxies `/api` requests on `http://localhost:5173` to `http://localhost:5000`.
   - For separate backend deployments, set `VITE_API_BASE_URL` to your backend origin (e.g., `https://smartsearch-ijn8.onrender.com`); `resolveApiBaseUrl` in [frontend/src/services/api.js](frontend/src/services/api.js) automatically normalizes trailing slashes and appends `/api` if omitted.
3. **Start the development server:**
   ```powershell
   npm.cmd run dev
   ```
4. **Build for production:**
   ```powershell
   npm.cmd run build
   ```
   Preview the production bundle locally with `npm.cmd run preview`.

### 8.2 Frontend Contributions & Implemented Features

1. **Product Search Dashboard** ([SearchDashboard.jsx](frontend/src/components/SearchDashboard.jsx), [SearchBar.jsx](frontend/src/components/SearchBar.jsx), [ProductCard.jsx](frontend/src/components/ProductCard.jsx), [ProductGrid.jsx](frontend/src/components/ProductGrid.jsx))
   - Interactive product search interface built with React.js.
   - 250ms debounced live autocomplete suggestions (`limit=8`) with prefix highlighting and keyboard navigation (`ArrowUp`, `ArrowDown`, `Enter`, `Escape`).
   - **Ranked Search** (`GET /api/search`), **Trie Search** (`GET /api/search/trie`), and **Linear Search** (`GET /api/search/linear`) modes with configurable result limits (`12`, `24`, `48`, `100`).
   - Product cards displaying name, brand, category, formatted price, stock quantity, popularity/search metrics, and In Stock / Low Stock / Out of Stock badges, plus skeleton loading, error/retry, idle, and empty states.

2. **Inventory Management** ([InventoryDashboard.jsx](frontend/src/components/InventoryDashboard.jsx), [ProductFormModal.jsx](frontend/src/components/ProductFormModal.jsx), [StockUpdateModal.jsx](frontend/src/components/StockUpdateModal.jsx))
   - Connected to `GET /api/products` with responsive table display, quick catalog filtering (ID, name, brand, category), category/brand dropdown filters, and client-side pagination across the 10,000-product dataset.
   - Validated modals to create products (`POST /api/products`), edit product details (`PATCH /api/products/:id` without modifying `stockQuantity`), and update stock quantities separately (`PATCH /api/products/:id/stock` with quick adjustments) with automatic catalog refresh and feedback banners.

3. **Analytics Dashboard** ([AnalyticsDashboard.jsx](frontend/src/components/AnalyticsDashboard.jsx))
   - Real-time inventory visualizations using **Recharts** powered by `GET /api/analytics`.
   - Summary KPI cards (total, in-stock, out-of-stock, category/brand counts), stock availability donut/pie chart, category bar chart, horizontal brand distribution chart (`Top 10`, `Top 20`, `All`), and exact breakdown tables.

4. **Benchmark Dashboard** ([BenchmarkDashboard.jsx](frontend/src/components/BenchmarkDashboard.jsx))
   - Interactive performance comparison dashboard using **Recharts** powered by `GET /api/benchmark`.
   - Visualizes Trie vs. Linear average query latency bar charts by dataset size, scaling latency line charts from `100` to `10,000` products by prefix, speedup ratios, `100%` result ID parity status, Trie build times, and a filterable comparison table.

5. **Frontend Integration & Architecture** ([api.js](frontend/src/services/api.js), [Header.jsx](frontend/src/components/Header.jsx), [App.jsx](frontend/src/App.jsx), [vite.config.js](frontend/vite.config.js))
   - Centralized `fetch` service with `AbortController` request cancellation and consistent JSON error handling.
   - Vite (`localhost:5173`) `/api` development proxy to `http://localhost:5000` and configurable `VITE_API_BASE_URL` resolution for production builds.
   - Responsive four-tab UI and header with live backend health status (`GET /api/health`).

### 8.3 Technologies & How They Were Used

- **React.js** – Modular component architecture, hooks state management, and four interactive dashboards.
- **JavaScript** – Debounced autocomplete, API integration, form validation, pagination, filtering, and UI interactions.
- **Vite** – Local development server (`port 5173`), `/api` proxy, and production bundling.
- **Recharts** – Responsive bar, line, and pie charts with tooltips for the Analytics and Benchmark dashboards.
- **Node.js & Express.js** – Consuming backend REST APIs (`GET /api/health`, `/api/search*`, `/api/products*`, `/api/analytics`, `/api/benchmark`).
- **SQLite** – Persisting live inventory updates and serving SQL-aggregated analytics via backend APIs.
- **Git & GitHub** – Branch workflow and team integration.

---

## 9. Application Screenshots

### Product Search Dashboard

![SearchSmart X Product Search](docs/images/searchsmartx-product-search.png)

---

## Live Deployment

SearchSmart X is deployed across free hosting tiers (React + Vite SPA on Vercel, Node.js + Express + SQLite API on Render):

- **Frontend Application (Vercel):** https://smart-search-vu9e.vercel.app/
- **Backend Health Check (Render):** https://smartsearch-ijn8.onrender.com/api/health
- **Frontend API Configuration:** Production builds point `VITE_API_BASE_URL` to `https://smartsearch-ijn8.onrender.com` (normalized to `/api` by `resolveApiBaseUrl` in [frontend/src/services/api.js](frontend/src/services/api.js)).

### Free-Tier Operational Notes

- **Render Cold Starts:** Render's free web service tier spins down after periods of inactivity. The first request after idle spin-down can experience a noticeable cold-start delay while Node.js boots, seeds SQLite if empty, and builds the in-memory Trie for 10,000 products (`~46 ms` index build time once Node is running).
- **Ephemeral SQLite Storage:** Render's free tier does not provide persistent disk storage across instance restarts, container replacements, or redeploys. Any products created (`POST /api/products`) or updated (`PATCH /api/products/:id`, `PATCH /api/products/:id/stock`) are persisted only for the lifetime of the current container filesystem and **do not survive filesystem resets**. When a fresh instance starts with an empty database, `initializeStartupState()` in [backend/src/server.js](backend/src/server.js) automatically runs `seedIfEmpty()` to restore the baseline 10,000-product catalog from [backend/data/products.json](backend/data/products.json).
