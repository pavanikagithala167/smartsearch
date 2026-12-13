import { useCallback, useEffect, useRef, useState } from 'react';
import { searchProducts } from '../services/api';
import SearchBar from './SearchBar';
import ProductGrid from './ProductGrid';

export default function SearchDashboard() {
  const [query, setQuery] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [searchMode, setSearchMode] = useState('ranked');
  const [limit, setLimit] = useState(24);

  const [suggestions, setSuggestions] = useState([]);
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [suggestError, setSuggestError] = useState('');

  const [results, setResults] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [elapsedMs, setElapsedMs] = useState(null);
  const [hasSearched, setHasSearched] = useState(false);

  const searchAbortRef = useRef(null);

  const executeSearch = useCallback(async (rawPrefix, modeToUse, limitToUse) => {
    const cleanPrefix = rawPrefix.trimStart();
    if (!cleanPrefix.trim()) {
      setResults([]);
      setActiveQuery('');
      setHasSearched(false);
      setErrorMessage('');
      setElapsedMs(null);
      return;
    }

    if (searchAbortRef.current) {
      searchAbortRef.current.abort();
    }
    const controller = new AbortController();
    searchAbortRef.current = controller;

    setIsLoading(true);
    setErrorMessage('');
    setHasSearched(true);
    setActiveQuery(cleanPrefix.trim());

    const startTime = performance.now();
    try {
      const response = await searchProducts(cleanPrefix, limitToUse, modeToUse, {
        signal: controller.signal,
      });
      setResults(Array.isArray(response.data) ? response.data : []);
      setElapsedMs(performance.now() - startTime);
    } catch (error) {
      if (error.name === 'AbortError') {
        return;
      }
      setResults([]);
      setElapsedMs(null);
      setErrorMessage(error.message || 'Unable to fetch search results.');
    } finally {
      if (searchAbortRef.current === controller) {
        setIsLoading(false);
      }
    }
  }, []);

  // Debounced autocomplete suggestions while typing
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setSuggestions([]);
      setSuggestError('');
      setIsSuggesting(false);
      return;
    }

    const controller = new AbortController();
    const timerId = setTimeout(async () => {
      setIsSuggesting(true);
      setSuggestError('');

      try {
        const response = await searchProducts(query.trimStart(), 8, searchMode, {
          signal: controller.signal,
        });
        setSuggestions(Array.isArray(response.data) ? response.data : []);
      } catch (error) {
        if (error.name === 'AbortError') {
          return;
        }
        setSuggestions([]);
        setSuggestError(error.message || 'Failed to load suggestions.');
      } finally {
        if (!controller.signal.aborted) {
          setIsSuggesting(false);
        }
      }
    }, 250);

    return () => {
      clearTimeout(timerId);
      controller.abort();
    };
  }, [query, searchMode]);

  // Cancel any pending full search on unmount
  useEffect(() => {
    return () => {
      if (searchAbortRef.current) {
        searchAbortRef.current.abort();
      }
    };
  }, []);

  function handleModeChange(nextMode) {
    setSearchMode(nextMode);
    if (activeQuery) {
      executeSearch(activeQuery, nextMode, limit);
    }
  }

  function handleLimitChange(nextLimit) {
    setLimit(nextLimit);
    if (activeQuery) {
      executeSearch(activeQuery, searchMode, nextLimit);
    }
  }

  function handleSelectSuggestion(product) {
    setQuery(product.name);
    executeSearch(product.name, searchMode, limit);
  }

  function handleClear() {
    if (searchAbortRef.current) {
      searchAbortRef.current.abort();
    }
    setQuery('');
    setActiveQuery('');
    setSuggestions([]);
    setSuggestError('');
    setResults([]);
    setErrorMessage('');
    setElapsedMs(null);
    setHasSearched(false);
    setIsLoading(false);
  }

  return (
    <main className="container main-content">
      <SearchBar
        query={query}
        onQueryChange={setQuery}
        searchMode={searchMode}
        onModeChange={handleModeChange}
        limit={limit}
        onLimitChange={handleLimitChange}
        suggestions={suggestions}
        isSuggesting={isSuggesting}
        suggestError={suggestError}
        onSearchSubmit={(value) => executeSearch(value, searchMode, limit)}
        onSelectSuggestion={handleSelectSuggestion}
        onClear={handleClear}
      />

      <ProductGrid
        products={results}
        activeQuery={activeQuery}
        searchMode={searchMode}
        isLoading={isLoading}
        errorMessage={errorMessage}
        elapsedMs={elapsedMs}
        hasSearched={hasSearched}
        onRetry={() => executeSearch(activeQuery || query, searchMode, limit)}
        onQuickSearch={(sample) => {
          setQuery(sample);
          executeSearch(sample, searchMode, limit);
        }}
      />
    </main>
  );
}
