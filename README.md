# smartsearch — SearchSmart X (Backend)

SearchSmart X is an inventory-aware product search backend built with Node.js, Express, and SQLite. It provides product management APIs, prefix-based product search powered by both a Trie (prefix tree) and Linear Search, inventory-aware ranking, SQLite inventory analytics, and an automated Trie vs. Linear Search benchmarking suite over a 10,000-product catalogue.

---

## 1. Backend Architecture

The `backend/` directory separates HTTP handling, business logic, database access, search algorithms, and benchmarking into distinct layers:

```text
backend/
├── algorithms/          # Core data structures & ranking (Trie, Linear Search, Ranking, Search Engine)
│   ├── trie.js
│   ├── linearSearch.js
│   ├── ranking.js
│   └── searchEngine.js
├── benchmarks/          # Standalone Trie vs. Linear Search benchmark script & saved output
│   ├── benchmark.js
│   └── results.json
├── data/
│   └── products.json    # 10,000-product seed dataset
├── db/                  # SQLite connection, schema, seed script, and database file
│   ├── database.js
│   ├── schema.sql
│   └── seed.js
├── src/
│   ├── app.js           # Express app setup, CORS, JSON parser, route mounting, error handlers
│   ├── server.js        # Loads .env, initializes search index from SQLite, starts HTTP server
│   ├── routes/          # Express route definitions (products, search, benchmark, analytics)
│   ├── controllers/     # Request/response orchestration and error forwarding
│   ├── services/        # Business logic and in-memory search index synchronization
│   ├── repositories/    # Parameterized SQLite queries and SQL aggregations
│   ├── middleware/      # Query/body validation and centralized error handling
│   └── utils/           # Custom HttpError class
└── tests/               # Sequential node:test unit & HTTP integration suites
```

### Request Flow & Search Index Lifecycle

1. On startup ([backend/src/server.js](backend/src/server.js)), the server loads `backend/.env`, opens SQLite via [backend/db/database.js](backend/db/database.js), applies [backend/db/schema.sql](backend/db/schema.sql), and calls `initializeSearchIndex()` to load all products into the in-memory Trie and Linear Search array once.
2. `GET` search requests read directly from the in-memory index without querying SQLite on every request.
3. Product writes (`POST /api/products`, `PATCH /api/products/:id`, `PATCH /api/products/:id/stock`) persist to SQLite first and then call `syncSearchIndex()` so the in-memory search index stays synchronized.
4. All expected `4xx` validation/not-found errors (`HttpError`), malformed JSON body errors (`SyntaxError`), and unexpected `500` errors flow through [backend/src/middleware/errorHandler.js](backend/src/middleware/errorHandler.js).

---

## 2. Technology Stack

- **Runtime:** Node.js (tested on `v24.12.0`, using built-in `node:sqlite`, `node:test`, `node:assert/strict`, and `perf_hooks`)
- **Web Framework:** Express (`^5.3.0`)
- **Database:** SQLite via Node.js `DatabaseSync` (`node:sqlite`)
- **Middleware & Config:** `cors` (`^2.8.6`), `dotenv` (`^18.0.10`)
- **Language:** JavaScript (CommonJS)

---

## 3. Setup Instructions (Windows PowerShell)

All backend commands should be run from the `backend` folder:

```powershell
Set-Location backend
```

### 1. Install dependencies

```powershell
npm.cmd install
```

### 2. Configure environment variables (optional)

Defaults are already defined in [backend/.env.example](backend/.env.example) (`PORT=5000`, `DB_PATH=./db/smartsearch.db`). To customize them, copy `.env.example` to `.env`:

```powershell
Copy-Item .env.example .env
```

### 3. Seed the SQLite database

Loads the 10,000 products from [backend/data/products.json](backend/data/products.json) into `backend/db/smartsearch.db`. Uses `INSERT OR IGNORE` inside a SQLite transaction, so it is safe to run multiple times without creating duplicate IDs:

```powershell
npm.cmd run seed
```

