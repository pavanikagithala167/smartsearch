import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getBenchmark } from '../services/api';

function formatMs(value, digits = 4) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '0 ms';
  return `${num.toFixed(digits)} ms`;
}

function formatDateTime(isoString) {
  if (!isoString) return 'Unknown';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleString();
}

function LatencyTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const row = payload[0]?.payload;
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-title">
        {row?.prefix ? `Prefix "${row.prefix}" (${row.prefixType})` : `Dataset Size: ${Number(label).toLocaleString()}`}
      </div>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="chart-tooltip-value">
          <span style={{ color: entry.color, fontWeight: 700 }}>{entry.name}:</span>{' '}
          <strong>{formatMs(entry.value, 5)}</strong>
        </div>
      ))}
      {row && row.matchCount !== undefined && (
        <div className="chart-tooltip-meta">
          Matches: {row.matchCount.toLocaleString()} • Speedup: {Number(row.speedupRatio).toFixed(2)}x
        </div>
      )}
    </div>
  );
}

function BuildTimeTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-title">
        {Number(label).toLocaleString()} Products
      </div>
      <div className="chart-tooltip-value">
        Trie Build Time: <strong>{formatMs(payload[0].value, 3)}</strong>
      </div>
    </div>
  );
}

export default function BenchmarkDashboard() {
  const [benchmark, setBenchmark] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const [selectedDatasetSize, setSelectedDatasetSize] = useState(null);
  const [selectedPrefix, setSelectedPrefix] = useState('');
  const [tableDatasetFilter, setTableDatasetFilter] = useState('all');
  const [tablePrefixFilter, setTablePrefixFilter] = useState('all');

  const abortRef = useRef(null);

  const fetchBenchmark = useCallback(async ({ silent = false } = {}) => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    if (silent) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setErrorMessage('');

    try {
      const response = await getBenchmark({ signal: controller.signal });
      const data = response.data || null;
      setBenchmark(data);

      const sizes = Array.isArray(data?.configuration?.datasetSizes)
        ? data.configuration.datasetSizes
        : [];
      if (sizes.length > 0) {
        setSelectedDatasetSize((prev) =>
          prev && sizes.includes(prev) ? prev : sizes[sizes.length - 1]
        );
      }

      const prefixes = Array.isArray(data?.configuration?.prefixes)
        ? data.configuration.prefixes
        : [];
      if (prefixes.length > 0) {
        setSelectedPrefix((prev) => {
          if (prev && prefixes.some((p) => p.prefix === prev)) return prev;
          const preferred = prefixes.find((p) => p.prefix === 'iphone') || prefixes[0];
          return preferred.prefix;
        });
      }
    } catch (error) {
      if (error.name === 'AbortError') {
        return;
      }
      setErrorMessage(error.message || 'Failed to load benchmark data.');
    } finally {
      if (abortRef.current === controller) {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchBenchmark();
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, [fetchBenchmark]);

  const datasetSizes = useMemo(
    () =>
      Array.isArray(benchmark?.configuration?.datasetSizes)
        ? benchmark.configuration.datasetSizes
        : [],
    [benchmark]
  );

  const prefixes = useMemo(
    () =>
      Array.isArray(benchmark?.configuration?.prefixes)
        ? benchmark.configuration.prefixes
        : [],
    [benchmark]
  );

  const results = useMemo(
    () => (Array.isArray(benchmark?.results) ? benchmark.results : []),
    [benchmark]
  );

  const buildMetrics = useMemo(
    () => (Array.isArray(benchmark?.buildMetrics) ? benchmark.buildMetrics : []),
    [benchmark]
  );

  const sizeComparisonData = useMemo(() => {
    if (!selectedDatasetSize) return [];
    return results
      .filter((row) => row.datasetSize === selectedDatasetSize)
      .map((row) => ({
        ...row,
        label: `"${row.prefix}" (${row.prefixType})`,
      }));
  }, [results, selectedDatasetSize]);

  const scalingSeriesData = useMemo(() => {
    if (!selectedPrefix) return [];
    return results
      .filter((row) => row.prefix === selectedPrefix)
      .sort((a, b) => a.datasetSize - b.datasetSize);
  }, [results, selectedPrefix]);

  const filteredTableRows = useMemo(() => {
    return results.filter((row) => {
      if (
        tableDatasetFilter !== 'all' &&
        row.datasetSize !== Number(tableDatasetFilter)
      ) {
        return false;
      }
      if (tablePrefixFilter !== 'all' && row.prefix !== tablePrefixFilter) {
        return false;
      }
      return true;
    });
  }, [results, tableDatasetFilter, tablePrefixFilter]);

  if (isLoading) {
    return (
      <main className="container main-content">
        <section className="analytics-header-card">
          <span className="badge">Trie vs. Linear Search Performance</span>
          <h2 className="panel-title">Algorithm Benchmark Dashboard</h2>
          <p className="panel-subtitle">Loading benchmark measurements from GET /api/benchmark...</p>
        </section>

        <div className="analytics-kpi-grid" aria-live="polite">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="skeleton-card" aria-hidden="true">
              <div className="skeleton-line skeleton-short" />
              <div className="skeleton-line skeleton-title" />
            </div>
          ))}
        </div>
      </main>
    );
  }

  if (errorMessage) {
    return (
      <main className="container main-content">
        <section className="state-card state-error" role="alert">
          <h3>Could Not Load Benchmark Results</h3>
          <p>{errorMessage}</p>
          <p className="state-hint">
            Ensure the backend is running on port 5000 and{' '}
            <code>backend/benchmarks/results.json</code> exists.
          </p>
          <button
            type="button"
            className="btn-primary"
            onClick={() => fetchBenchmark()}
          >
            Retry
          </button>
        </section>
      </main>
    );
  }

  if (!benchmark || results.length === 0) {
    return (
      <main className="container main-content">
        <section className="state-card state-empty">
          <h3>No Benchmark Results Found</h3>
          <p>
            Run <code>node benchmarks/benchmark.js</code> inside <code>backend/</code> to generate
            benchmark measurements, then click Refresh.
          </p>
          <div className="idle-actions">
            <button
              type="button"
              className="btn-primary"
              onClick={() => fetchBenchmark()}
            >
              Refresh Benchmark
            </button>
          </div>
        </section>
      </main>
    );
  }

  const { generatedAt, environment, configuration, summary } = benchmark;

  return (
    <main className="container main-content">
      <section className="analytics-header-card">
        <div className="inventory-title-row">
          <div>
            <span className="badge">Trie vs. Linear Search Performance</span>
            <h2 className="panel-title">Algorithm Benchmark Dashboard</h2>
            <p className="panel-subtitle">
              Measured query latency, speedup ratios, result parity, and Trie build times loaded
              from <code>GET /api/benchmark</code>.
            </p>
          </div>

          <div className="inventory-top-actions">
            <button
              type="button"
              className="btn-secondary"
              disabled={isRefreshing}
              onClick={() => fetchBenchmark({ silent: true })}
            >
              {isRefreshing ? 'Refreshing...' : 'Refresh Benchmark'}
            </button>
          </div>
        </div>

        <div className="benchmark-meta-strip">
          <span>
            <strong>Generated:</strong> {formatDateTime(generatedAt)}
          </span>
          {environment && (
            <span>
              <strong>Runtime:</strong> Node {environment.nodeVersion} ({environment.platform}{' '}
              {environment.arch})
            </span>
          )}
          {configuration && (
            <span>
              <strong>Methodology:</strong> {configuration.warmupIterations} warmup +{' '}
              {configuration.totalMeasuredIterations} measured runs/case (up to{' '}
              {Number(configuration.totalProductsLoaded).toLocaleString()} products)
            </span>
          )}
        </div>

        <div className="analytics-kpi-grid">
          <div className="kpi-card kpi-card-in">
            <span className="kpi-label">Trie Faster Cases</span>
            <span className="kpi-value">
              {summary?.trieFasterCases ?? 0} / {summary?.totalCases ?? results.length}
            </span>
            <span className="kpi-subtext">Cases where Trie outperformed Linear Search</span>
          </div>

          <div className="kpi-card kpi-card-accent">
            <span className="kpi-label">Linear Faster Cases</span>
            <span className="kpi-value">
              {summary?.linearFasterCases ?? 0} / {summary?.totalCases ?? results.length}
            </span>
            <span className="kpi-subtext">
              Small-dataset or broad 1-char scan cases ({summary?.equalLatencyCases ?? 0} ties)
            </span>
          </div>

          <div className="kpi-card">
            <span className="kpi-label">Peak Trie Speedup</span>
            <span className="kpi-value">
              {Number(summary?.maxSpeedupRatio ?? 0).toLocaleString()}x
            </span>
            <span className="kpi-subtext">
              Min speedup ratio: {Number(summary?.minSpeedupRatio ?? 0).toFixed(2)}x
            </span>
          </div>

          <div className="kpi-card kpi-card-in">
            <span className="kpi-label">Result ID Parity</span>
            <span className="kpi-value">
              {summary?.allIdsVerified ? '100% Matched' : 'Check Parity'}
            </span>
            <span className="kpi-subtext">
              All {summary?.totalCases ?? results.length} test cases verified identical IDs
            </span>
          </div>
        </div>
      </section>

      <section className="analytics-charts-grid">
        <article className="chart-card">
          <div className="chart-card-header">
            <div>
              <h3>Trie vs. Linear Search by Prefix</h3>
              <p>
                Average query latency (ms, lower is faster) at{' '}
                {Number(selectedDatasetSize).toLocaleString()} products
              </p>
            </div>

            <div className="limit-control">
              <label htmlFor="bench-size-select">Dataset</label>
              <select
                id="bench-size-select"
                value={selectedDatasetSize || ''}
                onChange={(event) => setSelectedDatasetSize(Number(event.target.value))}
              >
                {datasetSizes.map((size) => (
                  <option key={size} value={size}>
                    {size.toLocaleString()} items
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="chart-body">
            <ResponsiveContainer width="100%" height={310}>
              <BarChart
                data={sizeComparisonData}
                margin={{ top: 10, right: 16, left: 4, bottom: 24 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="prefixType"
                  tick={{ fontSize: 12, fill: '#475569' }}
                  interval={0}
                  angle={-10}
                  textAnchor="end"
                  height={48}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: '#475569' }}
                  unit=" ms"
                />
                <Tooltip content={<LatencyTooltip />} />
                <Legend verticalAlign="bottom" height={32} />
                <Bar dataKey="trieAvgMs" name="Trie Avg (ms)" fill="#2563eb" radius={[5, 5, 0, 0]} />
                <Bar
                  dataKey="linearAvgMs"
                  name="Linear Avg (ms)"
                  fill="#f59e0b"
                  radius={[5, 5, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>

        <article className="chart-card">
          <div className="chart-card-header">
            <div>
              <h3>Scaling Latency Across Dataset Sizes</h3>
              <p>Execution time growth from 100 to 10,000 products for prefix &ldquo;{selectedPrefix}&rdquo;</p>
            </div>

            <div className="limit-control">
              <label htmlFor="bench-prefix-select">Prefix</label>
              <select
                id="bench-prefix-select"
                value={selectedPrefix}
                onChange={(event) => setSelectedPrefix(event.target.value)}
              >
                {prefixes.map((item) => (
                  <option key={item.prefix} value={item.prefix}>
                    &ldquo;{item.prefix}&rdquo; ({item.type})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="chart-body">
            <ResponsiveContainer width="100%" height={310}>
              <LineChart
                data={scalingSeriesData}
                margin={{ top: 10, right: 20, left: 4, bottom: 16 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="datasetSize"
                  tickFormatter={(val) => Number(val).toLocaleString()}
                  tick={{ fontSize: 12, fill: '#475569' }}
                />
                <YAxis tick={{ fontSize: 12, fill: '#475569' }} unit=" ms" />
                <Tooltip content={<LatencyTooltip />} />
                <Legend verticalAlign="bottom" height={32} />
                <Line
                  type="monotone"
                  dataKey="trieAvgMs"
                  name="Trie Avg (ms)"
                  stroke="#2563eb"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                  activeDot={{ r: 6 }}
                />
                <Line
                  type="monotone"
                  dataKey="linearAvgMs"
                  name="Linear Avg (ms)"
                  stroke="#f59e0b"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </article>
      </section>

      {buildMetrics.length > 0 && (
        <section className="chart-card">
          <div className="chart-card-header">
            <div>
              <h3>Trie Index Build Time by Dataset Size</h3>
              <p>One-time startup construction cost (O(N * L)) measured in milliseconds</p>
            </div>
          </div>

          <div className="chart-body">
            <ResponsiveContainer width="100%" height={260}>
              <BarChart
                data={buildMetrics}
                margin={{ top: 10, right: 20, left: 4, bottom: 12 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="datasetSize"
                  tickFormatter={(val) => `${Number(val).toLocaleString()} items`}
                  tick={{ fontSize: 12, fill: '#475569' }}
                />
                <YAxis tick={{ fontSize: 12, fill: '#475569' }} unit=" ms" />
                <Tooltip content={<BuildTimeTooltip />} />
                <Bar
                  dataKey="trieBuildTimeMs"
                  name="Trie Build Time (ms)"
                  fill="#0ea5e9"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      <section className="table-card">
        <div className="benchmark-table-header">
          <div>
            <h3>Detailed Benchmark Comparison ({filteredTableRows.length} Cases)</h3>
            <p>
              All measurements directly from <code>GET /api/benchmark</code>
            </p>
          </div>

          <div className="benchmark-table-filters">
            <div className="limit-control">
              <label htmlFor="table-size-filter">Dataset</label>
              <select
                id="table-size-filter"
                value={tableDatasetFilter}
                onChange={(event) => setTableDatasetFilter(event.target.value)}
              >
                <option value="all">All Sizes</option>
                {datasetSizes.map((size) => (
                  <option key={size} value={size}>
                    {size.toLocaleString()}
                  </option>
                ))}
              </select>
            </div>

            <div className="limit-control">
              <label htmlFor="table-prefix-filter">Prefix</label>
              <select
                id="table-prefix-filter"
                value={tablePrefixFilter}
                onChange={(event) => setTablePrefixFilter(event.target.value)}
              >
                <option value="all">All Prefixes</option>
                {prefixes.map((item) => (
                  <option key={item.prefix} value={item.prefix}>
                    &ldquo;{item.prefix}&rdquo; ({item.type})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="table-responsive">
          <table className="inventory-table">
            <thead>
              <tr>
                <th>Dataset Size</th>
                <th>Prefix</th>
                <th>Matches</th>
                <th>Trie Avg (ms)</th>
                <th>Linear Avg (ms)</th>
                <th>Speedup (Linear / Trie)</th>
                <th>Trie Build (ms)</th>
                <th>IDs Parity</th>
              </tr>
            </thead>
            <tbody>
              {filteredTableRows.map((row) => {
                const trieFaster = Number(row.speedupRatio) >= 1;
                return (
                  <tr key={`${row.datasetSize}-${row.prefix}`}>
                    <td className="cell-stock">
                      <strong>{Number(row.datasetSize).toLocaleString()}</strong>
                    </td>
                    <td>
                      <code>{row.prefix}</code>{' '}
                      <span className="tag-category">{row.prefixType}</span>
                    </td>
                    <td className="cell-stock">{Number(row.matchCount).toLocaleString()}</td>
                    <td className="cell-price">{formatMs(row.trieAvgMs, 5)}</td>
                    <td className="cell-price">{formatMs(row.linearAvgMs, 5)}</td>
                    <td>
                      <span
                        className={`availability-badge ${
                          trieFaster ? 'badge-in-stock' : 'badge-low-stock'
                        }`}
                      >
                        {Number(row.speedupRatio).toFixed(2)}x{' '}
                        {trieFaster ? '(Trie faster)' : '(Linear faster)'}
                      </span>
                    </td>
                    <td className="cell-price">{formatMs(row.trieBuildTimeMs, 2)}</td>
                    <td>
                      <span
                        className={`availability-badge ${
                          row.idsMatched ? 'badge-in-stock' : 'badge-out-of-stock'
                        }`}
                      >
                        {row.idsMatched ? 'Matched' : 'Mismatch'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
