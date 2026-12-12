const { describe, it, beforeEach } = require("node:test");
const assert = require("node:assert/strict");

const {
  initializeSearchEngine,
  searchTrieRaw,
  searchLinearRaw,
  searchTrieRanked,
  searchLinearRanked,
} = require("../algorithms/searchEngine");

/**
 * Helper to create sample products following the agreed SearchSmart X schema.
 */
function createProduct(overrides = {}) {
  return {
    id: 1,
    name: "Apple iPhone 16",
    category: "Mobiles",
    brand: "Apple",
    price: 79999,
    stockQuantity: 10,
    popularityScore: 80,
    searchFrequency: 50,
    ...overrides,
  };
}

// Intentionally ordered so raw order differs from ranked order:
// - id 1 is out of stock despite highest popularity (100)
// - id 2 is in stock with low popularity (40)
// - id 3 is in stock with high popularity (95) and searchFrequency (300)
// - id 4 is in stock with popularity (95) and searchFrequency (120)
// - id 5 & id 6 have duplicate names with different IDs
const dataset = [
  createProduct({
    id: 1,
    name: "Apple iPhone 16 Pro Max",
    stockQuantity: 0,
    popularityScore: 100,
    searchFrequency: 500,
  }),
  createProduct({
    id: 2,
    name: "Apple AirTag",
    category: "Accessories",
    price: 3490,
    stockQuantity: 25,
    popularityScore: 40,
    searchFrequency: 20,
  }),
  createProduct({
    id: 3,
    name: "Apple iPhone 16",
    stockQuantity: 15,
    popularityScore: 95,
    searchFrequency: 300,
  }),
  createProduct({
    id: 4,
    name: "Apple MacBook Air",
    category: "Laptops",
    price: 99999,
    stockQuantity: 8,
    popularityScore: 95,
    searchFrequency: 120,
  }),
  createProduct({
    id: 5,
    name: "Samsung Galaxy S24",
    brand: "Samsung",
    price: 74999,
    stockQuantity: 12,
    popularityScore: 92,
    searchFrequency: 210,
  }),
  createProduct({
    id: 6,
    name: "Samsung Galaxy S24",
    brand: "Samsung",
    price: 72999,
    stockQuantity: 0,
    popularityScore: 99,
    searchFrequency: 400,
  }),
];