### 4. Start the backend server

```powershell
npm.cmd start
```

For development with automatic restarts on file changes (`node --watch src/server.js`):

```powershell
npm.cmd run dev
```

The server listens on `http://localhost:5000` (or the `PORT` configured in `backend/.env`).

### 5. Run the benchmark script (optional)

Generates/updates [backend/benchmarks/results.json](backend/benchmarks/results.json) consumed by `GET /api/benchmark`:

```powershell
node benchmarks/benchmark.js
```

### 6. Run the backend test suite

Tests must run sequentially (`--test-concurrency=1`) so integration suites sharing the SQLite database do not conflict:

```powershell
npm.cmd test -- --test-concurrency=1
```

---

## 4. Implemented API Endpoints

All endpoints return JSON. Unless noted otherwise, successful responses use `{ "success": true, ... }` and error responses use `{ "success": false, "message": "..." }`.

### Health Check

#### `GET /api/health`
- **Purpose:** Verifies that the Express backend is running.
- **Parameters:** None.
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "SearchSmart X backend is running"
  }
  ```

---

### Products

#### `GET /api/products`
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

#### `POST /api/products`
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

#### `PATCH /api/products/:id`
- **Purpose:** Updates one or more product detail fields in SQLite and synchronizes the in-memory search index. Does **not** allow changing `stockQuantity`.
- **Path Parameters:**
  - `id` *(required, positive integer)*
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

#### `PATCH /api/products/:id/stock`
- **Purpose:** Updates only `stockQuantity` for a product in SQLite and synchronizes the in-memory search index.
- **Path Parameters:**
  - `id` *(required, positive integer)*
- **Request Body (JSON object):**
  - `stockQuantity` *(required, integer `>= 0`)*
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

---

### Search

All search endpoints share query validation via [backend/src/middleware/validateSearchQuery.js](backend/src/middleware/validateSearchQuery.js):
- `prefix` *(required, non-blank string)* — Case-insensitive prefix match. Leading whitespace is trimmed while trailing spaces (e.g., `"apple "`) are preserved.
- `limit` *(optional, positive integer)* — Maximum number of returned results.

#### `GET /api/search?prefix=...&limit=...`
- **Purpose:** Primary ranked product search using the Trie index followed by inventory-aware ranking.
- **Behavior:** Collects all matching products from the Trie, sorts the full match set using the ranking rules below, and then slices to `limit` (if provided) so top-ranked products are never truncated prematurely.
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

#### `GET /api/search/trie?prefix=...&limit=...`
- **Purpose:** Raw (unranked) Trie prefix search, useful for comparing raw retrieval behavior against Linear Search.
- **Behavior:** Returns matching products in Trie DFS traversal order without ranking, stopping early once `limit` matches are collected.
- **Response (`200 OK`):** Same `{ "success": true, "count": ..., "data": [...] }` structure.

#### `GET /api/search/linear?prefix=...&limit=...`
- **Purpose:** Raw (unranked) sequential Linear Search over the initialized product array.
- **Behavior:** Scans initialized products in array order without ranking, stopping early once `limit` matches are collected.
- **Response (`200 OK`):** Same `{ "success": true, "count": ..., "data": [...] }` structure.

---

### Benchmark

#### `GET /api/benchmark`
- **Purpose:** Returns the saved Trie vs. Linear Search benchmark results from [backend/benchmarks/results.json](backend/benchmarks/results.json). Does **not** re-run the benchmark script when requested.
- **Parameters:** None.
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "generatedAt": "2026-12-11T17:47:18.354Z",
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
        { "datasetSize": 100, "indexedCount": 100, "trieBuildTimeMs": 2.2231 }
      ],
      "results": [
        {
          "datasetSize": 100,
          "indexedCount": 100,
          "prefixType": "Short (1 char)",
          "prefix": "m",
          "matchCount": 16,
          "idsMatched": true,
          "trieAvgMs": 0.043494,
          "linearAvgMs": 0.014877,
          "speedupRatio": 0.34,
          "trieBuildTimeMs": 2.2231
        }
      ],
      "summary": {
        "totalCases": 20,
        "trieFasterCases": 11,
        "linearFasterCases": 9,
        "equalLatencyCases": 0,
        "allIdsVerified": true,
        "minSpeedupRatio": 0.25,
        "maxSpeedupRatio": 6924.16
      }
    }
  }
  ```
