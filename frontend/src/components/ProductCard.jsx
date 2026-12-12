const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

export default function ProductCard({ product }) {
  const isInStock = product.stockQuantity > 0;
  const isLowStock = isInStock && product.stockQuantity <= 10;

  return (
    <article
      className={`product-card ${isInStock ? 'product-card-instock' : 'product-card-outstock'}`}
    >
      <div className="product-card-header">
        <div className="product-tags">
          <span className="tag-category">{product.category}</span>
          <span className="tag-brand">{product.brand}</span>
        </div>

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
          {isInStock ? (isLowStock ? 'Low Stock' : 'In Stock') : 'Out of Stock'}
        </span>
      </div>

      <h3 className="product-title" title={product.name}>
        {product.name}
      </h3>

      <div className="product-price-row">
        <span className="product-price">{currencyFormatter.format(Number(product.price))}</span>
        <span className={`stock-qty ${isInStock ? 'qty-available' : 'qty-empty'}`}>
          {isInStock ? `${product.stockQuantity} units available` : '0 units available'}
        </span>
      </div>

      <div className="product-card-footer">
        <div className="metric-item">
          <span className="metric-label">Popularity</span>
          <span className="metric-value">{product.popularityScore}</span>
        </div>
        <div className="metric-item">
          <span className="metric-label">Searches</span>
          <span className="metric-value">{product.searchFrequency}</span>
        </div>
        <div className="metric-item">
          <span className="metric-label">ID</span>
          <span className="metric-value">#{product.id}</span>
        </div>
      </div>
    </article>
  );
}
