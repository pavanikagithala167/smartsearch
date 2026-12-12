export default function Header({
  activeTab,
  onTabChange,
  healthState,
  onRefreshHealth,
}) {
  const statusClass =
    healthState.status === 'online'
      ? 'status-pill status-online'
      : healthState.status === 'offline'
        ? 'status-pill status-offline'
        : 'status-pill status-checking';

  const statusLabel =
    healthState.status === 'online'
      ? 'Backend Connected'
      : healthState.status === 'offline'
        ? 'Backend Offline'
        : 'Checking Backend...';

  return (
    <header className="app-header">
      <div className="container header-inner">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            SX
          </div>
          <div>
            <h1 className="brand-title">SearchSmart X</h1>
            <p className="brand-subtitle">Inventory-Aware Intelligent Product Search</p>
          </div>
        </div>

        <nav className="header-nav" aria-label="Primary navigation">
          <button
            type="button"
            className={`nav-tab ${activeTab === 'search' ? 'nav-tab-active' : ''}`}
            onClick={() => onTabChange('search')}
          >
            Product Search
          </button>
          <button
            type="button"
            className={`nav-tab ${activeTab === 'inventory' ? 'nav-tab-active' : ''}`}
            onClick={() => onTabChange('inventory')}
          >
            Inventory Management
          </button>
          <button
            type="button"
            className={`nav-tab ${activeTab === 'analytics' ? 'nav-tab-active' : ''}`}
            onClick={() => onTabChange('analytics')}
          >
            Analytics
          </button>
          <button
            type="button"
            className={`nav-tab ${activeTab === 'benchmark' ? 'nav-tab-active' : ''}`}
            onClick={() => onTabChange('benchmark')}
          >
            Benchmark
          </button>
        </nav>

        <div className="header-actions">
          <span className={statusClass}>
            <span className="status-dot" aria-hidden="true" />
            {statusLabel}
          </span>
          <button type="button" className="btn-secondary" onClick={onRefreshHealth}>
            Recheck API
          </button>
        </div>
      </div>
    </header>
  );
}
