const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const { linearSearch } = require("../algorithms/linearSearch");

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
    stockQuantity: 15,
    popularityScore: 95,
    searchFrequency: 120,
    ...overrides,
  };
}

const sampleProducts = [
  createProduct({ id: 1, name: "Apple iPhone 16", popularityScore: 95 }),
  createProduct({
    id: 2,
    name: "Apple MacBook Air",
    category: "Laptops",
    price: 99999,
    popularityScore: 88,
  }),
  createProduct({
    id: 3,
    name: "Samsung Galaxy S24",
    brand: "Samsung",
    price: 74999,
    popularityScore: 98,
  }),
  createProduct({
    id: 4,
    name: "Apple AirPods Pro",
    category: "Audio",
    price: 24900,
    popularityScore: 99,
  }),
  createProduct({
    id: 5,
    name: "Sony WH-1000XM5",
    brand: "Sony",
    category: "Audio",
    price: 29990,
    popularityScore: 90,
  }),
];

describe("Linear Search Algorithm Tests", () => {
  it("matches product names by valid prefix and returns complete product objects", () => {
    const results = linearSearch(sampleProducts, "Apple");

    assert.strictEqual(results.length, 3);
    assert.deepStrictEqual(results, [
      sampleProducts[0],
      sampleProducts[1],
      sampleProducts[3],
    ]);
  });

  it("matches prefixes case-insensitively (lowercase, uppercase, mixed case)", () => {
    const lower = linearSearch(sampleProducts, "apple iph");
    const upper = linearSearch(sampleProducts, "APPLE IPH");
    const mixed = linearSearch(sampleProducts, "ApPlE iPh");

    assert.strictEqual(lower.length, 1);
    assert.deepStrictEqual(lower[0], sampleProducts[0]);
    assert.deepStrictEqual(upper[0], sampleProducts[0]);
    assert.deepStrictEqual(mixed[0], sampleProducts[0]);
  });

  it("returns [] when prefix is empty or whitespace-only", () => {
    assert.deepStrictEqual(linearSearch(sampleProducts, ""), []);
    assert.deepStrictEqual(linearSearch(sampleProducts, "   "), []);
  });

  it("returns [] when no products match the prefix", () => {
    assert.deepStrictEqual(linearSearch(sampleProducts, "OnePlus"), []);
  });

  it("supports an optional result limit", () => {
    const limitedTwo = linearSearch(sampleProducts, "Apple", 2);
    assert.strictEqual(limitedTwo.length, 2);
    assert.deepStrictEqual(limitedTwo, [sampleProducts[0], sampleProducts[1]]);

    const limitedZero = linearSearch(sampleProducts, "Apple", 0);
    assert.deepStrictEqual(limitedZero, []);

    const unlimited = linearSearch(sampleProducts, "Apple");
    assert.strictEqual(unlimited.length, 3);
  });

  it("does not rank or reorder matching results (keeps raw array order)", () => {
    // Even though id 4 has higher popularityScore (99) than id 1 (95) and id 2 (88),
    // raw linear search preserves original array order.
    const results = linearSearch(sampleProducts, "Apple");
    assert.deepStrictEqual(
      results.map((p) => p.id),
      [1, 2, 4]
    );
  });

  it("preserves duplicate product names with different IDs", () => {
    const duplicates = [
      createProduct({ id: 101, name: "Sony WH-1000XM5", price: 29990 }),
      createProduct({ id: 102, name: "Sony WH-1000XM5", price: 28490 }),
    ];

    const results = linearSearch(duplicates, "Sony");
    assert.strictEqual(results.length, 2);
    assert.deepStrictEqual(results, duplicates);
  });

  it("handles invalid or missing inputs safely", () => {
    // Invalid products arrays
    assert.deepStrictEqual(linearSearch(null, "Apple"), []);
    assert.deepStrictEqual(linearSearch(undefined, "Apple"), []);
    assert.deepStrictEqual(linearSearch("not-an-array", "Apple"), []);
    assert.deepStrictEqual(linearSearch([], "Apple"), []);

    // Mixed valid and invalid product entries inside the array
    const validProduct = createProduct({ id: 10, name: "Apple Watch Series 10" });
    const noisyProducts = [
      null,
      undefined,
      "invalid",
      [],
      {},
      { id: 1, name: "" },
      { id: 2, name: "   " },
      { id: 3, name: 12345 },
      validProduct,
    ];
    assert.deepStrictEqual(linearSearch(noisyProducts, "Apple"), [validProduct]);

    // Invalid prefixes
    assert.deepStrictEqual(linearSearch(sampleProducts, null), []);
    assert.deepStrictEqual(linearSearch(sampleProducts, undefined), []);
    assert.deepStrictEqual(linearSearch(sampleProducts, 123), []);

    // Invalid limits
    assert.deepStrictEqual(linearSearch(sampleProducts, "Apple", -5), []);
    assert.deepStrictEqual(linearSearch(sampleProducts, "Apple", Number.NaN), []);
    assert.deepStrictEqual(linearSearch(sampleProducts, "Apple", "2"), []);

    // Missing/invalid product IDs are skipped safely, while id 0 is accepted
    const zeroId = createProduct({ id: 0, name: "Zero Phone", brand: "Zed" });
    assert.deepStrictEqual(
      linearSearch([{ name: "Missing ID", brand: "Apple" }, { id: null, name: "Null ID" }, zeroId], "Z"),
      [zeroId]
    );
  });

  it("matches product brand prefixes case-insensitively and preserves raw order", () => {
    const products = [
      createProduct({ id: 10, name: "iPhone 16", brand: "Apple" }),
      createProduct({ id: 11, name: "Galaxy S24", brand: "Samsung" }),
      createProduct({ id: 12, name: "MacBook Pro", brand: "Apple" }),
    ];

    assert.deepStrictEqual(linearSearch(products, "app"), [products[0], products[2]]);
    assert.deepStrictEqual(linearSearch(products, "SAM"), [products[1]]);
    assert.deepStrictEqual(linearSearch(products, "App", 1), [products[0]]);
  });

  it("deduplicates products matching both name and brand or repeated IDs", () => {
    const bothMatch = createProduct({
      id: 20,
      name: "Apple Watch Ultra",
      brand: "Apple",
    });
    const duplicateSameId = createProduct({
      id: 20,
      name: "Apple Watch Ultra Copy",
      brand: "Apple",
    });
    const brandOnly = createProduct({
      id: 21,
      name: "iPad Mini",
      brand: "Apple",
    });

    const results = linearSearch([bothMatch, duplicateSameId, brandOnly], "apple");
    assert.strictEqual(results.length, 2);
    assert.deepStrictEqual(results, [bothMatch, brandOnly]);

    // Limit counts deduplicated unique products.
    assert.deepStrictEqual(
      linearSearch([bothMatch, duplicateSameId, brandOnly], "apple", 2),
      [bothMatch, brandOnly]
    );
  });
});
