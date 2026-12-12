/**
 * SearchSmart X - Standalone Trie vs Linear Search Benchmark
 *
 * Purpose:
 *   Measures and compares the search performance of the Trie prefix search
 *   (`searchTrieRaw`) and Linear Search (`searchLinearRaw`) across multiple
 *   dataset sizes and prefix types, using the real 10,000-product dataset.
 *
 * How to run (from the `backend` folder):
 *   node benchmarks/benchmark.js
 *
 * Output:
 *   - Prints a formatted comparison table and summary to the terminal.
 *   - Saves the real measured results as JSON to `backend/benchmarks/results.json`.
 */

const fs = require("fs");
const path = require("path");
const { performance } = require("perf_hooks");

const {
  initializeSearchEngine,
  searchTrieRaw,
  searchLinearRaw,
} = require("../algorithms/searchEngine");

// File paths relative to this script so it works reliably regardless of cwd.
const DATASET_PATH = path.join(__dirname, "..", "data", "products.json");
const RESULTS_PATH = path.join(__dirname, "results.json");

// Dataset subset sizes required for scaling comparison.
const REQUESTED_DATASET_SIZES = [100, 500, 1000, 5000, 10000];

// Practical iteration counts for an ordinary laptop:
// - Warm-up lets the JavaScript V8 engine optimize both functions before timing.
// - Measured runs are split into alternating rounds (Trie first, then Linear
//   first) so neither algorithm gets an unfair ordering or cache advantage.
const WARMUP_ITERATIONS = 100;
const MEASUREMENT_ROUNDS = 10;
const ITERATIONS_PER_ROUND = 50;
const TOTAL_MEASURED_ITERATIONS = MEASUREMENT_ROUNDS * ITERATIONS_PER_ROUND; // 500 per query

/**
 * Safely loads and validates the product dataset from JSON.
 * @param {string} filePath
 * @returns {Array<Object>}
 */