describe("Combined Search Engine Tests", () => {
  beforeEach(() => {
    initializeSearchEngine(dataset);
  });

  it("returns [] for all four operations before initialization or after empty initialization", () => {
    const count = initializeSearchEngine([]);
    assert.strictEqual(count, 0);

    assert.deepStrictEqual(searchTrieRaw("Apple"), []);
    assert.deepStrictEqual(searchLinearRaw("Apple"), []);
    assert.deepStrictEqual(searchTrieRanked("Apple"), []);
    assert.deepStrictEqual(searchLinearRanked("Apple"), []);
  });

  it("initializes from dataset without mutating original array and replaces prior data on re-init", () => {
    const originalSnapshot = dataset.map((item) => ({ ...item }));
    const count = initializeSearchEngine(dataset);

    assert.strictEqual(count, dataset.length);
    assert.deepStrictEqual(dataset, originalSnapshot);

    // Re-initialize with a completely different single-item dataset.
    const newDataset = [
      createProduct({ id: 99, name: "Sony WH-1000XM5", brand: "Sony" }),
    ];
    assert.strictEqual(initializeSearchEngine(newDataset), 1);

    assert.deepStrictEqual(searchTrieRaw("Apple"), []);
    assert.deepStrictEqual(searchLinearRaw("Apple"), []);
    assert.deepStrictEqual(searchTrieRanked("Sony"), newDataset);
    assert.deepStrictEqual(searchLinearRanked("Sony"), newDataset);
  });

  it("searchTrieRaw returns complete matching products without ranking", () => {
    const raw = searchTrieRaw("Apple");

    assert.strictEqual(raw.length, 4);
    assert.deepStrictEqual(
      raw.map((p) => p.id).sort((a, b) => a - b),
      [1, 2, 3, 4]
    );
    // Out-of-stock item (id: 1) is still present in raw results and not forced to the end.
    assert.ok(raw.some((p) => p.id === 1 && p.stockQuantity === 0));
  });

  it("searchLinearRaw returns complete matching products in original dataset order without ranking", () => {
    const raw = searchLinearRaw("Apple");

    assert.deepStrictEqual(
      raw.map((p) => p.id),
      [1, 2, 3, 4]
    );
    assert.deepStrictEqual(raw, [dataset[0], dataset[1], dataset[2], dataset[3]]);
  });

  it("searchTrieRanked and searchLinearRanked apply identical ranking rules (raw vs ranked)", () => {
    const linearRaw = searchLinearRaw("Apple");
    const trieRanked = searchTrieRanked("Apple");
    const linearRanked = searchLinearRanked("Apple");

    // Raw Linear order puts id 1 (out of stock) and id 2 (low popularity) first.
    assert.deepStrictEqual(
      linearRaw.map((p) => p.id),
      [1, 2, 3, 4]
    );

    // Ranked order puts in-stock highest popularity/frequency first:
    // id 3 (in-stock, pop 95, freq 300) -> id 4 (in-stock, pop 95, freq 120)
    // -> id 2 (in-stock, pop 40) -> id 1 (out-of-stock, pop 100)
    assert.deepStrictEqual(
      trieRanked.map((p) => p.id),
      [3, 4, 2, 1]
    );
    assert.deepStrictEqual(linearRanked, trieRanked);
  });

  it("applies optional limit AFTER ranking so top-ranked products are returned", () => {
    const rawLinearLimited = searchLinearRaw("Apple", 2);
    const rankedTrieLimited = searchTrieRanked("Apple", 2);
    const rankedLinearLimited = searchLinearRanked("Apple", 2);

    // Raw limit takes the first 2 encountered in the dataset ([1, 2]).
    assert.deepStrictEqual(
      rawLinearLimited.map((p) => p.id),
      [1, 2]
    );

    // Ranked limit ranks all 4 matches first, then returns the top 2 ([3, 4]).
    assert.deepStrictEqual(
      rankedTrieLimited.map((p) => p.id),
      [3, 4]
    );
    assert.deepStrictEqual(rankedLinearLimited, rankedTrieLimited);

    // Raw Trie limit also respects count limit.
    assert.strictEqual(searchTrieRaw("Apple", 2).length, 2);
  });

  it("supports case-insensitive matching across all four operations", () => {
    const tRaw = searchTrieRaw("aPpLe");
    const lRaw = searchLinearRaw("APPLE");
    const tRanked = searchTrieRanked("apple");
    const lRanked = searchLinearRanked("ApPlE");

    assert.strictEqual(tRaw.length, 4);
    assert.strictEqual(lRaw.length, 4);
    assert.deepStrictEqual(
      tRanked.map((p) => p.id),
      [3, 4, 2, 1]
    );
    assert.deepStrictEqual(lRanked, tRanked);
  });

  it("preserves duplicate product names with different IDs across raw and ranked search", () => {
    const tRaw = searchTrieRaw("Samsung");
    const lRaw = searchLinearRaw("Samsung");
    const tRanked = searchTrieRanked("Samsung");
    const lRanked = searchLinearRanked("Samsung");

    assert.strictEqual(tRaw.length, 2);
    assert.strictEqual(lRaw.length, 2);

    // In ranked results, id 5 (in-stock) must appear before id 6 (out-of-stock).
    assert.deepStrictEqual(
      tRanked.map((p) => p.id),
      [5, 6]
    );
    assert.deepStrictEqual(lRanked, tRanked);
  });

  it("handles empty prefixes, unmatched prefixes, and invalid inputs safely across all operations", () => {
    for (const badPrefix of ["", "   ", null, undefined, 123, {}]) {
      assert.deepStrictEqual(searchTrieRaw(badPrefix), []);
      assert.deepStrictEqual(searchLinearRaw(badPrefix), []);
      assert.deepStrictEqual(searchTrieRanked(badPrefix), []);
      assert.deepStrictEqual(searchLinearRanked(badPrefix), []);
    }

    // Unmatched prefix
    assert.deepStrictEqual(searchTrieRaw("OnePlus"), []);
    assert.deepStrictEqual(searchLinearRaw("OnePlus"), []);
    assert.deepStrictEqual(searchTrieRanked("OnePlus"), []);
    assert.deepStrictEqual(searchLinearRanked("OnePlus"), []);

    // Non-positive or invalid limits
    for (const badLimit of [0, -3, Number.NaN, "2"]) {
      assert.deepStrictEqual(searchTrieRaw("Apple", badLimit), []);
      assert.deepStrictEqual(searchLinearRaw("Apple", badLimit), []);
      assert.deepStrictEqual(searchTrieRanked("Apple", badLimit), []);
      assert.deepStrictEqual(searchLinearRanked("Apple", badLimit), []);
    }

    // Invalid dataset passed to initializeSearchEngine clears safely without throwing
    assert.strictEqual(initializeSearchEngine(null), 0);
    assert.deepStrictEqual(searchTrieRanked("Apple"), []);
    assert.deepStrictEqual(searchLinearRanked("Apple"), []);

    // Dataset with mixed invalid and valid products only indexes valid schema objects
    const validOnly = createProduct({ id: 77, name: "Nothing Phone 2" });
    const indexedCount = initializeSearchEngine([
      null,
      undefined,
      { name: "Missing ID" },
      { id: 88, name: "" },
      validOnly,
    ]);
    assert.strictEqual(indexedCount, 1);
    assert.deepStrictEqual(searchTrieRaw("Nothing"), [validOnly]);
    assert.deepStrictEqual(searchLinearRaw("Nothing"), [validOnly]);
    assert.deepStrictEqual(searchTrieRanked("Nothing"), [validOnly]);
    assert.deepStrictEqual(searchLinearRanked("Nothing"), [validOnly]);
  });

  it("matches both product names and brands, deduplicates, preserves ranking, and aligns Trie and Linear IDs", () => {
    const mixedDataset = [
      // Matches by brand only ("Apple"), out of stock, high popularity
      createProduct({
        id: 1,
        name: "iPhone 16 Pro",
        brand: "Apple",
        stockQuantity: 0,
        popularityScore: 100,
        searchFrequency: 500,
      }),
      // Matches by BOTH name and brand ("Apple"), in stock, high popularity & frequency
      createProduct({
        id: 2,
        name: "Apple MacBook Air",
        brand: "Apple",
        stockQuantity: 10,
        popularityScore: 95,
        searchFrequency: 300,
      }),
      // Matches by brand only ("Apple"), in stock, same popularity (95), lower frequency
      createProduct({
        id: 3,
        name: "iPad Pro",
        brand: "Apple",
        stockQuantity: 5,
        popularityScore: 95,
        searchFrequency: 120,
      }),
      // Duplicate product name with different ID matching by name ("Apple") and brand ("Apple")
      createProduct({
        id: 4,
        name: "Apple Watch",
        brand: "Apple",
        stockQuantity: 8,
        popularityScore: 80,
        searchFrequency: 90,
      }),
      createProduct({
        id: 5,
        name: "Apple Watch",
        brand: "Apple",
        stockQuantity: 8,
        popularityScore: 80,
        searchFrequency: 90,
      }),
      // Matches by name only ("App..."), different brand
      createProduct({
        id: 6,
        name: "Apparel Bag",
        brand: "Nike",
        stockQuantity: 4,
        popularityScore: 70,
        searchFrequency: 50,
      }),
      // Unrelated product
      createProduct({
        id: 7,
        name: "Galaxy S24",
        brand: "Samsung",
        stockQuantity: 12,
        popularityScore: 99,
        searchFrequency: 400,
      }),
    ];

    assert.strictEqual(initializeSearchEngine(mixedDataset), 7);

    // Case-insensitive search matching name-only, brand-only, and both name+brand
    const trieRaw = searchTrieRaw("aPp");
    const linearRaw = searchLinearRaw("ApP");

    const sortIds = (items) => items.map((p) => p.id).sort((a, b) => a - b);
    assert.deepStrictEqual(sortIds(trieRaw), [1, 2, 3, 4, 5, 6]);
    assert.deepStrictEqual(sortIds(linearRaw), [1, 2, 3, 4, 5, 6]);
    assert.strictEqual(new Set(trieRaw.map((p) => p.id)).size, 6);
    assert.strictEqual(new Set(linearRaw.map((p) => p.id)).size, 6);

    // Brand-only prefix ("Sam") and name-only prefix ("iPh") match consistently
    assert.deepStrictEqual(
      searchTrieRaw("sam").map((p) => p.id),
      [7]
    );
    assert.deepStrictEqual(
      searchLinearRaw("sam").map((p) => p.id),
      [7]
    );
    assert.deepStrictEqual(
      searchTrieRaw("iph").map((p) => p.id),
      [1]
    );
    assert.deepStrictEqual(
      searchLinearRaw("iph").map((p) => p.id),
      [1]
    );

    // Ranked results preserve: in-stock first -> popularityScore desc -> searchFrequency desc -> id asc
    // Expected order for "app": [2, 3, 4, 5, 6, 1]
    const trieRanked = searchTrieRanked("app");
    const linearRanked = searchLinearRanked("app");
    assert.deepStrictEqual(
      trieRanked.map((p) => p.id),
      [2, 3, 4, 5, 6, 1]
    );
    assert.deepStrictEqual(linearRanked, trieRanked);

    // Limit behaviour after ranking and in raw mode
    assert.deepStrictEqual(
      searchTrieRanked("app", 3).map((p) => p.id),
      [2, 3, 4]
    );
    assert.deepStrictEqual(
      searchLinearRanked("app", 3).map((p) => p.id),
      [2, 3, 4]
    );
    assert.strictEqual(searchTrieRaw("app", 3).length, 3);
    assert.strictEqual(searchLinearRaw("app", 3).length, 3);
  });
});
