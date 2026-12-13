const fs = require('fs');
const path = require('path');
const HttpError = require('../utils/httpError');

const DEFAULT_RESULTS_PATH = path.resolve(
  __dirname,
  '..',
  '..',
  'benchmarks',
  'results.json'
);

/**
 * Resolves the benchmark results file path.
 * Uses BENCHMARK_RESULTS_PATH when set (helpful for isolated tests),
 * otherwise defaults to backend/benchmarks/results.json.
 * @param {string} [customPath]
 * @returns {string}
 */
function resolveResultsPath(customPath) {
  if (typeof customPath === 'string' && customPath.trim().length > 0) {
    return customPath;
  }
  if (
    typeof process.env.BENCHMARK_RESULTS_PATH === 'string' &&
    process.env.BENCHMARK_RESULTS_PATH.trim().length > 0
  ) {
    return process.env.BENCHMARK_RESULTS_PATH;
  }
  return DEFAULT_RESULTS_PATH;
}

/**
 * Validates that the parsed benchmark JSON has the expected top-level shape.
 * @param {unknown} data
 * @returns {boolean}
 */
function isValidBenchmarkPayload(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return false;
  }
  return (
    typeof data.generatedAt === 'string' &&
    data.configuration &&
    typeof data.configuration === 'object' &&
    Array.isArray(data.buildMetrics) &&
    Array.isArray(data.results) &&
    data.summary &&
    typeof data.summary === 'object'
  );
}

/**
 * Reads and parses the saved Trie vs Linear Search benchmark results from disk.
 * Never executes the benchmark script on request.
 *
 * @param {string} [customPath] - Optional override path (primarily for testing).
 * @returns {Object} Parsed benchmark measurements from results.json.
 */
function getBenchmarkResults(customPath) {
  const resultsPath = resolveResultsPath(customPath);

  if (!fs.existsSync(resultsPath)) {
    throw new HttpError(
      404,
      'Benchmark results file not found. Run the benchmark script first to generate results.'
    );
  }

  let rawContent;
  try {
    rawContent = fs.readFileSync(resultsPath, 'utf8');
  } catch (error) {
    if (error && error.code === 'ENOENT') {
      throw new HttpError(
        404,
        'Benchmark results file not found. Run the benchmark script first to generate results.'
      );
    }
    throw new HttpError(500, 'Failed to read benchmark results file.');
  }

  let parsed;
  try {
    parsed = JSON.parse(rawContent);
  } catch (error) {
    throw new HttpError(500, 'Benchmark results file contains invalid JSON.');
  }

  if (!isValidBenchmarkPayload(parsed)) {
    throw new HttpError(500, 'Benchmark results file has an invalid structure.');
  }

  return parsed;
}

module.exports = {
  DEFAULT_RESULTS_PATH,
  getBenchmarkResults,
};