function loadProducts(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Dataset file not found at: ${filePath}`);
  }

  const rawText = fs.readFileSync(filePath, "utf8");
  const parsed = JSON.parse(rawText);

  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error("Dataset must be a non-empty JSON array of products.");
  }

  return parsed;
}

/**
 * Filters out invalid dataset sizes (non-numbers, <= 0, NaN, or exceeding total products)
 * and removes duplicates while preserving ascending order.
 * @param {Array<number>} requestedSizes
 * @param {number} maxAvailable
 * @returns {Array<number>}
 */
function getValidDatasetSizes(requestedSizes, maxAvailable) {
  if (!Array.isArray(requestedSizes) || maxAvailable <= 0) {
    return [];
  }

  const seen = new Set();
  const validSizes = [];

  for (const size of requestedSizes) {
    if (typeof size !== "number" || Number.isNaN(size) || !Number.isFinite(size)) {
      console.warn(`[Warning] Skipping invalid dataset size: ${size}`);
      continue;
    }

    const intSize = Math.floor(size);
    if (intSize <= 0) {
      console.warn(`[Warning] Skipping non-positive dataset size: ${size}`);
      continue;
    }

    if (intSize > maxAvailable) {
      console.warn(
        `[Warning] Skipping dataset size ${intSize} (dataset only has ${maxAvailable} products).`
      );
      continue;
    }

    if (!seen.has(intSize)) {
      seen.add(intSize);
      validSizes.push(intSize);
    }
  }

  return validSizes;
}

/**
 * Finds the most common prefix of a given length from real product names in `sampleProducts`.
 * Prefers prefixes without spaces so terminal output and queries stay clean,
 * falling back to any valid non-empty prefix if needed.
 *
 * @param {Array<Object>} sampleProducts
 * @param {number} prefixLength
 * @returns {string|null}
 */
function findMostCommonPrefix(sampleProducts, prefixLength) {
  const cleanCounts = new Map();
  const fallbackCounts = new Map();

  for (const product of sampleProducts) {
    if (!product || typeof product.name !== "string") {
      continue;
    }

    const normalizedName = product.name.trim().toLowerCase();
    if (normalizedName.length < prefixLength) {
      continue;
    }

    const candidate = normalizedName.slice(0, prefixLength);
    if (candidate.trim().length === 0) {
      continue;
    }

    fallbackCounts.set(candidate, (fallbackCounts.get(candidate) || 0) + 1);
    if (!/\s/.test(candidate)) {
      cleanCounts.set(candidate, (cleanCounts.get(candidate) || 0) + 1);
    }
  }

  const targetMap = cleanCounts.size > 0 ? cleanCounts : fallbackCounts;
  let bestPrefix = null;
  let bestCount = 0;

  for (const [prefix, count] of targetMap.entries()) {
    if (count > bestCount) {
      bestPrefix = prefix;
      bestCount = count;
    }
  }

  return bestPrefix;
}

/**
 * Finds a prefix that is verified to have zero matches across the entire dataset.
 * @param {Array<Object>} allProducts
 * @returns {string}
 */
function findGuaranteedNoMatchPrefix(allProducts) {
  const normalizedNames = [];
  for (const product of allProducts) {
    if (product && typeof product.name === "string") {
      const normalized = product.name.trim().toLowerCase();
      if (normalized.length > 0) {
        normalizedNames.push(normalized);
      }
    }
  }

  const candidates = ["zzz", "qxz", "xqz", "vvv", "jjj"];
  for (const candidate of candidates) {
    const hasAnyMatch = normalizedNames.some((name) => name.startsWith(candidate));
    if (!hasAnyMatch) {
      return candidate;
    }
  }

  // Fallback: construct a prefix longer than any product name using 'z' characters.
  let fallback = "zzzz";
  while (normalizedNames.some((name) => name.startsWith(fallback))) {
    fallback += "z";
  }
  return fallback;
}

/**
 * Derives test prefixes directly from actual product names in the dataset.
 * Using the smallest subset guarantees the matching prefixes exist across
 * all larger subsets as well.
 *
 * @param {Array<Object>} allProducts
 * @param {number} smallestSize
 * @returns {Array<{ type: string, prefix: string }>}
 */
function deriveBenchmarkPrefixes(allProducts, smallestSize) {
  const smallestSubset = allProducts.slice(0, smallestSize);

  const shortPrefix = findMostCommonPrefix(smallestSubset, 1);
  const mediumPrefix = findMostCommonPrefix(smallestSubset, 3);
  const longPrefix = findMostCommonPrefix(smallestSubset, 6);
  const noMatchPrefix = findGuaranteedNoMatchPrefix(allProducts);

  const rawCases = [
    { type: "Short (1 char)", prefix: shortPrefix },
    { type: "Medium (3 chars)", prefix: mediumPrefix },
    { type: "Long (6 chars)", prefix: longPrefix },
    { type: "No-match", prefix: noMatchPrefix },
  ];

  // Safely skip any missing or empty prefix instead of crashing.
  return rawCases.filter((item) => {
    if (typeof item.prefix !== "string" || item.prefix.trim().length === 0) {
      console.warn(`[Warning] Skipping missing prefix for category: ${item.type}`);
      return false;
    }
    return true;
  });
}

/**
 * Verifies that Trie search and Linear Search return the exact same set of
 * product IDs (ignoring order, because Trie traversal order differs from array order).
 * Handles duplicate IDs safely by comparing sorted ID lists.
 *
 * @param {Array<Object>} trieResults
 * @param {Array<Object>} linearResults
 * @returns {{ matched: boolean, count: number, reason: string }}
 */
function verifySameProductIds(trieResults, linearResults) {
  if (!Array.isArray(trieResults) || !Array.isArray(linearResults)) {
    return {
      matched: false,
      count: 0,
      reason: "One of the search methods did not return an array.",
    };
  }

  if (trieResults.length !== linearResults.length) {
    return {
      matched: false,
      count: trieResults.length,
      reason: `Result count mismatch (Trie: ${trieResults.length}, Linear: ${linearResults.length}).`,
    };
  }

  const trieIds = trieResults.map((p) => String(p.id)).sort();
  const linearIds = linearResults.map((p) => String(p.id)).sort();

  for (let i = 0; i < trieIds.length; i++) {
    if (trieIds[i] !== linearIds[i]) {
      return {
        matched: false,
        count: trieResults.length,
        reason: `ID mismatch at sorted index ${i} (Trie: ${trieIds[i]}, Linear: ${linearIds[i]}).`,
      };
    }
  }

  return {
    matched: true,
    count: trieResults.length,
    reason: "OK",
  };
}

/**
 * Runs a single search function `iterations` times and returns the elapsed
 * time in milliseconds. A checksum is returned so V8 cannot skip the calls.
 *
 * @param {(prefix: string) => Array<Object>} searchFn
 * @param {string} prefix
 * @param {number} iterations
 * @returns {{ elapsedMs: number, checksum: number }}
 */
function timeSearchBatch(searchFn, prefix, iterations) {
  let checksum = 0;
  const start = performance.now();

  for (let i = 0; i < iterations; i++) {
    // Pass no limit so both algorithms find and return every matching product.
    const matches = searchFn(prefix);
    checksum += matches.length;
  }

  const elapsedMs = performance.now() - start;
  return { elapsedMs, checksum };
}

/**
 * Benchmarks one (dataset size, prefix) pair fairly:
 * 1. Verifies both methods return identical product IDs (outside the timer).
 * 2. Runs warm-up iterations for both methods (outside the timer).
 * 3. Alternates which algorithm runs first across measurement rounds.
 *
 * @param {string} prefix
 * @returns {Object}
 */
function benchmarkSinglePrefix(prefix) {
  // Step 1: Correctness check (not timed).
  const initialTrieResults = searchTrieRaw(prefix);
  const initialLinearResults = searchLinearRaw(prefix);
  const verification = verifySameProductIds(initialTrieResults, initialLinearResults);

  if (!verification.matched) {
    throw new Error(
      `Verification failed for prefix "${prefix}": ${verification.reason}`
    );
  }

  // Step 2: Warm-up runs so V8 compiles/optimizes both code paths before timing.
  let warmupChecksum = 0;
  for (let i = 0; i < WARMUP_ITERATIONS; i++) {
    warmupChecksum += searchTrieRaw(prefix).length;
    warmupChecksum += searchLinearRaw(prefix).length;
  }

  // Step 3: Timed alternating rounds to reduce execution-order bias.
  let trieTotalMs = 0;
  let linearTotalMs = 0;
  let measuredChecksum = 0;

  for (let round = 0; round < MEASUREMENT_ROUNDS; round++) {
    if (round % 2 === 0) {
      const trieBatch = timeSearchBatch(searchTrieRaw, prefix, ITERATIONS_PER_ROUND);
      const linearBatch = timeSearchBatch(searchLinearRaw, prefix, ITERATIONS_PER_ROUND);
      trieTotalMs += trieBatch.elapsedMs;
      linearTotalMs += linearBatch.elapsedMs;
      measuredChecksum += trieBatch.checksum + linearBatch.checksum;
    } else {
      const linearBatch = timeSearchBatch(searchLinearRaw, prefix, ITERATIONS_PER_ROUND);
      const trieBatch = timeSearchBatch(searchTrieRaw, prefix, ITERATIONS_PER_ROUND);
      linearTotalMs += linearBatch.elapsedMs;
      trieTotalMs += trieBatch.elapsedMs;
      measuredChecksum += linearBatch.checksum + trieBatch.checksum;
    }
  }

  // Keep checksums observable in memory so the JS engine cannot optimize loops away.
  if (warmupChecksum < 0 || measuredChecksum < 0) {
    throw new Error("Unexpected negative checksum.");
  }

  const trieAvgMs = trieTotalMs / TOTAL_MEASURED_ITERATIONS;
  const linearAvgMs = linearTotalMs / TOTAL_MEASURED_ITERATIONS;
  const speedupRatio = trieAvgMs > 0 ? linearAvgMs / trieAvgMs : null;

  return {
    matchCount: verification.count,
    idsMatched: verification.matched,
    trieAvgMs,
    linearAvgMs,
    speedupRatio,
  };
}

/**
 * Formats a number in milliseconds cleanly for terminal display.
 * @param {number} value
 * @returns {string}
 */
function formatMs(value) {
  if (typeof value !== "number" || Number.isNaN(value)) {
    return "N/A";
  }
  return value.toFixed(4);
}

/**
 * Formats speedup ratio from measured averages.
 * @param {number|null} ratio
 * @returns {string}
 */
function formatSpeedup(ratio) {
  if (typeof ratio !== "number" || Number.isNaN(ratio) || !Number.isFinite(ratio)) {
    return "N/A";
  }
  return `${ratio.toFixed(2)}x`;
}

/**
 * Prints a clean, fixed-width ASCII table of all benchmark rows.
 * @param {Array<Object>} rows
 */
function printResultsTable(rows) {
  const columns = [
    { key: "datasetSize", label: "Dataset", align: "right" },
    { key: "prefixLabel", label: "Prefix Type & Value", align: "left" },
    { key: "matchCount", label: "Matches", align: "right" },
    { key: "trieAvgStr", label: "Trie Avg (ms)", align: "right" },
    { key: "linearAvgStr", label: "Linear Avg (ms)", align: "right" },
    { key: "speedupStr", label: "Speedup (Lin/Trie)", align: "right" },
    { key: "buildTimeStr", label: "Trie Build (ms)", align: "right" },
  ];

  const displayRows = rows.map((row) => ({
    datasetSize: String(row.datasetSize),
    prefixLabel: `${row.prefixType}: "${row.prefix}"`,
    matchCount: String(row.matchCount),
    trieAvgStr: formatMs(row.trieAvgMs),
    linearAvgStr: formatMs(row.linearAvgMs),
    speedupStr: formatSpeedup(row.speedupRatio),
    buildTimeStr: formatMs(row.trieBuildTimeMs),
  }));

  // Compute column widths from header labels and row contents.
  const widths = {};
  for (const col of columns) {
    widths[col.key] = col.label.length;
    for (const row of displayRows) {
      if (row[col.key].length > widths[col.key]) {
        widths[col.key] = row[col.key].length;
      }
    }
  }

  const formatCell = (text, width, align) =>
    align === "right" ? text.padStart(width) : text.padEnd(width);

  const separator =
    "+-" + columns.map((col) => "-".repeat(widths[col.key])).join("-+-") + "-+";

  const headerLine =
    "| " +
    columns.map((col) => formatCell(col.label, widths[col.key], col.align)).join(" | ") +
    " |";

  console.log(separator);
  console.log(headerLine);
  console.log(separator);

  let previousSize = null;
  for (const row of displayRows) {
    if (previousSize !== null && previousSize !== row.datasetSize) {
      console.log(separator);
    }
    const line =
      "| " +
      columns.map((col) => formatCell(row[col.key], widths[col.key], col.align)).join(" | ") +
      " |";
    console.log(line);
    previousSize = row.datasetSize;
  }

  console.log(separator);
}

/**
 * Generates an objective summary strictly from the recorded benchmark measurements.
 * @param {Array<Object>} rows
 * @returns {Object}
 */
function buildMeasuredSummary(rows) {
  if (rows.length === 0) {
    return {
      totalCases: 0,
      trieFasterCases: 0,
      linearFasterCases: 0,
      equalLatencyCases: 0,
      allIdsVerified: true,
    };
  }

  let trieFasterCases = 0;
  let linearFasterCases = 0;
  let equalLatencyCases = 0;
  let allIdsVerified = true;
  let minSpeedup = Infinity;
  let maxSpeedup = -Infinity;

  for (const row of rows) {
    if (!row.idsMatched) {
      allIdsVerified = false;
    }
    if (row.trieAvgMs < row.linearAvgMs) {
      trieFasterCases++;
    } else if (row.linearAvgMs < row.trieAvgMs) {
      linearFasterCases++;
    } else {
      equalLatencyCases++;
    }

    if (typeof row.speedupRatio === "number" && Number.isFinite(row.speedupRatio)) {
      if (row.speedupRatio < minSpeedup) minSpeedup = row.speedupRatio;
      if (row.speedupRatio > maxSpeedup) maxSpeedup = row.speedupRatio;
    }
  }

  return {
    totalCases: rows.length,
    trieFasterCases,
    linearFasterCases,
    equalLatencyCases,
    allIdsVerified,
    minSpeedupRatio: Number.isFinite(minSpeedup) ? minSpeedup : null,
    maxSpeedupRatio: Number.isFinite(maxSpeedup) ? maxSpeedup : null,
  };
}

/**
 * Main benchmark entry point.
 */
function runBenchmark() {
  console.log("===============================================================");
  console.log(" SearchSmart X - Trie vs Linear Search Benchmark");
  console.log("===============================================================");

  const allProducts = loadProducts(DATASET_PATH);
  const datasetSizes = getValidDatasetSizes(REQUESTED_DATASET_SIZES, allProducts.length);

  if (datasetSizes.length === 0) {
    throw new Error("No valid dataset sizes available to benchmark.");
  }

  const testPrefixes = deriveBenchmarkPrefixes(allProducts, datasetSizes[0]);
  if (testPrefixes.length === 0) {
    throw new Error("No valid prefixes could be derived from the dataset.");
  }

  console.log(`Dataset loaded        : ${allProducts.length} products`);
  console.log(`Dataset sizes tested  : ${datasetSizes.join(", ")}`);
  console.log(
    `Prefixes derived      : ${testPrefixes
      .map((p) => `${p.type}="${p.prefix}"`)
      .join(" | ")}`
  );
  console.log(
    `Warm-up iterations    : ${WARMUP_ITERATIONS} per algorithm per query`
  );
  console.log(
    `Measured iterations   : ${TOTAL_MEASURED_ITERATIONS} per algorithm per query (${MEASUREMENT_ROUNDS} alternating rounds x ${ITERATIONS_PER_ROUND})`
  );
  console.log("Result limit          : None (all matching products returned)");
  console.log("---------------------------------------------------------------\n");

  const benchmarkRows = [];
  const buildMetrics = [];

  for (const size of datasetSizes) {
    const subset = allProducts.slice(0, size);

    // Measure Trie + engine initialization separately from search latency.
    const buildStart = performance.now();
    const indexedCount = initializeSearchEngine(subset);
    const trieBuildTimeMs = performance.now() - buildStart;

    if (indexedCount === 0) {
      console.warn(`[Warning] Subset size ${size} produced 0 indexed products. Skipping.`);
      continue;
    }

    buildMetrics.push({
      datasetSize: size,
      indexedCount,
      trieBuildTimeMs: Number(trieBuildTimeMs.toFixed(4)),
    });

    for (const testCase of testPrefixes) {
      const metrics = benchmarkSinglePrefix(testCase.prefix);

      benchmarkRows.push({
        datasetSize: size,
        indexedCount,
        prefixType: testCase.type,
        prefix: testCase.prefix,
        matchCount: metrics.matchCount,
        idsMatched: metrics.idsMatched,
        trieAvgMs: Number(metrics.trieAvgMs.toFixed(6)),
        linearAvgMs: Number(metrics.linearAvgMs.toFixed(6)),
        speedupRatio:
          metrics.speedupRatio !== null
            ? Number(metrics.speedupRatio.toFixed(2))
            : null,
        trieBuildTimeMs: Number(trieBuildTimeMs.toFixed(4)),
      });
    }
  }

  if (benchmarkRows.length === 0) {
    console.log("No benchmark results were recorded.");
    return;
  }

  printResultsTable(benchmarkRows);

  const summary = buildMeasuredSummary(benchmarkRows);

  console.log("\nMeasured Summary:");
  console.log(`- Total benchmark cases : ${summary.totalCases}`);
  console.log(
    `- ID parity check       : ${
      summary.allIdsVerified
        ? "PASSED (Trie and Linear returned identical product IDs in every case)"
        : "FAILED (mismatch detected)"
    }`
  );
  console.log(
    `- Faster in measured runs: Trie faster in ${summary.trieFasterCases}/${summary.totalCases} cases, Linear faster in ${summary.linearFasterCases}/${summary.totalCases} cases`
  );
  if (summary.minSpeedupRatio !== null && summary.maxSpeedupRatio !== null) {
    console.log(
      `- Observed speedup range : ${summary.minSpeedupRatio.toFixed(2)}x to ${summary.maxSpeedupRatio.toFixed(2)}x (Linear Avg / Trie Avg)`
    );
  }

  const outputPayload = {
    generatedAt: new Date().toISOString(),
    environment: {
      nodeVersion: process.version,
      platform: process.platform,
      arch: process.arch,
    },
    configuration: {
      datasetPath: "backend/data/products.json",
      totalProductsLoaded: allProducts.length,
      datasetSizes,
      warmupIterations: WARMUP_ITERATIONS,
      measurementRounds: MEASUREMENT_ROUNDS,
      iterationsPerRound: ITERATIONS_PER_ROUND,
      totalMeasuredIterations: TOTAL_MEASURED_ITERATIONS,
      resultLimit: null,
      prefixes: testPrefixes,
    },
    buildMetrics,
    results: benchmarkRows,
    summary,
  };

  fs.writeFileSync(RESULTS_PATH, JSON.stringify(outputPayload, null, 2), "utf8");
  console.log(`\nResults saved to: ${path.relative(process.cwd(), RESULTS_PATH)}`);
}

if (require.main === module) {
  try {
    runBenchmark();
  } catch (error) {
    console.error(`[Benchmark Error] ${error.message}`);
    process.exitCode = 1;
  }
}

module.exports = {
  runBenchmark,
  loadProducts,
  getValidDatasetSizes,
  deriveBenchmarkPrefixes,
  verifySameProductIds,
};
