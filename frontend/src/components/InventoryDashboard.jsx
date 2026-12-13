import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createProduct,
  getProducts,
  updateProduct,
  updateProductStock,
} from '../services/api';
import ProductFormModal from './ProductFormModal';
import StockUpdateModal from './StockUpdateModal';

const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

export default function InventoryDashboard() {
  const [products, setProducts] = useState([]);
  const [knownCategories, setKnownCategories] = useState([]);
  const [knownBrands, setKnownBrands] = useState([]);

  const [categoryFilter, setCategoryFilter] = useState('');
  const [brandFilter, setBrandFilter] = useState('');
  const [searchText, setSearchText] = useState('');

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', text: string }

  const [formModalState, setFormModalState] = useState(null); // { mode: 'add' | 'edit', product: object | null }
  const [stockModalProduct, setStockModalProduct] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');

  const abortRef = useRef(null);

  const fetchInventory = useCallback(async (category, brand) => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setLoadError('');

    try {
      const response = await getProducts(
        { category, brand },
        { signal: controller.signal }
      );
      const list = Array.isArray(response.data) ? response.data : [];
      setProducts(list);

      // Keep full dropdown options populated from unfiltered loads or merge newly observed values
      setKnownCategories((prev) => {
        const merged = new Set(prev);
        for (const item of list) {
          if (item.category) merged.add(item.category);
        }
        return Array.from(merged).sort((a, b) => a.localeCompare(b));
      });

      setKnownBrands((prev) => {
        const merged = new Set(prev);
        for (const item of list) {
          if (item.brand) merged.add(item.brand);
        }
        return Array.from(merged).sort((a, b) => a.localeCompare(b));
      });
    } catch (error) {
      if (error.name === 'AbortError') {
        return;
      }
      setProducts([]);
      setLoadError(error.message || 'Failed to load inventory products.');
    } finally {
      if (abortRef.current === controller) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchInventory(categoryFilter, brandFilter);
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, [categoryFilter, brandFilter, fetchInventory]);

  const filteredProducts = useMemo(() => {
    const clean = searchText.trim().toLowerCase();
    if (!clean) {
      return products;
    }

    return products.filter((item) => {
      return (
        String(item.id).includes(clean) ||
        item.name.toLowerCase().includes(clean) ||
        item.brand.toLowerCase().includes(clean) ||
        item.category.toLowerCase().includes(clean)
      );
    });
  }, [products, searchText]);

  const totalCount = filteredProducts.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(page, totalPages);

  useEffect(() => {
    if (page !== safePage) {
      setPage(safePage);
    }
  }, [page, safePage]);

  const paginatedProducts = useMemo(() => {
    const startIndex = (safePage - 1) * pageSize;
    return filteredProducts.slice(startIndex, startIndex + pageSize);
  }, [filteredProducts, safePage, pageSize]);

  const inStockCount = useMemo(
    () => filteredProducts.filter((item) => item.stockQuantity > 0).length,
    [filteredProducts]
  );
  const outOfStockCount = totalCount - inStockCount;

  function handleResetFilters() {
    setCategoryFilter('');
    setBrandFilter('');
    setSearchText('');
    setPage(1);
  }

  async function handleFormSubmit(payload) {
    if (!formModalState) return;
    setIsSubmitting(true);
    setModalError('');

    try {
      if (formModalState.mode === 'add') {
        const res = await createProduct(payload);
        const created = res.data;
        setFeedback({
          type: 'success',
          text: `Added product "${created.name}" (#${created.id}) with ${created.stockQuantity} units in stock.`,
        });
      } else {
        const res = await updateProduct(formModalState.product.id, payload);
        const updated = res.data;
        setFeedback({
          type: 'success',
          text: `Updated product #${updated.id} ("${updated.name}").`,
        });
      }

      setFormModalState(null);
      await fetchInventory(categoryFilter, brandFilter);
    } catch (error) {
      setModalError(error.message || 'Failed to save product.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleStockSubmit(productId, stockQuantity) {
    setIsSubmitting(true);
    setModalError('');

    try {
      const res = await updateProductStock(productId, stockQuantity);
      const updated = res.data;
      setFeedback({
        type: 'success',
        text: `Updated stock for "${updated.name}" (#${updated.id}) to ${updated.stockQuantity} units.`,
      });
      setStockModalProduct(null);
      await fetchInventory(categoryFilter, brandFilter);
    } catch (error) {
      setModalError(error.message || 'Failed to update stock quantity.');
    } finally {
      setIsSubmitting(false);
    }
  }

  const startRow = totalCount === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endRow = Math.min(safePage * pageSize, totalCount);
  const hasActiveFilters = Boolean(categoryFilter || brandFilter || searchText.trim());

  return (
    <main className="container main-content">
      <section className="inventory-header-card">
        <div className="inventory-title-row">
          <div>
            <span className="badge">SQLite Inventory &amp; Index Sync</span>
            <h2 className="panel-title">Inventory Management</h2>
            <p className="panel-subtitle">
              Manage the product catalog, filter by category or brand, create items, edit metadata,
              and update stock quantities with automatic search index synchronization.
            </p>
          </div>

          <div className="inventory-top-actions">
            <button
              type="button"
              className="btn-secondary"
              disabled={isLoading}
              onClick={() => fetchInventory(categoryFilter, brandFilter)}
            >
              Refresh
            </button>
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                setModalError('');
                setFormModalState({ mode: 'add', product: null });
              }}
            >
              + Add Product
            </button>
          </div>
        </div>

        <div className="inventory-stats">
          <div className="stat-box">
            <span className="stat-label">Matching Products</span>
            <span className="stat-value">{totalCount.toLocaleString()}</span>
          </div>
          <div className="stat-box stat-box-in">
            <span className="stat-label">In Stock</span>
            <span className="stat-value">{inStockCount.toLocaleString()}</span>
          </div>
          <div className="stat-box stat-box-out">
            <span className="stat-label">Out of Stock</span>
            <span className="stat-value">{outOfStockCount.toLocaleString()}</span>
          </div>
        </div>
      </section>

      {feedback && (
        <div
          className={`alert-banner ${
            feedback.type === 'success' ? 'alert-success' : 'alert-error'
          }`}
          role="status"
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            className="alert-dismiss"
            aria-label="Dismiss message"
            onClick={() => setFeedback(null)}
          >
            ×
          </button>
        </div>
      )}

      <section className="inventory-controls-card">
        <div className="filters-grid">
          <div className="filter-group filter-search">
            <label htmlFor="inv-search">Quick Search (Name, Brand, Category, or ID)</label>
            <input
              id="inv-search"
              type="text"
              value={searchText}
              placeholder="Filter current catalog..."
              onChange={(event) => {
                setSearchText(event.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="filter-group">
            <label htmlFor="inv-category">Category Filter</label>
            <select
              id="inv-category"
              value={categoryFilter}
              onChange={(event) => {
                setCategoryFilter(event.target.value);
                setPage(1);
              }}
            >
              <option value="">All Categories</option>
              {knownCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-group">
            <label htmlFor="inv-brand">Brand Filter</label>
            <select
              id="inv-brand"
              value={brandFilter}
              onChange={(event) => {
                setBrandFilter(event.target.value);
                setPage(1);
              }}
            >
              <option value="">All Brands</option>
              {knownBrands.map((brand) => (
                <option key={brand} value={brand}>
                  {brand}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-group filter-pagesize">
            <label htmlFor="inv-pagesize">Rows / Page</label>
            <select
              id="inv-pagesize"
              value={pageSize}
              onChange={(event) => {
                setPageSize(Number(event.target.value));
                setPage(1);
              }}
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>

          {hasActiveFilters && (
            <div className="filter-reset-wrap">
              <button type="button" className="btn-secondary" onClick={handleResetFilters}>
                Reset Filters
              </button>
            </div>
          )}
        </div>
      </section>

      {isLoading ? (
        <section className="table-card state-card" aria-live="polite">
          <h3>Loading Inventory...</h3>
          <p>Fetching products from GET /api/products.</p>
        </section>
      ) : loadError ? (
        <section className="state-card state-error" role="alert">
          <h3>Could Not Load Inventory</h3>
          <p>{loadError}</p>
          <p className="state-hint">
            Ensure the Express backend is running on port 5000 and seeded with products.
          </p>
          <button
            type="button"
            className="btn-primary"
            onClick={() => fetchInventory(categoryFilter, brandFilter)}
          >
            Retry
          </button>
        </section>
      ) : totalCount === 0 ? (
        <section className="state-card state-empty">
          <h3>No Products Found</h3>
          <p>
            No products matched your current filter criteria. Try clearing your filters or adding a
            new product.
          </p>
          {hasActiveFilters && (
            <div className="idle-actions">
              <button type="button" className="btn-secondary" onClick={handleResetFilters}>
                Clear Filters
              </button>
            </div>
          )}
        </section>
      ) : (
        <section className="table-card">
          <div className="table-responsive">
            <table className="inventory-table">
              <thead>
                <tr>
                  <th>Product ID</th>
                  <th>Product Name</th>
                  <th>Brand</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th>Stock Quantity</th>
                  <th>Availability</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedProducts.map((product) => {
                  const isInStock = product.stockQuantity > 0;
                  const isLowStock = isInStock && product.stockQuantity <= 10;

                  return (
                    <tr
                      key={product.id}
                      className={isInStock ? '' : 'table-row-outstock'}
                    >
                      <td className="cell-id">#{product.id}</td>
                      <td className="cell-name" title={product.name}>
                        {product.name}
                      </td>
                      <td>
                        <span className="tag-brand">{product.brand}</span>
                      </td>
                      <td>
                        <span className="tag-category">{product.category}</span>
                      </td>
                      <td className="cell-price">
                        {currencyFormatter.format(Number(product.price))}
                      </td>
                      <td className="cell-stock">
                        <strong>{product.stockQuantity}</strong>
                      </td>
                      <td>
                        <span
                          className={`availability-badge ${
                            isInStock
                              ? isLowStock
                                ? 'badge-low-stock'
                                : 'badge-in-stock'
                              : 'badge-out-of-stock'
                          }`}
                        >
                          <span className="stock-dot" aria-hidden="true" />
                          {isInStock
                            ? isLowStock
                              ? 'Low Stock'
                              : 'In Stock'
                            : 'Out of Stock'}
                        </span>
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="btn-table"
                            onClick={() => {
                              setModalError('');
                              setFormModalState({ mode: 'edit', product });
                            }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn-table btn-table-stock"
                            onClick={() => {
                              setModalError('');
                              setStockModalProduct(product);
                            }}
                          >
                            Stock
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="pagination-bar">
            <span className="pagination-info">
              Showing <strong>{startRow.toLocaleString()}</strong>&ndash;
              <strong>{endRow.toLocaleString()}</strong> of{' '}
              <strong>{totalCount.toLocaleString()}</strong> products
            </span>

            <div className="pagination-controls">
              <button
                type="button"
                className="btn-secondary"
                disabled={safePage <= 1}
                onClick={() => setPage(1)}
              >
                First
              </button>
              <button
                type="button"
                className="btn-secondary"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Prev
              </button>
              <span className="page-indicator">
                Page <strong>{safePage}</strong> of <strong>{totalPages}</strong>
              </span>
              <button
                type="button"
                className="btn-secondary"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </button>
              <button
                type="button"
                className="btn-secondary"
                disabled={safePage >= totalPages}
                onClick={() => setPage(totalPages)}
              >
                Last
              </button>
            </div>
          </div>
        </section>
      )}

      {formModalState && (
        <ProductFormModal
          mode={formModalState.mode}
          product={formModalState.product}
          categories={knownCategories}
          brands={knownBrands}
          isSubmitting={isSubmitting}
          serverError={modalError}
          onClose={() => setFormModalState(null)}
          onSubmit={handleFormSubmit}
        />
      )}

      {stockModalProduct && (
        <StockUpdateModal
          product={stockModalProduct}
          isSubmitting={isSubmitting}
          serverError={modalError}
          onClose={() => setStockModalProduct(null)}
          onSubmit={handleStockSubmit}
        />
      )}
    </main>
  );
}
