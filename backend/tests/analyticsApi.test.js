const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');

const app = require('../src/app');
const db = require('../db/database');
const productRepository = require('../src/repositories/productRepository');

async function requestJson(baseUrl, urlPath) {
  const response = await fetch(`${baseUrl}${urlPath}`);
  const json = await response.json();
  return { status: response.status, body: json };
}

describe('Analytics API integration (GET /api/analytics)', () => {
  let server;
  let baseUrl;
  const insertedTestIds = [];

  before(async () => {
    server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(() => {
    if (insertedTestIds.length > 0) {
      const placeholders = insertedTestIds.map(() => '?').join(', ');
      db.prepare(`DELETE FROM products WHERE id IN (${placeholders})`).run(
        ...insertedTestIds
      );
    }
    if (server) {
      server.close();
    }
    db.close();
  });

  it('returns HTTP 200 with expected analytics fields from SQLite', async () => {
    const res = await requestJson(baseUrl, '/api/analytics');

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(typeof res.body.data, 'object');
    assert.notEqual(res.body.data, null);

    const { data } = res.body;
    assert.deepEqual(Object.keys(data).sort(), [
      'brandCounts',
      'categoryCounts',
      'inStockProducts',
      'outOfStockProducts',
      'totalProducts',
    ]);
    assert.equal(typeof data.totalProducts, 'number');
    assert.equal(typeof data.inStockProducts, 'number');
    assert.equal(typeof data.outOfStockProducts, 'number');
    assert.ok(data.totalProducts > 0);
    assert.ok(Array.isArray(data.categoryCounts));
    assert.ok(Array.isArray(data.brandCounts));
  });

  it('returns counts that match actual SQLite records and stock status totals', async () => {
    const expectedTotal = db.prepare('SELECT COUNT(*) AS count FROM products').get().count;
    const expectedInStock = db
      .prepare('SELECT COUNT(*) AS count FROM products WHERE stock_quantity > 0')
      .get().count;
    const expectedOutOfStock = db
      .prepare('SELECT COUNT(*) AS count FROM products WHERE stock_quantity = 0')
      .get().count;

    const res = await requestJson(baseUrl, '/api/analytics');

    assert.equal(res.status, 200);
    const { data } = res.body;

    assert.equal(data.totalProducts, expectedTotal);
    assert.equal(data.inStockProducts, expectedInStock);
    assert.equal(data.outOfStockProducts, expectedOutOfStock);
    assert.equal(
      data.inStockProducts + data.outOfStockProducts,
      data.totalProducts
    );
  });

  it('groups products accurately by category and brand', async () => {
    const expectedCategories = db
      .prepare(
        'SELECT category, COUNT(*) AS count FROM products GROUP BY category ORDER BY count DESC, category ASC'
      )
      .all()
      .map((row) => ({ category: row.category, count: Number(row.count) }));
    const expectedBrands = db
      .prepare(
        'SELECT brand, COUNT(*) AS count FROM products GROUP BY brand ORDER BY count DESC, brand ASC'
      )
      .all()
      .map((row) => ({ brand: row.brand, count: Number(row.count) }));

    const res = await requestJson(baseUrl, '/api/analytics');

    assert.equal(res.status, 200);
    const { data } = res.body;

    assert.deepEqual(data.categoryCounts, expectedCategories);
    assert.deepEqual(data.brandCounts, expectedBrands);

    const categoryTotal = data.categoryCounts.reduce((sum, item) => sum + item.count, 0);
    const brandTotal = data.brandCounts.reduce((sum, item) => sum + item.count, 0);

    assert.equal(categoryTotal, data.totalProducts);
    assert.equal(brandTotal, data.totalProducts);
  });

  it('uses SQL aggregation without calling productRepository.getProducts()', async () => {
    const originalGetProducts = productRepository.getProducts;
    let calledGetProducts = false;
    productRepository.getProducts = (...args) => {
      calledGetProducts = true;
      return originalGetProducts(...args);
    };

    try {
      const res = await requestJson(baseUrl, '/api/analytics');
      assert.equal(res.status, 200);
      assert.equal(calledGetProducts, false);
    } finally {
      productRepository.getProducts = originalGetProducts;
    }
  });

  it('reflects newly added in-stock and out-of-stock products accurately', async () => {
    const beforeRes = await requestJson(baseUrl, '/api/analytics');
    assert.equal(beforeRes.status, 200);

    const uniqueCategory = `TestAnalyticsCategory_${Date.now()}`;
    const uniqueBrand = `TestAnalyticsBrand_${Date.now()}`;

    const insertStmt = db.prepare(`
      INSERT INTO products (
        name, category, brand, price, stock_quantity, popularity_score, search_frequency
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const inStockInsert = insertStmt.run(
      'Analytics In-Stock Test Item',
      uniqueCategory,
      uniqueBrand,
      49.99,
      12,
      100,
      5
    );
    const outOfStockInsert = insertStmt.run(
      'Analytics Out-Of-Stock Test Item',
      uniqueCategory,
      uniqueBrand,
      59.99,
      0,
      90,
      2
    );

    const id1 = Number(inStockInsert.lastInsertRowid);
    const id2 = Number(outOfStockInsert.lastInsertRowid);
    insertedTestIds.push(id1, id2);

    try {
      const afterRes = await requestJson(baseUrl, '/api/analytics');
      assert.equal(afterRes.status, 200);

      assert.equal(afterRes.body.data.totalProducts, beforeRes.body.data.totalProducts + 2);
      assert.equal(
        afterRes.body.data.inStockProducts,
        beforeRes.body.data.inStockProducts + 1
      );
      assert.equal(
        afterRes.body.data.outOfStockProducts,
        beforeRes.body.data.outOfStockProducts + 1
      );

      const categoryEntry = afterRes.body.data.categoryCounts.find(
        (c) => c.category === uniqueCategory
      );
      const brandEntry = afterRes.body.data.brandCounts.find(
        (b) => b.brand === uniqueBrand
      );

      assert.deepEqual(categoryEntry, { category: uniqueCategory, count: 2 });
      assert.deepEqual(brandEntry, { brand: uniqueBrand, count: 2 });
    } finally {
      db.prepare('DELETE FROM products WHERE id IN (?, ?)').run(id1, id2);
      insertedTestIds.length = 0;
    }
  });

  it('forwards database errors to the centralized error middleware without leaking details', async () => {
    const originalPrepare = db.prepare;
    db.prepare = () => {
      throw new Error('Simulated SQLite query error');
    };

    try {
      const res = await requestJson(baseUrl, '/api/analytics');
      assert.equal(res.status, 500);
      assert.equal(res.body.success, false);
      assert.equal(res.body.message, 'Internal server error');
    } finally {
      db.prepare = originalPrepare;
    }
  });
});
