import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getAnalytics } from '../services/api';

const STOCK_COLORS = ['#16a34a', '#dc2626'];
const CATEGORY_COLORS = [
  '#2563eb',
  '#0ea5e9',
  '#6366f1',
  '#14b8a6',
  '#f59e0b',
  '#ec4899',
  '#8b5cf6',
];

function formatPercent(part, total) {
  if (!total) return '0.0%';
  return `${((part / total) * 100).toFixed(1)}%`;
}

function CustomTooltip({ active, payload, label, totalProducts }) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const entry = payload[0];
  const itemName = label || entry.name || entry.payload?.category || entry.payload?.brand;
  const count = Number(entry.value) || 0;

  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-title">{itemName}</div>
      <div className="chart-tooltip-value">
        <strong>{count.toLocaleString()}</strong> products ({formatPercent(count, totalProducts)})
      </div>
    </div>
  );
}

export default function AnalyticsDashboard() {
  const [analytics, setAnalytics] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [brandLimit, setBrandLimit] = useState(10);

  const abortRef = useRef(null);

  const fetchAnalytics = useCallback(async () => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setErrorMessage('');

    try {
      const response = await getAnalytics({ signal: controller.signal });
      setAnalytics(response.data || null);
    } catch (error) {
      if (error.name === 'AbortError') {
        return;
      }
      setAnalytics(null);
      setErrorMessage(error.message || 'Failed to load analytics data.');
    } finally {
      if (abortRef.current === controller) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchAnalytics();
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, [fetchAnalytics]);

  const stockChartData = useMemo(() => {
    if (!analytics) return [];
    return [
      { name: 'In Stock', value: analytics.inStockProducts || 0 },
      { name: 'Out of Stock', value: analytics.outOfStockProducts || 0 },
    ];
  }, [analytics]);

  const categoryCounts = useMemo(
    () => (Array.isArray(analytics?.categoryCounts) ? analytics.categoryCounts : []),
    [analytics]
  );

  const brandCounts = useMemo(
    () => (Array.isArray(analytics?.brandCounts) ? analytics.brandCounts : []),
    [analytics]
  );

  const visibleBrands = useMemo(() => {
    if (brandLimit <= 0) return brandCounts;
    return brandCounts.slice(0, brandLimit);
  }, [brandCounts, brandLimit]);

  if (isLoading) {
    return (
      <main className="container main-content">
        <section className="analytics-header-card">
          <span className="badge">Real-Time SQLite Aggregations</span>
          <h2 className="panel-title">Inventory &amp; Catalog Analytics</h2>
          <p className="panel-subtitle">Loading live metrics from GET /api/analytics...</p>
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
          <h3>Could Not Load Analytics</h3>
          <p>{errorMessage}</p>
          <p className="state-hint">
            Ensure the Express backend is running on port 5000 and SQLite is accessible.
          </p>
          <button type="button" className="btn-primary" onClick={fetchAnalytics}>
            Retry
          </button>
        </section>
      </main>
    );
  }

  if (!analytics || analytics.totalProducts === 0) {
    return (
      <main className="container main-content">
        <section className="state-card state-empty">
          <h3>No Analytics Data Available</h3>
          <p>
            The database currently reports <strong>0</strong> products. Seed the backend database (
            <code>npm.cmd run seed</code>) or add products in Inventory Management, then refresh.
          </p>
          <div className="idle-actions">
            <button type="button" className="btn-primary" onClick={fetchAnalytics}>
              Refresh Analytics
            </button>
          </div>
        </section>
      </main>
    );
  }

  const { totalProducts, inStockProducts, outOfStockProducts } = analytics;
  const brandChartHeight = Math.max(300, visibleBrands.length * 34);

  return (
    <main className="container main-content">
      <section className="analytics-header-card">
        <div className="inventory-title-row">
          <div>
            <span className="badge">Real-Time SQLite Aggregations</span>
            <h2 className="panel-title">Inventory &amp; Catalog Analytics</h2>
            <p className="panel-subtitle">
              Live product distribution, stock availability, categories, and brands aggregated
              directly from SQLite via <code>GET /api/analytics</code>.
            </p>
          </div>

          <div className="inventory-top-actions">
            <button type="button" className="btn-secondary" onClick={fetchAnalytics}>
              Refresh Analytics
            </button>
          </div>
        </div>

        <div className="analytics-kpi-grid">
          <div className="kpi-card">
            <span className="kpi-label">Total Products</span>
            <span className="kpi-value">{totalProducts.toLocaleString()}</span>
            <span className="kpi-subtext">Indexed in SQLite catalog</span>
          </div>

          <div className="kpi-card kpi-card-in">
            <span className="kpi-label">In Stock Products</span>
            <span className="kpi-value">{inStockProducts.toLocaleString()}</span>
            <span className="kpi-subtext">
              {formatPercent(inStockProducts, totalProducts)} of catalog available
            </span>
          </div>

          <div className="kpi-card kpi-card-out">
            <span className="kpi-label">Out of Stock Products</span>
            <span className="kpi-value">{outOfStockProducts.toLocaleString()}</span>
            <span className="kpi-subtext">
              {formatPercent(outOfStockProducts, totalProducts)} currently at 0 units
            </span>
          </div>

          <div className="kpi-card kpi-card-accent">
            <span className="kpi-label">Catalog Diversity</span>
            <span className="kpi-value">{categoryCounts.length}</span>
            <span className="kpi-subtext">
              Categories across {brandCounts.length} brand{brandCounts.length === 1 ? '' : 's'}
            </span>
          </div>
        </div>
      </section>

      <section className="analytics-charts-grid">
        <article className="chart-card">
          <div className="chart-card-header">
            <div>
              <h3>Stock Availability Breakdown</h3>
              <p>Comparison of in-stock vs. out-of-stock products</p>
            </div>
          </div>

          <div className="chart-body">
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={stockChartData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={68}
                  outerRadius={104}
                  paddingAngle={3}
                >
                  {stockChartData.map((entry, index) => (
                    <Cell
                      key={entry.name}
                      fill={STOCK_COLORS[index % STOCK_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip totalProducts={totalProducts} />} />
                <Legend verticalAlign="bottom" height={36} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </article>

        <article className="chart-card">
          <div className="chart-card-header">
            <div>
              <h3>Products by Category</h3>
              <p>Total product count across all {categoryCounts.length} categories</p>
            </div>
          </div>

          {categoryCounts.length === 0 ? (
            <p className="chart-empty">No category counts returned.</p>
          ) : (
            <div className="chart-body">
              <ResponsiveContainer width="100%" height={300}>
                <BarChart
                  data={categoryCounts}
                  margin={{ top: 10, right: 16, left: 0, bottom: 24 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="category"
                    tick={{ fontSize: 12, fill: '#475569' }}
                    interval={0}
                    angle={-15}
                    textAnchor="end"
                    height={54}
                  />
                  <YAxis tick={{ fontSize: 12, fill: '#475569' }} />
                  <Tooltip content={<CustomTooltip totalProducts={totalProducts} />} />
                  <Bar dataKey="count" name="Products" radius={[6, 6, 0, 0]}>
                    {categoryCounts.map((entry, index) => (
                      <Cell
                        key={entry.category}
                        fill={CATEGORY_COLORS[index % CATEGORY_COLORS.length]}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </article>
      </section>

      <section className="chart-card">
        <div className="chart-card-header">
          <div>
            <h3>Brand Distribution</h3>
            <p>
              Showing {visibleBrands.length} of {brandCounts.length} brands ordered by product count
            </p>
          </div>

          {brandCounts.length > 10 && (
            <div className="limit-control">
              <label htmlFor="brand-limit-select">Show brands</label>
              <select
                id="brand-limit-select"
                value={brandLimit}
                onChange={(event) => setBrandLimit(Number(event.target.value))}
              >
                <option value={10}>Top 10</option>
                <option value={20}>Top 20</option>
                <option value={0}>All ({brandCounts.length})</option>
              </select>
            </div>
          )}
        </div>

        {brandCounts.length === 0 ? (
          <p className="chart-empty">No brand counts returned.</p>
        ) : (
          <div className="chart-body">
            <ResponsiveContainer width="100%" height={brandChartHeight}>
              <BarChart
                data={visibleBrands}
                layout="vertical"
                margin={{ top: 8, right: 24, left: 20, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis
                  type="category"
                  dataKey="brand"
                  width={120}
                  tick={{ fontSize: 12, fill: '#0f172a' }}
                />
                <Tooltip content={<CustomTooltip totalProducts={totalProducts} />} />
                <Bar dataKey="count" name="Products" fill="#2563eb" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <section className="analytics-tables-grid">
        <article className="breakdown-card">
          <h3>Category Breakdown</h3>
          <div className="table-responsive">
            <table className="breakdown-table">
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Products</th>
                  <th>Share</th>
                </tr>
              </thead>
              <tbody>
                {categoryCounts.map((item) => (
                  <tr key={item.category}>
                    <td>{item.category}</td>
                    <td>{item.count.toLocaleString()}</td>
                    <td>{formatPercent(item.count, totalProducts)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>

        <article className="breakdown-card">
          <h3>Brand Breakdown ({brandCounts.length} Total)</h3>
          <div className="table-responsive breakdown-scroll">
            <table className="breakdown-table">
              <thead>
                <tr>
                  <th>Brand</th>
                  <th>Products</th>
                  <th>Share</th>
                </tr>
              </thead>
              <tbody>
                {brandCounts.map((item) => (
                  <tr key={item.brand}>
                    <td>{item.brand}</td>
                    <td>{item.count.toLocaleString()}</td>
                    <td>{formatPercent(item.count, totalProducts)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      </section>
    </main>
  );
}
