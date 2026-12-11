CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  brand TEXT NOT NULL,
  price REAL NOT NULL CHECK (price >= 0),
  stock_quantity INTEGER NOT NULL CHECK (stock_quantity >= 0),
  popularity_score INTEGER NOT NULL CHECK (popularity_score >= 0),
  search_frequency INTEGER NOT NULL DEFAULT 0 CHECK (search_frequency >= 0)
);
