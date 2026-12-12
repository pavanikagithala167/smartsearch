import { useEffect, useState } from 'react';

export default function StockUpdateModal({
  product,
  isSubmitting,
  serverError,
  onClose,
  onSubmit,
}) {
  const [stockInput, setStockInput] = useState(() => String(product?.stockQuantity ?? 0));
  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    setStockInput(String(product?.stockQuantity ?? 0));
    setValidationError('');
  }, [product]);

  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSubmitting, onClose]);

  if (!product) return null;

  function adjustStock(delta) {
    const current = /^\d+$/.test(stockInput.trim())
      ? Number(stockInput.trim())
      : product.stockQuantity;
    const next = Math.max(0, current + delta);
    setStockInput(String(next));
    setValidationError('');
  }

  function handleSubmit(event) {
    event.preventDefault();
    const trimmed = stockInput.trim();
    if (!/^\d+$/.test(trimmed)) {
      setValidationError('Stock quantity must be a whole number >= 0.');
      return;
    }

    const parsed = Number(trimmed);
    if (!Number.isSafeInteger(parsed) || parsed < 0) {
      setValidationError('Stock quantity must be a whole number >= 0.');
      return;
    }

    onSubmit(product.id, parsed);
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stock-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
    >
      <div className="modal-card modal-card-sm">
        <div className="modal-header">
          <div>
            <h3 id="stock-modal-title">Update Stock Quantity</h3>
            <p className="modal-subtitle">
              Updates stock via <code>PATCH /api/products/{product.id}/stock</code>
            </p>
          </div>
          <button
            type="button"
            className="modal-close"
            aria-label="Close modal"
            disabled={isSubmitting}
            onClick={onClose}
          >
            ×
          </button>
        </div>

        <form className="modal-form" onSubmit={handleSubmit} noValidate>
          {serverError && (
            <div className="alert-banner alert-error" role="alert">
              {serverError}
            </div>
          )}

          <div className="stock-product-summary">
            <div className="stock-summary-name">{product.name}</div>
            <div className="stock-summary-meta">
              ID #{product.id} • {product.brand} • {product.category}
            </div>
            <div className="stock-summary-current">
              Current Stock: <strong>{product.stockQuantity}</strong> units
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="stock-qty-input">New Stock Quantity *</label>
            <input
              id="stock-qty-input"
              type="number"
              step="1"
              min="0"
              value={stockInput}
              onChange={(event) => {
                setStockInput(event.target.value);
                setValidationError('');
              }}
            />
            {validationError && <span className="field-error">{validationError}</span>}
          </div>

          <div className="quick-adjust-row">
            <button
              type="button"
              className="quick-chip"
              onClick={() => {
                setStockInput('0');
                setValidationError('');
              }}
            >
              Set 0 (Out of Stock)
            </button>
            <button type="button" className="quick-chip" onClick={() => adjustStock(-1)}>
              -1
            </button>
            <button type="button" className="quick-chip" onClick={() => adjustStock(10)}>
              +10
            </button>
            <button type="button" className="quick-chip" onClick={() => adjustStock(50)}>
              +50
            </button>
          </div>

          <div className="modal-actions">
            <button
              type="button"
              className="btn-secondary"
              disabled={isSubmitting}
              onClick={onClose}
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={isSubmitting}>
              {isSubmitting ? 'Updating Stock...' : 'Update Stock'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