- **Error Responses:** `404 Not Found` if `results.json` is missing; `500 Internal Server Error` if `results.json` contains invalid JSON or an invalid payload structure.

---

### Analytics

#### `GET /api/analytics`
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

---

## 5. Inventory-Aware Ranking Rules

Implemented in [backend/algorithms/ranking.js](backend/algorithms/ranking.js) and applied by `GET /api/search`:

1. **Stock availability first:** In-stock products (`stockQuantity > 0`) are always ranked ahead of out-of-stock products (`stockQuantity === 0`).
2. **Popularity (`popularityScore` descending):** Higher popularity ranks higher within the same stock tier.
3. **Search frequency (`searchFrequency` descending):** Higher search frequency breaks ties in stock status and popularity.
4. **Product ID (`id` ascending):** Deterministic tie-breaker when all previous fields are equal.

- **Complexity:** `O(R log R)` time and `O(R)` space (where `R` is the number of matched candidate products), without mutating the source dataset.

---

## 6. Search Algorithms & Benchmark Methodology

### Algorithm Complexity

| Operation | Time Complexity | Space Complexity | Notes |
| :--- | :--- | :--- | :--- |
| Trie Build (`initializeSearchEngine`) | `O(N * L)` | `O(T + N)` | `N` = products, `L` = avg name length, `T` = total distinct-prefix characters |
| Trie Raw Search (`searchTrieRaw`) | `O(P + M)` | `O(H + K)` | `P` = prefix length, `M` = nodes/products visited in matching subtree, `H` = subtree height, `K` = returned matches |
| Linear Raw Search (`searchLinearRaw`) | `O(N * (L + P))` | `O(K + L + P)` | Scans array sequentially, normalizing each product name on each query |
| Ranked Search (`searchTrieRanked`) | `O(P + M + R log R)` | `O(H + R)` | Retrieves all `R` matches before sorting and slicing to `limit` |

### Benchmark Methodology ([backend/benchmarks/benchmark.js](backend/benchmarks/benchmark.js))

- **Dataset subsets:** Tests slices of `100`, `500`, `1,000`, `5,000`, and `10,000` products from [backend/data/products.json](backend/data/products.json).
- **Derived prefixes:** Selects real prefixes from product names in the smallest subset (`"m"` for 1 char, `"iph"` for 3 chars, `"iphone"` for 6 chars) plus `"zzz"` verified to have 0 matches across all 10,000 products.
- **Fair timing controls:**
  - Measures `initializeSearchEngine(subset)` separately using `performance.now()` (`perf_hooks`).
  - Verifies identical returned product IDs (order-independent) before timing.
  - Runs `100` warm-up iterations per algorithm per query before measurement.
  - Measures `500` iterations per algorithm per query (`10` rounds × `50` calls), alternating which algorithm runs first each round.
  - Omits `limit` so both algorithms collect every matching product.

---

## 7. Actual Benchmark Findings (`backend/benchmarks/results.json`)

Measured on `2026-12-11T17:47:18.354Z` (Node `v24.12.0`, `win32 x64`). All `20 / 20` cases passed product ID parity verification. Overall, Trie was faster in **11 / 20** cases and Linear Search was faster in **9 / 20** cases (`Linear Avg / Trie Avg` speedup ranged from `0.25x` to `6924.16x`).

### Build Time by Dataset Size

| Dataset Size | Trie Build Time (ms) |
| ---: | ---: |
| 100 | 2.2231 |
| 500 | 9.0421 |
| 1,000 | 15.0725 |
| 5,000 | 72.9711 |
| 10,000 | 146.2555 |

