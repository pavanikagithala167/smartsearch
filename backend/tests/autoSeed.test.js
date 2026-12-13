const { describe, it, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { DatabaseSync } = require('node:sqlite');

const db = require('../db/database');
const { DATA_PATH, hasProducts, seedIfEmpty } = require('../db/seed');

const SCHEMA_PATH = path.resolve(__dirname, '..', 'db', 'schema.sql');
const SERVER_PATH = path.resolve(__dirname, '..', 'src', 'server.js');
const BACKEND_DIR = path.resolve(__dirname, '..');

function createIsolatedMemoryDb() {
  const memDb = new DatabaseSync(':memory:');
  const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf8');
  memDb.exec(schemaSql);
  return memDb;
}

function startBackendProcess(dbPath) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [SERVER_PATH], {
      cwd: BACKEND_DIR,
      env: {
        ...process.env,
        PORT: '0',
        DB_PATH: dbPath,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    let settled = false;

    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        child.kill();
        reject(new Error(`Server startup timed out.\nSTDOUT:\n${stdout}\nSTDERR:\n${stderr}`));
      }
    }, 10000);

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
      const match = stdout.match(/listening on http:\/\/localhost:(\d+)/);
      if (match && !settled) {
        settled = true;
        clearTimeout(timeout);
        resolve({
          child,
          baseUrl: `http://127.0.0.1:${match[1]}`,
          getLogs: () => ({ stdout, stderr }),
        });
      }
    });

    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    child.on('exit', (code) => {
      if (!settled) {
        settled = true;
        clearTimeout(timeout);
        reject(
          new Error(`Server exited early with code ${code}.\nSTDOUT:\n${stdout}\nSTDERR:\n${stderr}`)
        );
      }
    });
  });
}

function stopBackendProcess(child) {
  return new Promise((resolve) => {
    if (!child || child.exitCode !== null) {
      resolve();
      return;
    }
    child.once('exit', () => resolve());
    child.kill();
  });
}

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

