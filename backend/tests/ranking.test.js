const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const { rankProducts } = require("../algorithms/ranking");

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

describe("Product Ranking Algorithm Tests", () => {
  it("places in-stock products before out-of-stock products regardless of popularity", () => {
    const outOfStockPopular = createProduct({
      id: 1,
      name: "Apple iPhone 16 Pro",
      stockQuantity: 0,
      popularityScore: 100,
      searchFrequency: 500,
    });
    const inStockLessPopular = createProduct({
      id: 2,
      name: "Apple iPhone 16",
      stockQuantity: 1,
      popularityScore: 20,
      searchFrequency: 5,
    });
    const negativeStock = createProduct({
      id: 3,
      name: "Apple iPhone 15",
      stockQuantity: -2,
      popularityScore: 99,
      searchFrequency: 400,
    });

    const ranked = rankProducts([
      outOfStockPopular,
      inStockLessPopular,
      negativeStock,
    ]);

    assert.deepStrictEqual(
      ranked.map((p) => p.id),
      [2, 1, 3]
    );
  });

  it("ranks in-stock products by popularityScore descending, not by stockQuantity amount", () => {
    const highStockLowPop = createProduct({
      id: 1,
      stockQuantity: 100,
      popularityScore: 50,
      searchFrequency: 200,
    });
    const lowStockHighPop = createProduct({
      id: 2,
      stockQuantity: 2,
      popularityScore: 95,
      searchFrequency: 10,
    });

    const ranked = rankProducts([highStockLowPop, lowStockHighPop]);
    assert.deepStrictEqual(
      ranked.map((p) => p.id),
      [2, 1]
    );
  });

  it("uses searchFrequency descending when stock status and popularityScore are equal", () => {
    const lowFreq = createProduct({
      id: 1,
      stockQuantity: 5,
      popularityScore: 90,
      searchFrequency: 40,
    });
    const highFreq = createProduct({
      id: 2,
      stockQuantity: 5,
      popularityScore: 90,
      searchFrequency: 150,
    });
    const midFreq = createProduct({
      id: 3,
      stockQuantity: 5,
      popularityScore: 90,
      searchFrequency: 85,
    });

    const ranked = rankProducts([lowFreq, highFreq, midFreq]);
    assert.deepStrictEqual(
      ranked.map((p) => p.id),
      [2, 3, 1]
    );
  });

  it("breaks equal stock, popularityScore, and searchFrequency ties by id ascending", () => {
    const p30 = createProduct({
      id: 30,
      stockQuantity: 5,
      popularityScore: 90,
      searchFrequency: 100,
    });
    const p10 = createProduct({
      id: 10,
      stockQuantity: 12,
      popularityScore: 90,
      searchFrequency: 100,
    });
    const p20 = createProduct({
      id: 20,
      stockQuantity: 1,
      popularityScore: 90,
      searchFrequency: 100,
    });

    const ranked = rankProducts([p30, p10, p20]);
    assert.deepStrictEqual(
      ranked.map((p) => p.id),
      [10, 20, 30]
    );

    // Out-of-stock products also follow popularity -> frequency -> id tie-breaking.
    const out1 = createProduct({
      id: 5,
      stockQuantity: 0,
      popularityScore: 70,
      searchFrequency: 30,
    });
    const out2 = createProduct({
      id: 2,
      stockQuantity: 0,
      popularityScore: 70,
      searchFrequency: 30,
    });
    assert.deepStrictEqual(
      rankProducts([out1, out2]).map((p) => p.id),
      [2, 5]
    );
  });

  it("does not mutate the original products array", () => {
    const p1 = createProduct({ id: 1, stockQuantity: 0, popularityScore: 99 });
    const p2 = createProduct({ id: 2, stockQuantity: 10, popularityScore: 50 });
    const p3 = createProduct({ id: 3, stockQuantity: 5, popularityScore: 95 });

    const original = [p1, p2, p3];
    const snapshot = [...original];

    const ranked = rankProducts(original);

    assert.notStrictEqual(ranked, original);
    assert.deepStrictEqual(original, snapshot);
    assert.deepStrictEqual(
      original.map((p) => p.id),
      [1, 2, 3]
    );
    assert.deepStrictEqual(
      ranked.map((p) => p.id),
      [3, 2, 1]
    );
  });

  it("returns [] for empty array inputs", () => {
    assert.deepStrictEqual(rankProducts([]), []);
  });

  it("handles invalid or missing inputs safely", () => {
    assert.deepStrictEqual(rankProducts(), []);
    assert.deepStrictEqual(rankProducts(null), []);
    assert.deepStrictEqual(rankProducts(undefined), []);
    assert.deepStrictEqual(rankProducts("not-an-array"), []);
    assert.deepStrictEqual(rankProducts(123), []);
    assert.deepStrictEqual(rankProducts({ id: 1 }), []);

    // Array containing invalid entries mixed with valid products
    const validA = createProduct({ id: 10, stockQuantity: 0, popularityScore: 80 });
    const validB = createProduct({ id: 2, stockQuantity: 3, popularityScore: 60 });
    const missingMetrics = { id: 5, name: "Fallback Product" };

    const ranked = rankProducts([
      null,
      undefined,
      "bad",
      [],
      42,
      validA,
      validB,
      missingMetrics,
    ]);

    assert.deepStrictEqual(
      ranked.map((p) => p.id),
      [2, 10, 5]
    );
  });
});
