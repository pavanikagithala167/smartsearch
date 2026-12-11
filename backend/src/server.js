const path = require('path');
const dotenv = require('dotenv');

// Load environment variables from backend/.env if the file exists
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const app = require('./app');
const { initializeSearchIndex } = require('./services/searchService');

// Use PORT from environment variables, or default to 5000
const PORT = Number(process.env.PORT) || 5000;

// Initialize the in-memory search index from SQLite before accepting traffic
try {
  const indexedCount = initializeSearchIndex();
  console.log(`Search engine initialized with ${indexedCount} product(s)`);
} catch (error) {
  console.error('Warning: Failed to initialize search engine on startup:', error.message);
}

// Start the HTTP server and listen for incoming requests
app.listen(PORT, () => {
  console.log(`SearchSmart X backend server is listening on http://localhost:${PORT}`);
});
