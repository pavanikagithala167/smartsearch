import ProductCard from './ProductCard';
import { SEARCH_MODES } from './SearchBar';

export default function ProductGrid({
  products,
  activeQuery,
  searchMode,
  isLoading,
  errorMessage,
  elapsedMs,
  hasSearched,
  onRetry,
  onQuickSearch,
}) {
  const modeLabel =
    SEARCH_MODES.find((item) => item.id === searchMode)?.label || 'Ranked Search';

  if (isLoading) {
    return (
      <section className="results-section" aria-live="polite">
        <div className="results-bar">
          <span className="results-summary">
            Searching for <strong>&ldquo;{activeQuery}&rdquo;</strong> using{' '}
            <strong>{modeLabel}</strong>...
          </span>
        </div>

        <div className="product-grid">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="skeleton-card" aria-hidden="true">
              <div className="skeleton-line skeleton-short" />
              <div className="skeleton-line skeleton-title" />
              <div className="skeleton-line skeleton-medium" />
              <div className="skeleton-line skeleton-footer" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (errorMessage) {
    return (
      <section className="state-card state-error" role="alert">
        <h3>Search Request Failed</h3>
        <p>{errorMessage}</p>
        <p className="state-hint">
          Make sure the Express backend is running on port 5000 and seeded with products.
        </p>
        <button type="button" className="btn-primary" onClick={onRetry}>
          Retry Search
        </button>
      </section>
    );
  }

  if (!hasSearched) {
    return (
      <section className="state-card state-idle">
        <h3>Start Typing to Search Products</h3>
        <p>
          Enter a product name or brand prefix above to see live autocomplete suggestions, or click
          one of the quick examples below to inspect Ranked, Trie, and Linear Search results.
        </p>
        <div className="idle-actions">
          {['Apple', 'iPhone', 'Samsung', 'Adidas'].map((sample) => (
            <button
              key={sample}
              type="button"
              className="btn-secondary"
              onClick={() => onQuickSearch(sample)}
            >
              Search &ldquo;{sample}&rdquo;
            </button>
          ))}
        </div>
      </section>
    );
  }

  if (products.length === 0) {
    return (
      <section className="state-card state-empty">
        <h3>No Matching Products Found</h3>
        <p>
          No products matched the prefix <strong>&ldquo;{activeQuery}&rdquo;</strong> in{' '}
          {modeLabel}. Try a different product name or brand prefix (such as <code>Apple</code>,{' '}
          <code>Samsung</code>, or <code>Nike</code>).
        </p>
      </section>
    );
  }

  const inStockCount = products.filter((item) => item.stockQuantity > 0).length;
  const outOfStockCount = products.length - inStockCount;

  return (
    <section className="results-section" aria-live="polite">
      <div className="results-bar">
        <div className="results-summary">
          Showing <strong>{products.length}</strong> product{products.length === 1 ? '' : 's'} for{' '}
          <strong>&ldquo;{activeQuery}&rdquo;</strong> via{' '}
          <span className="mode-badge">{modeLabel}</span>
          {elapsedMs !== null && <span className="timing-chip">{elapsedMs.toFixed(1)} ms</span>}
        </div>

        <div className="stock-tally">
          <span className="tally-in">{inStockCount} In Stock</span>
          <span className="tally-out">{outOfStockCount} Out of Stock</span>
        </div>
      </div>

      <div className="product-grid">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
}