### Selected Search Latency Measurements

| Dataset Size | Prefix | Matches | Trie Avg (ms) | Linear Avg (ms) | Speedup (`Linear / Trie`) |
| ---: | :--- | ---: | ---: | ---: | ---: |
| 100 | `"m"` (1 char) | 16 | 0.043494 | 0.014877 | 0.34x |
| 100 | `"iph"` (3 chars) | 8 | 0.011068 | 0.006681 | 0.60x |
| 100 | `"iphone"` (6 chars) | 8 | 0.012884 | 0.007116 | 0.55x |
| 100 | `"zzz"` (no-match) | 0 | 0.000491 | 0.005820 | 11.86x |
| 1,000 | `"m"` (1 char) | 91 | 0.217333 | 0.089602 | 0.41x |
| 1,000 | `"iph"` (3 chars) | 50 | 0.062965 | 0.089673 | 1.42x |
| 1,000 | `"iphone"` (6 chars) | 50 | 0.070623 | 0.099845 | 1.41x |
| 1,000 | `"zzz"` (no-match) | 0 | 0.000134 | 0.091919 | 685.96x |
| 5,000 | `"m"` (1 char) | 447 | 1.823419 | 0.574074 | 0.31x |
| 5,000 | `"iph"` (3 chars) | 237 | 0.476004 | 0.532227 | 1.12x |
| 5,000 | `"iphone"` (6 chars) | 237 | 0.568695 | 0.569809 | 1.00x |
| 5,000 | `"zzz"` (no-match) | 0 | 0.000131 | 0.532761 | 4073.10x |
| 10,000 | `"m"` (1 char) | 880 | 3.007963 | 1.369268 | 0.46x |
| 10,000 | `"iph"` (3 chars) | 471 | 0.706677 | 1.066962 | 1.51x |
| 10,000 | `"iphone"` (6 chars) | 471 | 0.606828 | 1.146496 | 1.89x |
| 10,000 | `"zzz"` (no-match) | 0 | 0.000155 | 1.071860 | 6924.16x |

**Key takeaway from the measured data:**
- On **unmatched prefixes (`"zzz"`)**, the Trie finishes in `0.0001–0.0005 ms` because it stops at the first missing character, outperforming Linear Search by `11.86x` (100 items) up to `6924.16x` (10,000 items).
- On **specific prefixes (`"iph"`, `"iphone"`) at 1,000 and 10,000 products**, the Trie is faster (`1.41x–1.89x`).
- On **small datasets (`100`, `500`)** and on the **broad 1-character prefix (`"m"`, matching 880 / 10,000 items)** without a result limit, Linear Search was faster (`0.25x–0.46x` on `"m"`) because traversing a large Trie subtree with an iterative stack and `Array.from(node.children.values())` per node has higher constant-factor overhead than scanning a flat array.

---

## 8. Validation Errors & Common Setup Issues

### Validation & Error Responses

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

### Common Setup Issues (Windows PowerShell)

1. **`npm` blocked by PowerShell execution policy (`npm.ps1 cannot be loaded`):**
   Use `npm.cmd` instead of `npm` (e.g., `npm.cmd install`, `npm.cmd run seed`, `npm.cmd test -- --test-concurrency=1`).
2. **`GET /api/benchmark` returns `404`:**
   `backend/benchmarks/results.json` has not been generated yet. Run `node benchmarks/benchmark.js` from `backend/`.
3. **Database has `0` products on startup or `GET /api/analytics`:**
   Run `npm.cmd run seed` from `backend/` to populate `backend/db/smartsearch.db`.
4. **Tests fail when run in parallel:**
   Always pass `--test-concurrency=1` (`npm.cmd test -- --test-concurrency=1`) so integration test files execute sequentially against SQLite.
5. **`ExperimentalWarning: SQLite is an experimental feature` in console output:**
   Expected informational warning from Node.js `node:sqlite`; ensure you are using a Node.js version that includes `node:sqlite` (tested on `v24.12.0`).

