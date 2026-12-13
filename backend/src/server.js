const path = require('path');
const dotenv = require('dotenv');

// Load environment variables from backend/.env if the file exists
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const app = require('./app');
const { seedIfEmpty } = require('../db/seed');
const { initializeSearchIndex } = require('./services/searchService');

// Use PORT from environment variables (including 0 for ephemeral ports), or default to 5000
const rawPort = process.env.PORT;
const PORT =
  rawPort !== undefined && rawPort !== '' && Number.isFinite(Number(rawPort))
    ? Number(rawPort)
    : 5000;

/**
 * Ensures the SQLite products table is seeded when empty (e.g., fresh Render
 * ephemeral filesystem) and then builds the in-memory search index.
 *
 * @returns {{ seedResult: Object|null, indexedCount: number }}
 */
function initializeStartupState() {
  let seedResult = null;

  try {
    seedResult = seedIfEmpty();
    if (seedResult.seeded) {
      console.log(
        `Database was empty; seeded ${seedResult.insertedCount} product(s) from dataset`
      );
    } else {
      console.log(
        `Database already contains ${seedResult.totalCount} product(s); skipping auto-seed`
      );
    }
  } catch (error) {
    console.error('Warning: Failed to auto-seed empty database on startup:', error.message);
  }

  let indexedCount = 0;
  try {
    indexedCount = initializeSearchIndex();
    console.log(`Search engine initialized with ${indexedCount} product(s)`);
  } catch (error) {
    console.error('Warning: Failed to initialize search engine on startup:', error.message);
  }

  return { seedResult, indexedCount };
}

function startServer(port = PORT) {
  initializeStartupState();

  const httpServer = app.listen(port, () => {
    const address = httpServer.address();
    const listeningPort =
      address && typeof address === 'object' ? address.port : port;
    console.log(
      `SearchSmart X backend server is listening on http://localhost:${listeningPort}`
    );
  });

  return httpServer;
}

if (require.main === module) {
  startServer();
}

module.exports = {
  initializeStartupState,
  startServer,
};
