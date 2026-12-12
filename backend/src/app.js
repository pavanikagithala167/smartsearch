const express = require('express');
const cors = require('cors');
const productRoutes = require('./routes/productRoutes');
const searchRoutes = require('./routes/searchRoutes');
const benchmarkRoutes = require('./routes/benchmarkRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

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

// Product, search, benchmark, and analytics routes
app.use('/api/products', productRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/benchmark', benchmarkRoutes);
app.use('/api/analytics', analyticsRoutes);

// Handle unknown routes and centralized errors consistently
app.use(notFoundHandler);
app.use(errorHandler);

// Export the app so server.js can start it (and tests can import it later)
module.exports = app;
