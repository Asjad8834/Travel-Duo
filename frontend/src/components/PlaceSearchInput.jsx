import { useEffect, useRef, useState } from 'react';
import { Search, Plus, Loader2, MapPin } from 'lucide-react';
import { geoApi } from '../services/api';

export default function PlaceSearchInput({ onSelect, placeholder = 'Search city, landmark, or airport...' }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const wrapRef = useRef(null);
  const reqIdRef = useRef(0);

  useEffect(() => {
    const onDocClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    if (!open) return;
    const currentReq = ++reqIdRef.current;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const places = await geoApi.search(query);
        if (reqIdRef.current === currentReq) {
          setResults(places);
        }
      } catch {
        if (reqIdRef.current === currentReq) {
          setResults([]);
        }
      } finally {
        if (reqIdRef.current === currentReq) {
          setLoading(false);
        }
      }
    }, query ? 220 : 0);
    return () => clearTimeout(timer);
  }, [query, open]);

  const handlePick = (place) => {
    onSelect(place);
    setQuery('');
    setOpen(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      setOpen(false);
    } else if (e.key === 'Enter' && open && results.length > 0) {
      e.preventDefault();
      handlePick(results[0]);
    }
  };

  return (
    <div ref={wrapRef} className="relative">
      <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 focus-within:border-amber-400/60 focus-within:bg-white/[0.06] transition">
        {loading ? (
          <Loader2 className="w-4 h-4 text-amber-400 animate-spin shrink-0" />
        ) : (
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
        )}
        <input
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder={placeholder}
          className="w-full bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
        />
      </div>

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 z-40 rounded-xl bg-[#0d1322] border border-white/12 shadow-[0_18px_50px_rgba(0,0,0,0.7)] max-h-64 overflow-y-auto py-1">
          {results.length === 0 && !loading ? (
            <div className="px-3.5 py-3 text-xs text-slate-400">No places found. Try another city name.</div>
          ) : (
            results.map((place, idx) => (
              <button
                key={`${place.name}-${place.coordinates.join(',')}-${idx}`}
                type="button"
                onClick={() => handlePick(place)}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left hover:bg-white/[0.07] transition cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="inline-flex items-center justify-center px-1.5 h-5 rounded bg-sky-500/20 border border-sky-400/30 text-[10px] font-mono-num font-bold text-sky-200 shrink-0">
                    {(place.countryCode || '📍').toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-100 truncate">{place.name}</div>
                    <div className="text-[11px] text-slate-400 truncate flex items-center gap-1">
                      <MapPin className="w-2.5 h-2.5 shrink-0" />
                      {place.displayName}
                    </div>
                  </div>
                </div>
                <span className="shrink-0 p-1 rounded-lg bg-amber-500/15 text-amber-300">
                  <Plus className="w-3.5 h-3.5" />
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
