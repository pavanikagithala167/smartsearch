import { useEffect, useState } from 'react';

function buildInitialValues(product) {
  if (!product) {
    return {
      name: '',
      brand: '',
      category: '',
      price: '',
      stockQuantity: '',
      popularityScore: '100',
      searchFrequency: '0',
    };
  }

  return {
    name: product.name ?? '',
    brand: product.brand ?? '',
    category: product.category ?? '',
    price: String(product.price ?? ''),
    stockQuantity: String(product.stockQuantity ?? 0),
    popularityScore: String(product.popularityScore ?? 0),
    searchFrequency: String(product.searchFrequency ?? 0),
  };
}

function parseNonNegativeInt(raw) {
  if (typeof raw !== 'string' || !/^\d+$/.test(raw.trim())) {
    return null;
  }
  const num = Number(raw.trim());
  return Number.isSafeInteger(num) && num >= 0 ? num : null;
}

export default function ProductFormModal({
  mode,
  product,
  categories,
  brands,
  isSubmitting,
  serverError,
  onClose,
  onSubmit,
}) {
  const isEdit = mode === 'edit';
  const [values, setValues] = useState(() => buildInitialValues(product));
  const [errors, setErrors] = useState({});
  const [formNotice, setFormNotice] = useState('');

  useEffect(() => {
    setValues(buildInitialValues(product));
    setErrors({});
    setFormNotice('');
  }, [product, mode]);

  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSubmitting, onClose]);

  function handleChange(field, nextValue) {
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    setErrors((prev) => ({ ...prev, [field]: '' }));
    setFormNotice('');
  }

  function validate() {
    const nextErrors = {};

    const cleanName = values.name.trim();
    const cleanBrand = values.brand.trim();
    const cleanCategory = values.category.trim();

    if (!cleanName) nextErrors.name = 'Product name is required.';
    if (!cleanBrand) nextErrors.brand = 'Brand is required.';
    if (!cleanCategory) nextErrors.category = 'Category is required.';

    const rawPrice = values.price.trim();
    const parsedPrice = Number(rawPrice);
    if (!rawPrice || !Number.isFinite(parsedPrice) || parsedPrice < 0) {
      nextErrors.price = 'Price must be a non-negative number (e.g., 49.99).';
    }

    let parsedStock;
    if (!isEdit) {
      parsedStock = parseNonNegativeInt(values.stockQuantity);
      if (parsedStock === null) {
        nextErrors.stockQuantity = 'Stock quantity must be a whole number >= 0.';
      }
    }

    const parsedPopularity = parseNonNegativeInt(values.popularityScore);
    if (parsedPopularity === null) {
      nextErrors.popularityScore = 'Popularity score must be a whole number >= 0.';
    }

    const rawSearchFreq = values.searchFrequency.trim();
    const parsedSearchFreq = rawSearchFreq === '' ? 0 : parseNonNegativeInt(rawSearchFreq);
    if (parsedSearchFreq === null) {
      nextErrors.searchFrequency = 'Search frequency must be a whole number >= 0.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return null;
    }

    if (!isEdit) {
      return {
        name: cleanName,
        brand: cleanBrand,
        category: cleanCategory,
        price: parsedPrice,
        stockQuantity: parsedStock,
        popularityScore: parsedPopularity,
        searchFrequency: parsedSearchFreq,
      };
    }

    // Build PATCH payload with only changed fields and NEVER include stockQuantity
    const updates = {};
    if (cleanName !== product.name) updates.name = cleanName;
    if (cleanBrand !== product.brand) updates.brand = cleanBrand;
    if (cleanCategory !== product.category) updates.category = cleanCategory;
    if (parsedPrice !== Number(product.price)) updates.price = parsedPrice;
    if (parsedPopularity !== product.popularityScore) {
      updates.popularityScore = parsedPopularity;
    }
    if (parsedSearchFreq !== product.searchFrequency) {
      updates.searchFrequency = parsedSearchFreq;
    }

    if (Object.keys(updates).length === 0) {
      setFormNotice('Make at least one change before saving.');
      return null;
    }

    return updates;
  }

  function handleSubmit(event) {
    event.preventDefault();
    const payload = validate();
    if (!payload) return;
    onSubmit(payload);
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
    >
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <h3 id="product-modal-title">
              {isEdit ? `Edit Product #${product.id}` : 'Add New Product'}
            </h3>
            <p className="modal-subtitle">
              {isEdit
                ? 'Update product metadata via PATCH /api/products/:id'
                : 'Create a new product in SQLite via POST /api/products'}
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

          {formNotice && (
            <div className="alert-banner alert-warning" role="status">
              {formNotice}
            </div>
          )}

          <div className="form-group">
            <label htmlFor="prod-name">Product Name *</label>
            <input
              id="prod-name"
              type="text"
              value={values.name}
              placeholder="e.g., Wireless Mouse Pro"
              onChange={(event) => handleChange('name', event.target.value)}
            />
            {errors.name && <span className="field-error">{errors.name}</span>}
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label htmlFor="prod-brand">Brand *</label>
              <input
                id="prod-brand"
                type="text"
                list="brand-suggestions"
                value={values.brand}
                placeholder="e.g., Logitech"
                onChange={(event) => handleChange('brand', event.target.value)}
              />
              <datalist id="brand-suggestions">
                {brands.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
              {errors.brand && <span className="field-error">{errors.brand}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="prod-category">Category *</label>
              <input
                id="prod-category"
                type="text"
                list="category-suggestions"
                value={values.category}
                placeholder="e.g., Accessories"
                onChange={(event) => handleChange('category', event.target.value)}
              />
              <datalist id="category-suggestions">
                {categories.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
              {errors.category && <span className="field-error">{errors.category}</span>}
            </div>
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label htmlFor="prod-price">Price (USD) *</label>
              <input
                id="prod-price"
                type="number"
                step="0.01"
                min="0"
                value={values.price}
                placeholder="e.g., 49.99"
                onChange={(event) => handleChange('price', event.target.value)}
              />
              {errors.price && <span className="field-error">{errors.price}</span>}
            </div>

            {!isEdit ? (
              <div className="form-group">
                <label htmlFor="prod-stock">Initial Stock Quantity *</label>
                <input
                  id="prod-stock"
                  type="number"
                  step="1"
                  min="0"
                  value={values.stockQuantity}
                  placeholder="e.g., 25"
                  onChange={(event) => handleChange('stockQuantity', event.target.value)}
                />
                {errors.stockQuantity && (
                  <span className="field-error">{errors.stockQuantity}</span>
                )}
              </div>
            ) : (
              <div className="form-group">
                <label>Current Stock Quantity</label>
                <input
                  type="text"
                  value={`${product.stockQuantity} units (use Update Stock)`}
                  disabled
                  className="input-readonly"
                />
              </div>
            )}
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label htmlFor="prod-popularity">Popularity Score *</label>
              <input
                id="prod-popularity"
                type="number"
                step="1"
                min="0"
                value={values.popularityScore}
                onChange={(event) => handleChange('popularityScore', event.target.value)}
              />
              {errors.popularityScore && (
                <span className="field-error">{errors.popularityScore}</span>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="prod-freq">Search Frequency</label>
              <input
                id="prod-freq"
                type="number"
                step="1"
                min="0"
                value={values.searchFrequency}
                onChange={(event) => handleChange('searchFrequency', event.target.value)}
              />
              {errors.searchFrequency && (
                <span className="field-error">{errors.searchFrequency}</span>
              )}
            </div>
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
              {isSubmitting
                ? isEdit
                  ? 'Saving Changes...'
                  : 'Creating Product...'
                : isEdit
                  ? 'Save Details'
                  : 'Create Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
