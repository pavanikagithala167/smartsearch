const { describe, it, beforeEach } = require("node:test");
const assert = require("node:assert/strict");

const {
  insertProduct,
  removeProduct,
  updateProduct,
  searchPrefix,
  clearTrie,
} = require("../algorithms/trie");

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

describe("Trie (Prefix Tree) Algorithm Tests", () => {
  beforeEach(() => {
    clearTrie();
  });

  it("1. Insert one product", () => {
    const iphone = createProduct();
    const inserted = insertProduct(iphone);

    assert.strictEqual(inserted, true);
    const results = searchPrefix("Apple iPhone 16");
    assert.strictEqual(results.length, 1);
    assert.deepStrictEqual(results[0], iphone);
  });

  it("2. Search a valid prefix", () => {
    const iphone = createProduct();
    insertProduct(iphone);

    const results = searchPrefix("Apple");
    assert.strictEqual(results.length, 1);
    assert.deepStrictEqual(results[0], iphone);
  });

  it("3. Search with uppercase and lowercase prefixes", () => {
    const iphone = createProduct();
    insertProduct(iphone);

    const lowerResults = searchPrefix("apple iph");
    const upperResults = searchPrefix("APPLE IPH");
    const mixedResults = searchPrefix("ApPlE iPh");

    assert.strictEqual(lowerResults.length, 1);
    assert.strictEqual(upperResults.length, 1);
    assert.strictEqual(mixedResults.length, 1);
    assert.deepStrictEqual(lowerResults[0], iphone);
    assert.deepStrictEqual(upperResults[0], iphone);
    assert.deepStrictEqual(mixedResults[0], iphone);
  });

  it("4. Search an unmatched prefix", () => {
    insertProduct(createProduct());

    const results = searchPrefix("Samsung");
    assert.deepStrictEqual(results, []);
  });

  it("5. Search with an empty prefix", () => {
    insertProduct(createProduct());

    assert.deepStrictEqual(searchPrefix(""), []);
    assert.deepStrictEqual(searchPrefix("   "), []);
  });

  it("6. Insert multiple products", () => {
    const p1 = createProduct({ id: 1, name: "Apple iPhone 16" });
    const p2 = createProduct({
      id: 2,
      name: "Apple MacBook Air",
      category: "Laptops",
      price: 99999,
    });
    const p3 = createProduct({
      id: 3,
      name: "Samsung Galaxy S24",
      brand: "Samsung",
      price: 74999,
    });

    assert.strictEqual(insertProduct(p1), true);
    assert.strictEqual(insertProduct(p2), true);
    assert.strictEqual(insertProduct(p3), true);

    const appleResults = searchPrefix("Apple");
    assert.strictEqual(appleResults.length, 2);
    assert.deepStrictEqual(
      appleResults.map((p) => p.id).sort((a, b) => a - b),
      [1, 2]
    );

    const samsungResults = searchPrefix("Sam");
    assert.strictEqual(samsungResults.length, 1);
    assert.deepStrictEqual(samsungResults[0], p3);
  });

  it("7. Insert duplicate product names with different IDs", () => {
    const sellerA = createProduct({
      id: 101,
      name: "Sony WH-1000XM5",
      brand: "Sony",
      category: "Audio",
      price: 29990,
      stockQuantity: 8,
    });
    const sellerB = createProduct({
      id: 102,
      name: "Sony WH-1000XM5",
      brand: "Sony",
      category: "Audio",
      price: 28490,
      stockQuantity: 12,
    });

    assert.strictEqual(insertProduct(sellerA), true);
    assert.strictEqual(insertProduct(sellerB), true);

    const results = searchPrefix("Sony");
    assert.strictEqual(results.length, 2);
    assert.deepStrictEqual(
      results.map((p) => p.id).sort((a, b) => a - b),
      [101, 102]
    );
  });

  it("8 & 9. Remove one duplicate using productId and verify the other duplicate still exists", () => {
    const first = createProduct({ id: 101, name: "Sony WH-1000XM5", price: 29990 });
    const second = createProduct({ id: 102, name: "Sony WH-1000XM5", price: 28490 });

    insertProduct(first);
    insertProduct(second);

    const removed = removeProduct("Sony WH-1000XM5", 101);
    assert.strictEqual(removed, true);

    const remaining = searchPrefix("Sony");
    assert.strictEqual(remaining.length, 1);
    assert.deepStrictEqual(remaining[0], second);
  });

  it("10. Remove all products with the same name when productId is omitted", () => {
    const first = createProduct({ id: 101, name: "Sony WH-1000XM5" });
    const second = createProduct({ id: 102, name: "Sony WH-1000XM5" });
    const otherSony = createProduct({ id: 103, name: "Sony Bravia TV" });

    insertProduct(first);
    insertProduct(second);
    insertProduct(otherSony);

    const removed = removeProduct("Sony WH-1000XM5");
    assert.strictEqual(removed, true);

    assert.deepStrictEqual(searchPrefix("Sony WH"), []);
    const remainingSony = searchPrefix("Sony");
    assert.strictEqual(remainingSony.length, 1);
    assert.deepStrictEqual(remainingSony[0], otherSony);
  });

  it("11, 12 & 13. Update a product name using its ID and verify old name no longer matches while new name matches", () => {
    const originalProduct = createProduct({
      id: 1,
      name: "Apple iPhone 15",
      price: 69999,
    });
    insertProduct(originalProduct);

    const updatedProduct = createProduct({
      id: 1,
      name: "Apple iPhone 16 Pro",
      price: 119900,
    });

    const updated = updateProduct("Apple iPhone 15", updatedProduct);
    assert.strictEqual(updated, true);

    // Old name no longer matches.
    assert.deepStrictEqual(searchPrefix("Apple iPhone 15"), []);

    // New name matches the updated product.
    const newNameResults = searchPrefix("Apple iPhone 16 Pro");
    assert.strictEqual(newNameResults.length, 1);
    assert.deepStrictEqual(newNameResults[0], updatedProduct);
  });

  it("Update handles duplicate names safely by only updating the matching ID", () => {
    const first = createProduct({ id: 1, name: "Apple iPhone 15", price: 69999 });
    const duplicate = createProduct({ id: 2, name: "Apple iPhone 15", price: 68999 });

    insertProduct(first);
    insertProduct(duplicate);

    const updatedFirst = createProduct({
      id: 1,
      name: "Apple iPhone 16 Pro",
      price: 119900,
    });

    assert.strictEqual(updateProduct("Apple iPhone 15", updatedFirst), true);

    const oldNameResults = searchPrefix("Apple iPhone 15");
    assert.strictEqual(oldNameResults.length, 1);
    assert.deepStrictEqual(oldNameResults[0], duplicate);

    const newNameResults = searchPrefix("Apple iPhone 16 Pro");
    assert.strictEqual(newNameResults.length, 1);
    assert.deepStrictEqual(newNameResults[0], updatedFirst);
  });

  it("14. Test the optional result limit", () => {
    insertProduct(createProduct({ id: 1, name: "Boat Airdopes 141" }));
    insertProduct(createProduct({ id: 2, name: "Boat Airdopes 131" }));
    insertProduct(createProduct({ id: 3, name: "Boat Rockerz 450" }));
    insertProduct(createProduct({ id: 4, name: "Boat Stone 350" }));

    const limitedTwo = searchPrefix("Boat", 2);
    assert.strictEqual(limitedTwo.length, 2);

    const limitedZero = searchPrefix("Boat", 0);
    assert.deepStrictEqual(limitedZero, []);

    const unlimited = searchPrefix("Boat");
    assert.strictEqual(unlimited.length, 4);
  });

  it("15. Handle invalid or missing product input safely", () => {
    // Invalid insert inputs
    assert.strictEqual(insertProduct(null), false);
    assert.strictEqual(insertProduct(undefined), false);
    assert.strictEqual(insertProduct("Apple iPhone"), false);
    assert.strictEqual(insertProduct([]), false);
    assert.strictEqual(insertProduct({}), false);
    assert.strictEqual(insertProduct({ id: 1 }), false);
    assert.strictEqual(insertProduct({ id: 1, name: "" }), false);
    assert.strictEqual(insertProduct({ id: 1, name: "   " }), false);
    assert.strictEqual(insertProduct({ name: "Valid Name" }), false);
    assert.strictEqual(insertProduct({ id: null, name: "Valid Name" }), false);

    // Invalid remove inputs
    assert.strictEqual(removeProduct(null), false);
    assert.strictEqual(removeProduct(""), false);
    assert.strictEqual(removeProduct("   "), false);
    assert.strictEqual(removeProduct("NonExistent", 1), false);

    // Invalid update inputs
    assert.strictEqual(updateProduct("", createProduct()), false);
    assert.strictEqual(updateProduct("Apple iPhone 16", null), false);
    assert.strictEqual(updateProduct("Apple iPhone 16", { id: 1, name: "" }), false);
    assert.strictEqual(updateProduct("Missing Product", createProduct()), false);

    // Invalid searchPrefix inputs
    assert.deepStrictEqual(searchPrefix(null), []);
    assert.deepStrictEqual(searchPrefix(undefined), []);
    assert.deepStrictEqual(searchPrefix(123), []);
    assert.deepStrictEqual(searchPrefix("Apple", -1), []);

    // Valid edge case: numeric ID 0 should be accepted and removable
    const zeroIdProduct = createProduct({ id: 0, name: "Zero ID Phone" });
    assert.strictEqual(insertProduct(zeroIdProduct), true);
    assert.strictEqual(searchPrefix("Zero").length, 1);
    assert.strictEqual(removeProduct("Zero ID Phone", 0), true);
    assert.deepStrictEqual(searchPrefix("Zero"), []);
  });
});
