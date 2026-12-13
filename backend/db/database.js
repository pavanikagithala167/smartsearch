const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const dotenv = require('dotenv');

// Absolute path to the backend/ folder
const backendDir = path.resolve(__dirname, '..');

// Load environment variables from backend/.env if present
dotenv.config({ path: path.join(backendDir, '.env') });

// Read DB_PATH from environment, or use a sensible default inside backend/db/
const configuredPath = process.env.DB_PATH || './db/smartsearch.db';

const dbPath =
  configuredPath === ':memory:'
    ? ':memory:'
    : path.isAbsolute(configuredPath)
      ? configuredPath
      : path.resolve(backendDir, configuredPath);

// Ensure the folder for the SQLite file exists before opening the connection
if (dbPath !== ':memory:') {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
}

// Open (or create) the SQLite database file using Node's built-in module
const db = new DatabaseSync(dbPath);

// Read schema.sql and create tables if they do not exist yet
const schemaPath = path.join(__dirname, 'schema.sql');
const schemaSql = fs.readFileSync(schemaPath, 'utf8');
db.exec(schemaSql);

module.exports = db;
