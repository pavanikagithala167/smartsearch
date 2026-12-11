const express = require('express');
const cors = require('cors');

// Create the Express application instance
const app = express();

// Middleware: allow requests from other origins (e.g., Member 3's React frontend)
app.use(cors());

// Middleware: parse incoming JSON request bodies so req.body works automatically
app.use(express.json());

// Health-check route to verify the backend server is up and responding
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'SearchSmart X backend is running',
  });
});

// Export the app so server.js can start it (and tests can import it later)
module.exports = app;
