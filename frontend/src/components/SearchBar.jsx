import { useEffect, useRef, useState } from 'react';

export const SEARCH_MODES = [
  {
    id: 'ranked',
    label: 'Ranked Search',
    hint: 'Trie prefix lookup + stock-first, popularity & frequency ranking',
  },
  {
    id: 'trie',
    label: 'Trie Search',
    hint: 'Raw unranked Trie prefix traversal',
  },
  {
    id: 'linear',
    label: 'Linear Search',
    hint: 'Raw unranked sequential scan across products',
  },
];

const QUICK_PREFIXES = ['Apple', 'iPhone', 'Samsung', 'Adidas', 'Sony', 'Laptop'];

function highlightPrefix(text, prefix) {
  const cleanPrefix = prefix.trim();
  if (!cleanPrefix || !text) {
    return text;
  }

  const lowerText = text.toLowerCase();
  const lowerPrefix = cleanPrefix.toLowerCase();
  const matchIndex = lowerText.indexOf(lowerPrefix);

  if (matchIndex === -1) {
    return text;
  }

  const before = text.slice(0, matchIndex);
  const match = text.slice(matchIndex, matchIndex + cleanPrefix.length);
  const after = text.slice(matchIndex + cleanPrefix.length);

  return (
    <>
      {before}
      <mark className="match-highlight">{match}</mark>
      {after}
    </>
  );
}

export default function SearchBar({
  query,
  onQueryChange,
  searchMode,
  onModeChange,
  limit,
  onLimitChange,
  suggestions,
  isSuggesting,
  suggestError,
  onSearchSubmit,
  onSelectSuggestion,
  onClear,
}) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef(null);

  useEffect(() => {
    setActiveIndex(-1);
  }, [suggestions, query]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const hasTypedQuery = query.trim().length > 0;
  const showDropdown = dropdownOpen && hasTypedQuery;
  const currentModeInfo = SEARCH_MODES.find((item) => item.id === searchMode) || SEARCH_MODES[0];

  function handleFormSubmit(event) {
    event.preventDefault();
    setDropdownOpen(false);
    onSearchSubmit(query);
  }

  function handleKeyDown(event) {
    if (!showDropdown || suggestions.length === 0) {
      if (event.key === 'Escape') {
        setDropdownOpen(false);
      }
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (event.key === 'Enter' && activeIndex >= 0) {
      event.preventDefault();
      const chosen = suggestions[activeIndex];
      setDropdownOpen(false);
      onSelectSuggestion(chosen);
    } else if (event.key === 'Escape') {
      setDropdownOpen(false);
    }
  }

  return (
    <section className="search-panel">
      <div className="search-panel-top">
        <div>
          <span className="badge">Smart Product Discovery</span>
          <h2 className="panel-title">Search 10,000+ Products Instantly</h2>
          <p className="panel-subtitle">
            Type a product name or brand prefix to preview live autocomplete suggestions and compare{' '}
            <strong>Ranked</strong>, <strong>Trie</strong>, and <strong>Linear</strong> search modes.
          </p>
        </div>
      </div>

      <div className="mode-toolbar" role="tablist" aria-label="Search algorithm mode">
        <div className="mode-pills">
          {SEARCH_MODES.map((mode) => {
            const isActive = mode.id === searchMode;
            return (
              <button
                key={mode.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`mode-pill ${isActive ? 'mode-pill-active' : ''}`}
                onClick={() => onModeChange(mode.id)}
              >
                {mode.label}
              </button>
            );
          })}
        </div>

        <div className="limit-control">
          <label htmlFor="result-limit">Max results</label>
          <select
            id="result-limit"
            value={limit}
            onChange={(event) => onLimitChange(Number(event.target.value))}
          >
            <option value={12}>12</option>
            <option value={24}>24</option>
            <option value={48}>48</option>
            <option value={100}>100</option>
          </select>
        </div>
      </div>

      <p className="mode-hint">{currentModeInfo.hint}</p>

      <div className="search-box-wrapper" ref={containerRef}>
        <form className="search-form" onSubmit={handleFormSubmit} role="search">
          <div className="search-input-group">
            <span className="search-icon" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </span>

            <input
              type="text"
              className="search-input"
              value={query}
              placeholder="Search by product name or brand (e.g., iPhone, Apple, Adidas, Track Pants)..."
              aria-label="Search products by name or brand"
              aria-autocomplete="list"
              aria-expanded={showDropdown}
              onFocus={() => setDropdownOpen(true)}
              onKeyDown={handleKeyDown}
              onChange={(event) => {
                onQueryChange(event.target.value);
                setDropdownOpen(true);
              }}
            />

            {hasTypedQuery && (
              <button
                type="button"
                className="clear-btn"
                aria-label="Clear search"
                onClick={() => {
                  onClear();
                  setDropdownOpen(false);
                }}
              >
                ×
              </button>
            )}
          </div>

          <button type="submit" className="btn-primary" disabled={!hasTypedQuery}>
            Search
          </button>
        </form>

        {showDropdown && (
          <div className="autocomplete-dropdown" role="listbox" aria-label="Autocomplete suggestions">
            {isSuggesting && (
              <div className="autocomplete-status">Loading suggestions...</div>
            )}

            {!isSuggesting && suggestError && (
              <div className="autocomplete-status autocomplete-error">{suggestError}</div>
            )}

            {!isSuggesting && !suggestError && suggestions.length === 0 && (
              <div className="autocomplete-status">
                No prefix suggestions found for &ldquo;{query.trim()}&rdquo;
              </div>
            )}

            {!isSuggesting &&
              !suggestError &&
              suggestions.map((product, index) => {
                const inStock = product.stockQuantity > 0;
                return (
                  <button
                    key={product.id}
                    type="button"
                    role="option"
                    aria-selected={index === activeIndex}
                    className={`autocomplete-item ${
                      index === activeIndex ? 'autocomplete-item-active' : ''
                    }`}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => {
                      setDropdownOpen(false);
                      onSelectSuggestion(product);
                    }}
                  >
                    <div className="autocomplete-main">
                      <span className="autocomplete-name">
                        {highlightPrefix(product.name, query)}
                      </span>
                      <span className="autocomplete-meta">
                        {highlightPrefix(product.brand, query)} • {product.category}
                      </span>
                    </div>

                    <div className="autocomplete-right">
                      <span className="autocomplete-price">${Number(product.price).toFixed(2)}</span>
                      <span
                        className={`mini-stock ${
                          inStock ? 'mini-stock-in' : 'mini-stock-out'
                        }`}
                      >
                        {inStock ? `${product.stockQuantity} in stock` : 'Out of stock'}
                      </span>
                    </div>
                  </button>
                );
              })}
          </div>
        )}
      </div>

      <div className="quick-prefixes">
        <span className="quick-label">Try prefix:</span>
        {QUICK_PREFIXES.map((sample) => (
          <button
            key={sample}
            type="button"
            className="quick-chip"
            onClick={() => {
              onQueryChange(sample);
              setDropdownOpen(false);
              onSearchSubmit(sample);
            }}
          >
            {sample}
          </button>
        ))}
      </div>
    </section>
  );
}
