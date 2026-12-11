const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../src/app');
const db = require('../db/database');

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

describe('PATCH /api/products/:id', () => {
  let server;
  let baseUrl;
  let testProduct;

  before(async () => {
    server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    // Create a temporary test product so original 10,000 products are never modified
    const created = await requestJson(baseUrl, 'POST', '/api/products', {
      name: 'TEST_UPDATE_SUITE Original Phone',
      category: 'Mobiles',
      brand: 'TestBrand',
      price: 500,
      stockQuantity: 25,
      popularityScore: 50,
      searchFrequency: 10,
    });

    assert.equal(created.status, 201);
    testProduct = created.body.data;
  });

  after(() => {
    if (testProduct && testProduct.id) {
      db.prepare('DELETE FROM products WHERE id = ?').run(testProduct.id);
    }
    if (server) {
      server.close();
    }
    db.close();
  });

  it('updates a subset of allowed product fields and returns HTTP 200', async () => {
    const res = await requestJson(baseUrl, 'PATCH', `/api/products/${testProduct.id}`, {
      name: '  TEST_UPDATE_SUITE Updated Phone  ',
      price: 549.99,
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.deepEqual(res.body.data, {
      ...testProduct,
      name: 'TEST_UPDATE_SUITE Updated Phone',
      price: 549.99,
    });

    testProduct = res.body.data;
  });

  it('updates all 6 allowed fields while keeping stockQuantity unchanged', async () => {
    const res = await requestJson(baseUrl, 'PATCH', `/api/products/${testProduct.id}`, {
      name: 'TEST_UPDATE_SUITE Pro Max',
      category: 'Electronics',
      brand: 'UpdatedBrand',
      price: 899,
      popularityScore: 95,
      searchFrequency: 42,
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.deepEqual(res.body.data, {
      id: testProduct.id,
      name: 'TEST_UPDATE_SUITE Pro Max',
      category: 'Electronics',
      brand: 'UpdatedBrand',
      price: 899,
      stockQuantity: testProduct.stockQuantity,
      popularityScore: 95,
      searchFrequency: 42,
    });

    testProduct = res.body.data;
  });

  it('rejects stockQuantity updates on PATCH /api/products/:id with HTTP 400', async () => {
    const res = await requestJson(baseUrl, 'PATCH', `/api/products/${testProduct.id}`, {
      stockQuantity: 999,
    });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    assert.match(res.body.message, /stockQuantity/i);
  });

  it('rejects an empty request body with HTTP 400', async () => {
    const res = await requestJson(baseUrl, 'PATCH', `/api/products/${testProduct.id}`, {});

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    assert.match(res.body.message, /empty/i);
  });

  it('rejects a request body with no valid updatable fields with HTTP 400', async () => {
    const res = await requestJson(baseUrl, 'PATCH', `/api/products/${testProduct.id}`, {
      unknownField: 'ignored',
    });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
  });

  it('rejects invalid field values with HTTP 400', async () => {
    const invalidPayloads = [
      { name: '   ' },
      { brand: 123 },
      { price: -10 },
      { price: '199' },
      { popularityScore: -1 },
      { popularityScore: 12.5 },
      { searchFrequency: -5 },
      { searchFrequency: '10' },
    ];

    for (const payload of invalidPayloads) {
      const res = await requestJson(
        baseUrl,
        'PATCH',
        `/api/products/${testProduct.id}`,
        payload
      );
      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
    }
  });

  it('rejects invalid product IDs with HTTP 400', async () => {
    for (const badId of ['abc', '0', '-4', '1.5']) {
      const res = await requestJson(baseUrl, 'PATCH', `/api/products/${badId}`, {
        price: 100,
      });
      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
    }
  });

  it('returns HTTP 404 when updating a nonexistent product ID', async () => {
    const res = await requestJson(baseUrl, 'PATCH', '/api/products/9999999', {
      price: 100,
    });

    assert.equal(res.status, 404);
    assert.equal(res.body.success, false);
    assert.match(res.body.message, /not found/i);
  });

  it('preserves PATCH /api/products/:id/stock functionality', async () => {
    const res = await requestJson(
      baseUrl,
      'PATCH',
      `/api/products/${testProduct.id}/stock`,
      { stockQuantity: 12 }
    );

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.stockQuantity, 12);
    assert.equal(res.body.data.name, testProduct.name);
  });
});