---

## 9. Team Member 3 – Frontend Developer

**Name:** MD Gaffar  
**Role:** Member 3 – Frontend Developer  
**College:** Sreenidhi Institute of Science and Technology (SNIST)  
**Department:** Artificial Intelligence and Machine Learning (AIML)  
**GitHub:** https://github.com/mdgaffar7869

### Frontend Contributions & Implemented Features

1. **Product Search Dashboard** (`frontend/src/components/SearchDashboard.jsx`, `SearchBar.jsx`, `ProductCard.jsx`, `ProductGrid.jsx`)
   - Developed the interactive product search interface using React.js.
   - Implemented 250ms debounced live autocomplete suggestions with prefix highlighting and keyboard navigation.
   - Added **Ranked Search** (`GET /api/search`), **Trie Search** (`GET /api/search/trie`), and **Linear Search** (`GET /api/search/linear`) modes with configurable result limits.
   - Displayed product cards with product name, brand, category, price, stock quantity, popularity/search metrics, and clear in-stock, low-stock, and out-of-stock highlighting.

2. **Inventory Management** (`frontend/src/components/InventoryDashboard.jsx`, `ProductFormModal.jsx`, `StockUpdateModal.jsx`)
   - Developed the inventory management dashboard connected to `GET /api/products`.
   - Implemented product listing in a responsive table, quick catalog search, category and brand filters, and client-side pagination across the 10,000-product dataset.
   - Added validated forms to create new products (`POST /api/products`), edit product details (`PATCH /api/products/:id`), and update stock quantities separately (`PATCH /api/products/:id/stock`) with automatic catalog refresh and feedback alerts.

3. **Analytics Dashboard** (`frontend/src/components/AnalyticsDashboard.jsx`)
   - Built real-time inventory analytics visualizations using **Recharts** powered by `GET /api/analytics`.
   - Displayed summary KPI cards for total products, in-stock products, out-of-stock products, and category/brand diversity.
   - Added a stock availability donut/pie chart, a category-wise product bar chart, a brand distribution chart with Top 10 / Top 20 / All filtering, and exact breakdown tables.

4. **Benchmark Dashboard** (`frontend/src/components/BenchmarkDashboard.jsx`)
   - Built a performance comparison dashboard using **Recharts** powered by `GET /api/benchmark`.
   - Visualized Trie Search vs. Linear Search average execution times, scaling latency from 100 to 10,000 products, speedup ratios, result ID parity, and Trie build times.
   - Added interactive dataset-size and prefix filters alongside a detailed comparison table.

5. **Frontend Integration & Architecture** (`frontend/src/services/api.js`, `Header.jsx`, `App.jsx`, `vite.config.js`)
   - Connected the React frontend with the existing Node.js and Express.js REST APIs through a centralized `fetch` service with error handling and `AbortController` request cancellation.
   - Configured **Vite** (`localhost:5173`) with a `/api` development proxy to `http://localhost:5000` to integrate cleanly with the existing SQLite-backed backend without modifying backend files.
   - Built a responsive multi-tab UI and header with live backend health status (`GET /api/health`).

### Technologies & How They Were Used

- **React.js** – Building modular frontend components, state management, and the four interactive dashboards.
- **JavaScript** – Implementing debounced autocomplete, API integration, form validation, pagination, filtering, and UI interactions.
- **Vite** – Running the local development server (`port 5173`), proxying `/api` requests, and building production bundles.
- **Recharts** – Creating responsive bar, line, and pie charts with tooltips for the Analytics and Benchmark dashboards.
- **Node.js and Express.js** – Consuming and integrating with the existing backend REST APIs (`GET /api/health`, `/api/search*`, `/api/products*`, `/api/analytics`, `/api/benchmark`).
- **SQLite** – Working with the existing project database through the backend APIs for live inventory updates and analytics.
- **Git and GitHub** – Version control, branch workflow (`member3-frontend`), and team collaboration.


