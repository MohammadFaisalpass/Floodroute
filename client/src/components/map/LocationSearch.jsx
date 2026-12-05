import { useEffect, useRef, useState } from 'react';
import { Loader2, MapPin, Search, X } from 'lucide-react';
import { searchPlaces } from '../../lib/api.js';

/**
 * Debounced Bangladesh-wide location search with autocomplete dropdown.
 * Supports English and Bangla place names, landmarks, neighbourhoods, and districts.
 */
export default function LocationSearch({
  value = '',
  onChangeText,
  onSelect,
  placeholder = 'Search Agrabad, Dhanmondi, Sylhet…',
  ariaLabel = 'Search location in Bangladesh',
  className = '',
}) {
  const [query, setQuery] = useState(value);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState([]);
  const [error, setError] = useState('');
  const [searched, setSearched] = useState(false);
  const wrapRef = useRef(null);
  const skipNextFetchRef = useRef(false);

  useEffect(() => {
    setQuery(value);
  }, [value]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (skipNextFetchRef.current) {
      skipNextFetchRef.current = false;
      return undefined;
    }

    const clean = query.trim();
    if (clean.length < 2) {
      setResults([]);
      setSearched(false);
      setError('');
      setLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const data = await searchPlaces(clean, controller.signal);
        setResults(data.results ?? []);
        setSearched(true);
        setOpen(true);
      } catch (err) {
        if (err?.name === 'AbortError') return;
        setError(err.message || 'Location search unavailable.');
        setResults([]);
        setSearched(true);
        setOpen(true);
      } finally {
        setLoading(false);
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const handleSelect = (item) => {
    skipNextFetchRef.current = true;
    setQuery(item.name);
    onChangeText?.(item.name);
    setOpen(false);
    onSelect?.(item);
  };

  const handleClear = () => {
    setQuery('');
    onChangeText?.('');
    setResults([]);
    setSearched(false);
    setOpen(false);
  };

  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            onChangeText?.(e.target.value);
          }}
          onFocus={() => {
            if (results.length > 0 || searched) setOpen(true);
          }}
          placeholder={placeholder}
          aria-label={ariaLabel}
          aria-expanded={open}
          role="combobox"
          aria-autocomplete="list"
          className="h-9 w-full rounded-lg border border-border bg-card pl-8 pr-8 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
        />
        <div className="absolute right-2 top-2 flex items-center gap-1">
          {loading && <Loader2 className="h-4 w-4 animate-spin text-primary" aria-label="Searching" />}
          {!loading && query && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear search"
              className="rounded p-0.5 text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 right-0 z-50 mt-1 max-h-64 overflow-y-auto rounded-xl border border-border bg-popover p-1 text-xs text-popover-foreground shadow-2xl"
        >
          {error && <p className="px-3 py-2 text-red-400">{error}</p>}
          {!error && searched && results.length === 0 && !loading && (
            <p className="px-3 py-2 text-muted-foreground">
              No matching place found in Bangladesh. Try another area or click directly on the map.
            </p>
          )}
          {results.map((item) => (
            <button
              key={item.id}
              type="button"
              role="option"
              onClick={() => handleSelect(item)}
              className="flex w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-secondary"
            >
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-foreground">{item.name}</p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {item.type} · {item.lat.toFixed(4)}, {item.lng.toFixed(4)}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
