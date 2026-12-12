function resolveApiBaseUrl(rawUrl) {
  const trimmed = typeof rawUrl === 'string' ? rawUrl.trim().replace(/\/+$/, '') : '';
  if (!trimmed) {
    return '/api';
  }
  return /\/api$/i.test(trimmed) ? trimmed : `${trimmed}/api`;
}

const API_BASE_URL = resolveApiBaseUrl(import.meta.env.VITE_API_BASE_URL);

/**
 * Sends an HTTP request to the SearchSmart X backend and parses JSON responses.
 * Throws a readable Error when the server returns an error status or { success: false }.
 */
async function request(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`;
  const headers = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...options.headers,
  };

  const response = await fetch(url, {
    ...options,
    headers,
  });

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    throw new Error(`Unexpected response from server (HTTP ${response.status})`);
  }

  if (!response.ok || (payload && payload.success === false)) {
    throw new Error(payload?.message || `Request failed with status ${response.status}`);
  }

  return payload;
}

/**
 * Checks whether the Express backend is running.
 * GET /api/health -> { success: true, message: string }
 */
export function checkHealth() {
  return request('/health');
}

/**
 * Searches products by name or brand prefix.
 * mode: 'ranked' (/search) | 'trie' (/search/trie) | 'linear' (/search/linear)
 */
export function searchProducts(prefix, limit, mode = 'ranked', options = {}) {
  const params = new URLSearchParams({ prefix });
  if (limit !== undefined && limit !== null) {
    params.set('limit', String(limit));
  }

  const routeMap = {
    ranked: '/search',
    trie: '/search/trie',
    linear: '/search/linear',
  };
  const route = routeMap[mode] || '/search';

  return request(`${route}?${params.toString()}`, options);
}

/**
 * Lists products with optional category and brand filters.
 * GET /api/products?category=...&brand=...
 */
export function getProducts({ category, brand } = {}, options = {}) {
  const params = new URLSearchParams();
  if (category && category.trim()) {
    params.set('category', category.trim());
  }
  if (brand && brand.trim()) {
    params.set('brand', brand.trim());
  }

  const query = params.toString();
  return request(query ? `/products?${query}` : '/products', options);
}

/**
 * Creates a new product in SQLite and syncs the backend search index.
 * POST /api/products
 */
export function createProduct(productData) {
  return request('/products', {
    method: 'POST',
    body: JSON.stringify(productData),
  });
}

/**
 * Updates product detail fields (excluding stockQuantity).
 * PATCH /api/products/:id
 */
export function updateProduct(id, updates) {
  return request(`/products/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });
}

/**
 * Updates only a product's stockQuantity.
 * PATCH /api/products/:id/stock
 */
export function updateProductStock(id, stockQuantity) {
  return request(`/products/${id}/stock`, {
    method: 'PATCH',
    body: JSON.stringify({ stockQuantity }),
  });
}

/**
 * Fetches real-time SQLite product, stock, category, and brand analytics.
 * GET /api/analytics
 */
export function getAnalytics(options = {}) {
  return request('/analytics', options);
}

/**
 * Fetches saved Trie vs. Linear Search benchmark metrics.
 * GET /api/benchmark
 */
export function getBenchmark(options = {}) {
  return request('/benchmark', options);
}
