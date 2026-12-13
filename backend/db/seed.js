const fs = require('node:fs');
const path = require('node:path');
const db = require('./database');

const DATA_PATH = path.resolve(__dirname, '..', 'data', 'products.json');

/**
 * Checks whether the SQLite products table already contains at least one row.
 * @param {import('node:sqlite').DatabaseSync} [database]
 * @returns {boolean}
 */
function hasProducts(database = db) {
  const row = database.prepare('SELECT 1 FROM products LIMIT 1').get();
  return Boolean(row);
}

/**
 * Seeds the SQLite products table from products.json inside a single transaction.
 * Does not close the database connection so callers (such as server startup) can
 * continue using it.
 *
 * @param {Object} [options]
 * @param {import('node:sqlite').DatabaseSync} [options.database]
 * @param {string} [options.dataPath]
 * @param {boolean} [options.onlyIfEmpty]
 * @returns {{ seeded: boolean, insertedCount: number, skippedCount: number, totalCount: number }}
 */
function seedDatabase({
  database = db,
  dataPath = DATA_PATH,
  onlyIfEmpty = false,
} = {}) {
  if (onlyIfEmpty && hasProducts(database)) {
    const { totalCount } = database
      .prepare('SELECT COUNT(*) AS totalCount FROM products')
      .get();

    return {
      seeded: false,
      insertedCount: 0,
      skippedCount: 0,
      totalCount: Number(totalCount) || 0,
    };
  }

  let inTransaction = false;

  try {
    // 1. Read and parse products.json
    const rawJson = fs.readFileSync(dataPath, 'utf8');
    const products = JSON.parse(rawJson);

    if (!Array.isArray(products)) {
      throw new Error('Expected products.json to contain a JSON array.');
    }

    // 2. Prepare a parameterized INSERT statement.
    //    ON CONFLICT(id) DO NOTHING skips any row whose primary key (id) already exists
    //    while still enforcing NOT NULL and CHECK constraints.
    const insertStmt = database.prepare(`
      INSERT INTO products (
        id,
        name,
        category,
        brand,
        price,
        stock_quantity,
        popularity_score,
        search_frequency
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO NOTHING
    `);

    // 3. Wrap all inserts in a single SQLite transaction for speed and atomicity
    database.exec('BEGIN');
    inTransaction = true;

    let insertedCount = 0;

    for (const product of products) {
      const result = insertStmt.run(
        product.id,
        product.name,
        product.category,
        product.brand,
        product.price,
        product.stockQuantity,
        product.popularityScore,
        product.searchFrequency
      );

      insertedCount += Number(result.changes);
    }

    database.exec('COMMIT');
    inTransaction = false;

    const skippedCount = products.length - insertedCount;
    const { totalCount } = database
      .prepare('SELECT COUNT(*) AS totalCount FROM products')
      .get();

    return {
      seeded: true,
      insertedCount,
      skippedCount,
      totalCount: Number(totalCount) || 0,
    };
  } catch (error) {
    // Roll back all changes if anything fails mid-transaction
    if (inTransaction) {
      try {
        database.exec('ROLLBACK');
      } catch (rollbackError) {
        console.error('Failed to roll back transaction:', rollbackError.message);
      }
    }

    throw error;
  }
}

/**
 * Seeds the products table from products.json only when the table is empty.
 * Existing databases with products are left untouched.
 *
 * @param {Object} [options]
 * @returns {{ seeded: boolean, insertedCount: number, skippedCount: number, totalCount: number }}
 */
function seedIfEmpty(options = {}) {
  return seedDatabase({ ...options, onlyIfEmpty: true });
}

function runSeedCli() {
  try {
    const { insertedCount, skippedCount, totalCount } = seedDatabase();
    console.log(
      `Seed complete: ${insertedCount} product(s) inserted, ${skippedCount} skipped (already existed). Total products in database: ${totalCount}.`
    );
  } catch (error) {
    console.error('Database seeding failed:', error.message);
    process.exitCode = 1;
  } finally {
    // Close the SQLite connection before the CLI script exits
    try {
      db.close();
    } catch (closeError) {
      console.error('Failed to close database connection:', closeError.message);
    }
  }
}

if (require.main === module) {
  runSeedCli();
}

module.exports = {
  DATA_PATH,
  hasProducts,
  seedDatabase,
  seedIfEmpty,
};