describe('Automatic SQLite Startup Seeding', () => {
  const tempDirs = [];

  after(() => {
    for (const dir of tempDirs) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
    try {
      db.close();
    } catch {
      // Ignore if already closed
    }
  });

  it('seeds all 10,000 products when the products table is empty', () => {
    const memDb = createIsolatedMemoryDb();
    try {
      assert.equal(hasProducts(memDb), false);

      const result = seedIfEmpty({ database: memDb, dataPath: DATA_PATH });
      assert.equal(result.seeded, true);
      assert.equal(result.insertedCount, 10000);
      assert.equal(result.totalCount, 10000);
      assert.equal(hasProducts(memDb), true);

      const countRow = memDb.prepare('SELECT COUNT(*) AS count FROM products').get();
      assert.equal(countRow.count, 10000);
    } finally {
      memDb.close();
    }
  });

  it('does not re-seed or overwrite records when products already exist', () => {
    const memDb = createIsolatedMemoryDb();
    try {
      memDb
        .prepare(
          `INSERT INTO products (
            id, name, category, brand, price, stock_quantity, popularity_score, search_frequency
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(1, 'Custom Preserved Product', 'CustomCat', 'CustomBrand', 199.99, 7, 88, 12);

      const result = seedIfEmpty({ database: memDb, dataPath: DATA_PATH });
      assert.equal(result.seeded, false);
      assert.equal(result.insertedCount, 0);
      assert.equal(result.totalCount, 1);

      const row = memDb.prepare('SELECT * FROM products WHERE id = 1').get();
      assert.equal(row.name, 'Custom Preserved Product');
      assert.equal(row.price, 199.99);
      assert.equal(row.stock_quantity, 7);
    } finally {
      memDb.close();
    }
  });

  it('rolls back the transaction safely if seed data violates schema constraints', () => {
    const memDb = createIsolatedMemoryDb();
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'smartsearch-badseed-'));
    tempDirs.push(tempDir);
    const badJsonPath = path.join(tempDir, 'bad-products.json');

    fs.writeFileSync(
      badJsonPath,
      JSON.stringify([
        {
          id: 1,
          name: 'Valid Product',
          category: 'Audio',
          brand: 'Sony',
          price: 99,
          stockQuantity: 5,
          popularityScore: 50,
          searchFrequency: 1,
        },
        {
          id: 2,
          name: 'Invalid Negative Price',
          category: 'Audio',
          brand: 'Sony',
          price: -10,
          stockQuantity: 5,
          popularityScore: 50,
          searchFrequency: 1,
        },
      ]),
      'utf8'
    );

    try {
      assert.throws(() => {
        seedIfEmpty({ database: memDb, dataPath: badJsonPath });
      });

      const countRow = memDb.prepare('SELECT COUNT(*) AS count FROM products').get();
      assert.equal(countRow.count, 0);
    } finally {
      memDb.close();
    }
  });

  it('auto-seeds on server startup when DB is missing/empty and preserves changes across restarts', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'smartsearch-startup-'));
    tempDirs.push(tempDir);
    const tempDbPath = path.join(tempDir, 'ephemeral.db');

    // First boot: database file does not exist yet
    const firstBoot = await startBackendProcess(tempDbPath);
    try {
      const logs1 = firstBoot.getLogs();
      assert.match(logs1.stdout, /Database was empty; seeded 10000 product\(s\)/);
      assert.match(logs1.stdout, /Search engine initialized with 10000 product\(s\)/);

      const healthRes = await requestJson(firstBoot.baseUrl, 'GET', '/api/health');
      assert.equal(healthRes.status, 200);
      assert.equal(healthRes.body.success, true);

      const analyticsRes = await requestJson(firstBoot.baseUrl, 'GET', '/api/analytics');
      assert.equal(analyticsRes.status, 200);
      assert.equal(analyticsRes.body.data.totalProducts, 10000);

      const searchRes = await requestJson(firstBoot.baseUrl, 'GET', '/api/search?prefix=iph&limit=5');
      assert.equal(searchRes.status, 200);
      assert.equal(searchRes.body.count, 5);

      const benchmarkRes = await requestJson(firstBoot.baseUrl, 'GET', '/api/benchmark');
      assert.equal(benchmarkRes.status, 200);

      // Mutate an existing record and add a new record
      const stockRes = await requestJson(
        firstBoot.baseUrl,
        'PATCH',
        '/api/products/1/stock',
        { stockQuantity: 0 }
      );
      assert.equal(stockRes.status, 200);
      assert.equal(stockRes.body.data.stockQuantity, 0);

      const createRes = await requestJson(firstBoot.baseUrl, 'POST', '/api/products', {
        name: 'ZxAutoSeedPersistTest Phone',
        category: 'Mobiles',
        brand: 'TestBrand',
        price: 299.99,
        stockQuantity: 14,
        popularityScore: 90,
        searchFrequency: 3,
      });
      assert.equal(createRes.status, 201);
    } finally {
      await stopBackendProcess(firstBoot.child);
    }

    // Second boot: database already contains 10,001 products and must not be overwritten
    const secondBoot = await startBackendProcess(tempDbPath);
    try {
      const logs2 = secondBoot.getLogs();
      assert.match(logs2.stdout, /Database already contains 10001 product\(s\); skipping auto-seed/);
      assert.match(logs2.stdout, /Search engine initialized with 10001 product\(s\)/);

      const analyticsRes2 = await requestJson(secondBoot.baseUrl, 'GET', '/api/analytics');
      assert.equal(analyticsRes2.status, 200);
      assert.equal(analyticsRes2.body.data.totalProducts, 10001);

      const productsRes2 = await requestJson(secondBoot.baseUrl, 'GET', '/api/products');
      assert.equal(productsRes2.status, 200);
      assert.equal(productsRes2.body.count, 10001);
      const product1 = productsRes2.body.data.find((p) => p.id === 1);
      assert.equal(product1.stockQuantity, 0);

      const customSearch = await requestJson(
        secondBoot.baseUrl,
        'GET',
        '/api/search?prefix=ZxAutoSeedPersistTest'
      );
      assert.equal(customSearch.status, 200);
      assert.equal(customSearch.body.count, 1);
      assert.equal(customSearch.body.data[0].name, 'ZxAutoSeedPersistTest Phone');
    } finally {
      await stopBackendProcess(secondBoot.child);
    }
  });
});
