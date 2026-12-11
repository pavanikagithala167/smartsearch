const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../src/app');
const db = require('../db/database');
const productRepository = require('../src/repositories/productRepository');
const searchService = require('../src/services/searchService');

const SEARCH_ENDPOINTS = ['/api/search', '/api/search/trie', '/api/search/linear'];
const EXPECTED_FIELDS = [
  'id',
  'name',
  'category',
  'brand',
  'price',
  'stockQuantity',
  'popularityScore',
  'searchFrequency',
];

async function requestJson(baseUrl, method, urlPath, body) {
  const options = {
    method,
    headers: { 'Content-Type': 'application/json' },
  };
  if (body !== undefined) {
    options.body = JSON.stringify(body);
  }
  const response = await fetch(`${baseUrl}${urlPath}`, options);
  const json = await response.json();
  return { status: response.status, body: json };
}

describe('Search API integration (/api/search, /api/search/trie, /api/search/linear)', () => {
  let server;
  let baseUrl;
  const createdProductIds = [];

  before(async () => {
    const indexedCount = searchService.initializeSearchIndex();
    assert.ok(indexedCount >= 10000);
    assert.equal(searchService.getIndexStatus().isInitialized, true);

    server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(() => {
    if (createdProductIds.length > 0) {
      const placeholders = createdProductIds.map(() => '?').join(', ');
      db.prepare(`DELETE FROM products WHERE id IN (${placeholders})`).run(
        ...createdProductIds
      );
    }
    if (server) {
      server.close();
    }
    db.close();
  });

  it('initializes with the full SQLite catalogue and returns expected fields on all endpoints', async () => {
    for (const endpoint of SEARCH_ENDPOINTS) {
      const res = await requestJson(baseUrl, 'GET', `${endpoint}?prefix=iPhone`);
      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.count, res.body.data.length);
      assert.ok(res.body.count > 0);

      const firstItem = res.body.data[0];
      assert.deepEqual(Object.keys(firstItem), EXPECTED_FIELDS);
      assert.match(firstItem.name, /^iphone/i);
    }
  });

  it('matches prefixes case-insensitively for uppercase and lowercase queries', async () => {
    for (const endpoint of SEARCH_ENDPOINTS) {
      const lower = await requestJson(baseUrl, 'GET', `${endpoint}?prefix=iph`);
      const upper = await requestJson(baseUrl, 'GET', `${endpoint}?prefix=IPH`);

      assert.equal(lower.status, 200);
      assert.equal(upper.status, 200);
      assert.equal(lower.body.count, upper.body.count);
      assert.ok(lower.body.count > 0);
      assert.deepEqual(
        lower.body.data.map((p) => p.id).sort((a, b) => a - b),
        upper.body.data.map((p) => p.id).sort((a, b) => a - b)
      );
    }
  });

  it('supports optional limit parameter across all three endpoints', async () => {
    for (const endpoint of SEARCH_ENDPOINTS) {
      const unlimited = await requestJson(baseUrl, 'GET', `${endpoint}?prefix=iph`);
      const limited = await requestJson(baseUrl, 'GET', `${endpoint}?prefix=iph&limit=5`);

      assert.equal(limited.status, 200);
      assert.equal(limited.body.success, true);
      assert.equal(limited.body.count, 5);
      assert.equal(limited.body.data.length, 5);
      assert.ok(unlimited.body.count > 5);
    }

    // Verify ranked endpoint places in-stock items before out-of-stock items
    const ranked = await requestJson(baseUrl, 'GET', '/api/search?prefix=iph&limit=10');
    assert.equal(ranked.status, 200);
    assert.ok(ranked.body.data.every((p) => p.stockQuantity > 0));
  });

  it('does not rebuild the search index on GET search requests', async () => {
    const originalGetProducts = productRepository.getProducts;
    let dbReadCount = 0;
    productRepository.getProducts = (...args) => {
      dbReadCount++;
      return originalGetProducts(...args);
    };

    try {
      for (const endpoint of SEARCH_ENDPOINTS) {
        const res = await requestJson(baseUrl, 'GET', `${endpoint}?prefix=gal&limit=3`);
        assert.equal(res.status, 200);
      }
      assert.equal(dbReadCount, 0);
    } finally {
      productRepository.getProducts = originalGetProducts;
    }
  });

  it('rejects missing, blank, or whitespace-only prefix with HTTP 400', async () => {
    const invalidPaths = ['', '?prefix=', '?prefix=%20%20%20', '?prefix=a&prefix=b'];

    for (const endpoint of SEARCH_ENDPOINTS) {
      for (const query of invalidPaths) {
        const res = await requestJson(baseUrl, 'GET', `${endpoint}${query}`);
        assert.equal(res.status, 400);
        assert.equal(res.body.success, false);
        assert.match(res.body.message, /prefix/i);
      }
    }
  });

  it('rejects invalid limit query values with HTTP 400', async () => {
    const invalidLimits = ['0', '-5', 'abc', '2.5', '', '10&limit=20'];

    for (const endpoint of SEARCH_ENDPOINTS) {
      for (const limit of invalidLimits) {
        const res = await requestJson(
          baseUrl,
          'GET',
          `${endpoint}?prefix=iph&limit=${limit}`
        );
        assert.equal(res.status, 400);
        assert.equal(res.body.success, false);
        assert.match(res.body.message, /limit/i);
      }
    }
  });

  it('returns HTTP 200 with empty data array when no products match', async () => {
    for (const endpoint of SEARCH_ENDPOINTS) {
      const res = await requestJson(baseUrl, 'GET', `${endpoint}?prefix=zzznomatch999`);
      assert.equal(res.status, 200);
      assert.deepEqual(res.body, {
        success: true,
        count: 0,
        data: [],
      });
    }
  });

  it('makes newly created products searchable and reflects name updates', async () => {
    const initialPrefix = 'ZxUniqueCreatePrefix';
    const updatedPrefix = 'ZxUniqueRenamedPrefix';

    // 1. Create a new product
    const createRes = await requestJson(baseUrl, 'POST', '/api/products', {
      name: `${initialPrefix} Alpha Phone`,
      category: 'Mobiles',
      brand: 'TestBrand',
      price: 499,
      stockQuantity: 15,
      popularityScore: 80,
      searchFrequency: 5,
    });
    assert.equal(createRes.status, 201);
    const createdId = createRes.body.data.id;
    createdProductIds.push(createdId);

    // 2. Verify immediately searchable across all 3 endpoints
    for (const endpoint of SEARCH_ENDPOINTS) {
      const found = await requestJson(
        baseUrl,
        'GET',
        `${endpoint}?prefix=${initialPrefix}`
      );
      assert.equal(found.status, 200);
      assert.equal(found.body.count, 1);
      assert.equal(found.body.data[0].id, createdId);
    }

    // 3. Update product name via PATCH /api/products/:id
    const patchRes = await requestJson(baseUrl, 'PATCH', `/api/products/${createdId}`, {
      name: `${updatedPrefix} Beta Phone`,
    });
    assert.equal(patchRes.status, 200);

    // 4. Verify old prefix no longer matches and new prefix matches across all 3 endpoints
    for (const endpoint of SEARCH_ENDPOINTS) {
      const oldSearch = await requestJson(
        baseUrl,
        'GET',
        `${endpoint}?prefix=${initialPrefix}`
      );
      assert.equal(oldSearch.status, 200);
      assert.equal(oldSearch.body.count, 0);

      const newSearch = await requestJson(
        baseUrl,
        'GET',
        `${endpoint}?prefix=${updatedPrefix}`
      );
      assert.equal(newSearch.status, 200);
      assert.equal(newSearch.body.count, 1);
      assert.equal(newSearch.body.data[0].id, createdId);
      assert.equal(newSearch.body.data[0].name, `${updatedPrefix} Beta Phone`);
    }
  });

  it('reflects stock updates in ranked search results', async () => {
    const groupPrefix = 'ZxRankSyncTest';

    // Create two products with same prefix: A has higher popularity, B has lower popularity
    const createA = await requestJson(baseUrl, 'POST', '/api/products', {
      name: `${groupPrefix} HighPop`,
      category: 'Mobiles',
      brand: 'TestBrand',
      price: 700,
      stockQuantity: 10,
      popularityScore: 950,
      searchFrequency: 100,
    });
    assert.equal(createA.status, 201);
    const idA = createA.body.data.id;
    createdProductIds.push(idA);

    const createB = await requestJson(baseUrl, 'POST', '/api/products', {
      name: `${groupPrefix} LowPop`,
      category: 'Mobiles',
      brand: 'TestBrand',
      price: 500,
      stockQuantity: 10,
      popularityScore: 200,
      searchFrequency: 20,
    });
    assert.equal(createB.status, 201);
    const idB = createB.body.data.id;
    createdProductIds.push(idB);

    // Both in stock -> HighPop (A) must rank first
    const beforeStockZero = await requestJson(
      baseUrl,
      'GET',
      `/api/search?prefix=${groupPrefix}`
    );
    assert.equal(beforeStockZero.status, 200);
    assert.deepEqual(
      beforeStockZero.body.data.map((p) => p.id),
      [idA, idB]
    );

    // Set A out of stock -> LowPop (B, in stock) must now rank first
    const stockPatch = await requestJson(
      baseUrl,
      'PATCH',
      `/api/products/${idA}/stock`,
      { stockQuantity: 0 }
    );
    assert.equal(stockPatch.status, 200);
    assert.equal(stockPatch.body.data.stockQuantity, 0);

    const afterStockZero = await requestJson(
      baseUrl,
      'GET',
      `/api/search?prefix=${groupPrefix}`
    );
    assert.equal(afterStockZero.status, 200);
    assert.deepEqual(
      afterStockZero.body.data.map((p) => p.id),
      [idB, idA]
    );
    assert.equal(afterStockZero.body.data[1].stockQuantity, 0);
  });
});
