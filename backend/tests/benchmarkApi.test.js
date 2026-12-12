const { describe, it, before, after, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const app = require('../src/app');
const benchmarkService = require('../src/services/benchmarkService');

async function requestJson(baseUrl, urlPath) {
  const response = await fetch(`${baseUrl}${urlPath}`);
  const json = await response.json();
  return { status: response.status, body: json };
}

describe('Benchmark API integration (GET /api/benchmark)', () => {
  let server;
  let baseUrl;
  let originalEnvPath;
  const tempFilesToClean = [];

  before(async () => {
    originalEnvPath = process.env.BENCHMARK_RESULTS_PATH;
    delete process.env.BENCHMARK_RESULTS_PATH;

    server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  afterEach(() => {
    if (originalEnvPath === undefined) {
      delete process.env.BENCHMARK_RESULTS_PATH;
    } else {
      process.env.BENCHMARK_RESULTS_PATH = originalEnvPath;
    }
  });

  after(() => {
    for (const filePath of tempFilesToClean) {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
    if (server) {
      server.close();
    }
  });

  it('returns HTTP 200 with the actual saved benchmark JSON from results.json', async () => {
    const savedFileContent = JSON.parse(
      fs.readFileSync(benchmarkService.DEFAULT_RESULTS_PATH, 'utf8')
    );

    const res = await requestJson(baseUrl, '/api/benchmark');

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.deepEqual(res.body.data, savedFileContent);
  });

  it('returns the expected benchmark result structure and metrics', async () => {
    const res = await requestJson(baseUrl, '/api/benchmark');

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);

    const { data } = res.body;
    assert.equal(typeof data.generatedAt, 'string');
    assert.equal(typeof data.environment, 'object');
    assert.equal(typeof data.configuration, 'object');
    assert.ok(Array.isArray(data.configuration.datasetSizes));
    assert.ok(Array.isArray(data.configuration.prefixes));
    assert.ok(Array.isArray(data.buildMetrics));
    assert.ok(Array.isArray(data.results));
    assert.equal(data.results.length, 20);
    assert.equal(typeof data.summary, 'object');
    assert.equal(data.summary.totalCases, 20);
    assert.equal(data.summary.allIdsVerified, true);

    const firstRow = data.results[0];
    assert.equal(typeof firstRow.datasetSize, 'number');
    assert.equal(typeof firstRow.prefixType, 'string');
    assert.equal(typeof firstRow.prefix, 'string');
    assert.equal(typeof firstRow.matchCount, 'number');
    assert.equal(typeof firstRow.idsMatched, 'boolean');
    assert.equal(typeof firstRow.trieAvgMs, 'number');
    assert.equal(typeof firstRow.linearAvgMs, 'number');
    assert.equal(typeof firstRow.speedupRatio, 'number');
    assert.equal(typeof firstRow.trieBuildTimeMs, 'number');
  });

  it('does not load or execute benchmark.js when GET /api/benchmark is requested', async () => {
    const benchmarkScriptPath = path.resolve(
      __dirname,
      '..',
      'benchmarks',
      'benchmark.js'
    );
    const statBefore = fs.statSync(benchmarkService.DEFAULT_RESULTS_PATH);

    const res = await requestJson(baseUrl, '/api/benchmark');
    const statAfter = fs.statSync(benchmarkService.DEFAULT_RESULTS_PATH);

    assert.equal(res.status, 200);
    assert.equal(require.cache[benchmarkScriptPath], undefined);
    assert.equal(statAfter.mtimeMs, statBefore.mtimeMs);
  });

  it('handles a missing benchmark results file gracefully with HTTP 404', async () => {
    const missingPath = path.join(
      os.tmpdir(),
      `searchsmart-missing-results-${Date.now()}.json`
    );
    process.env.BENCHMARK_RESULTS_PATH = missingPath;

    const res = await requestJson(baseUrl, '/api/benchmark');

    assert.equal(res.status, 404);
    assert.equal(res.body.success, false);
    assert.match(res.body.message, /not found/i);
  });

  it('handles invalid JSON in the benchmark results file gracefully with HTTP 500', async () => {
    const invalidJsonPath = path.join(
      os.tmpdir(),
      `searchsmart-invalid-results-${Date.now()}.json`
    );
    fs.writeFileSync(invalidJsonPath, '{ invalid json content', 'utf8');
    tempFilesToClean.push(invalidJsonPath);

    process.env.BENCHMARK_RESULTS_PATH = invalidJsonPath;

    const res = await requestJson(baseUrl, '/api/benchmark');

    assert.equal(res.status, 500);
    assert.equal(res.body.success, false);
    assert.match(res.body.message, /invalid json/i);
  });

  it('handles valid JSON with an invalid benchmark structure gracefully with HTTP 500', async () => {
    const malformedStructurePath = path.join(
      os.tmpdir(),
      `searchsmart-malformed-results-${Date.now()}.json`
    );
    fs.writeFileSync(malformedStructurePath, JSON.stringify({ hello: 'world' }), 'utf8');
    tempFilesToClean.push(malformedStructurePath);

    process.env.BENCHMARK_RESULTS_PATH = malformedStructurePath;

    const res = await requestJson(baseUrl, '/api/benchmark');

    assert.equal(res.status, 500);
    assert.equal(res.body.success, false);
    assert.match(res.body.message, /invalid structure/i);
  });
});
