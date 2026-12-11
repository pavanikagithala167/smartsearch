const path = require('path');
const dotenv = require('dotenv');

// Load environment variables from backend/.env if the file exists
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const app = require('./app');

// Use PORT from environment variables, or default to 5000
const PORT = Number(process.env.PORT) || 5000;

// Start the HTTP server and listen for incoming requests
app.listen(PORT, () => {
  console.log(`SearchSmart X backend server is listening on http://localhost:${PORT}`);
});
