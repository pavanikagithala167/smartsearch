const fs = require('node:fs');
const path = require('node:path');
const db = require('./database');

const DATA_PATH = path.resolve(__dirname, '..', 'data', 'products.json');

function seedProducts() {
  let inTransaction = false;

  try {
    // 1. Read and parse products.json
    const rawJson = fs.readFileSync(DATA_PATH, 'utf8');
    const products = JSON.parse(rawJson);

    if (!Array.isArray(products)) {
      throw new Error('Expected products.json to contain a JSON array.');
    }

    // 2. Prepare a parameterized INSERT statement.
    //    INSERT OR IGNORE skips any row whose primary key (id) already exists,
    //    making this script safe to run multiple times without creating duplicates.
    const insertStmt = db.prepare(`
      INSERT OR IGNORE INTO products (
        id,
        name,
        category,
        brand,
        price,
        stock_quantity,
        popularity_score,
        search_frequency
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    // 3. Wrap all inserts in a single SQLite transaction for speed and safety
    db.exec('BEGIN');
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

    db.exec('COMMIT');
    inTransaction = false;

    const skippedCount = products.length - insertedCount;
    const { totalCount } = db
      .prepare('SELECT COUNT(*) AS totalCount FROM products')
      .get();

    console.log(
      `Seed complete: ${insertedCount} product(s) inserted, ${skippedCount} skipped (already existed). Total products in database: ${totalCount}.`
    );
  } catch (error) {
    // Roll back all changes if anything fails mid-transaction
    if (inTransaction) {
      try {
        db.exec('ROLLBACK');
      } catch (rollbackError) {
        console.error('Failed to roll back transaction:', rollbackError.message);
      }
    }

    console.error('Database seeding failed:', error.message);
    process.exitCode = 1;
  } finally {
    // Always close the SQLite connection before the script exits
    try {
      db.close();
    } catch (closeError) {
      console.error('Failed to close database connection:', closeError.message);
    }
  }
}

seedProducts();
