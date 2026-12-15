import { useRef, useState } from 'react';
import { loadSearch, saveSearch } from '../domain/storage';
import { RANGE_MILES, RESULT_LIMITS } from '../sources/nearbySource';
import ListModal from './ListModal';

const btn =
  'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:border-orange-400 focus-visible:outline-2 focus-visible:outline-orange-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-stone-600 dark:bg-stone-900 dark:text-stone-200';

/**
 * Shows the active list and lets the user swap it: file import, remote URL, nearby search, export, reset.
 * @param {{
 *   list: import('../domain/constants').FoodList, isSample: boolean, loading: boolean, errors: string[],
 *   onFile: (file: File) => void, onUrl: (url: string) => void, onNearby: (search: { area: string, miles: number, limit: number }) => void,
 *   onExport: () => void, onReset: () => void,
 * }} props
 */
export default function ListPanel({ list, isSample, loading, errors, onFile, onUrl, onNearby, onExport, onReset }) {
  const fileRef = useRef(null);
  const [showItems, setShowItems] = useState(false);
  const [url, setUrl] = useState('');
  const [search, setSearch] = useState(() => {
    const { area, miles, limit } = loadSearch();
    return {
      area,
      miles: RANGE_MILES.includes(miles) ? miles : RANGE_MILES[0],
      limit: RESULT_LIMITS.includes(limit) ? limit : RESULT_LIMITS[0],
    };
  });
  const updateSearch = (change) => {
    const next = { ...search, ...change };
    setSearch(next);
    saveSearch(next);
  };

  return (
    <section aria-label="Food list" className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white/60 p-3 dark:border-stone-700 dark:bg-stone-900/60">
      <p className="text-sm" data-testid="list-summary">
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => setShowItems(true)}
          className="cursor-pointer text-left font-semibold hover:text-orange-600 focus-visible:outline-2 focus-visible:outline-orange-600"
        >
          {list.name ?? 'Untitled list'}
        </button>
        <span className="text-slate-500 dark:text-stone-400">
          {' '}· {list.items.length} options{isSample ? ' (sample)' : ''}
        </span>
      </p>
      {showItems && <ListModal list={list} onClose={() => setShowItems(false)} />}

      <div className="grid grid-cols-2 gap-2">
        <button type="button" className={btn} disabled={loading} onClick={() => fileRef.current?.click()}>
          Import JSON
        </button>
        <button type="button" className={btn} disabled={loading} onClick={onExport}>
          Export JSON
        </button>
        <button type="button" className={btn} disabled={loading || isSample} onClick={onReset}>
          Reset to sample
        </button>
      </div>

      <form
        aria-label="Restaurant search"
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          onNearby(search);
        }}
      >
        <input
          type="text"
          value={search.area}
          maxLength={200}
          onChange={(e) => updateSearch({ area: e.target.value })}
          placeholder="Address or place (blank = my location)"
          aria-label="Search area"
          className="min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-stone-600 dark:bg-stone-900"
        />
        <div className="flex gap-2 [&>select]:min-w-0 [&>select]:flex-1">
          <select
            value={search.miles}
            onChange={(e) => updateSearch({ miles: Number(e.target.value) })}
            aria-label="Search range"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-stone-600 dark:bg-stone-900"
          >
            {RANGE_MILES.map((m) => (
              <option key={m} value={m}>
                Within {m} miles
              </option>
            ))}
          </select>
          <select
            value={search.limit}
            onChange={(e) => updateSearch({ limit: Number(e.target.value) })}
            aria-label="Maximum results"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-stone-600 dark:bg-stone-900"
          >
            {RESULT_LIMITS.map((n) => (
              <option key={n} value={n}>
                Up to {n} results
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className={btn} disabled={loading}>
          Find nearby
        </button>
      </form>

      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        aria-label="Import JSON file"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFile(file);
          e.target.value = ''; // allow re-importing the same file
        }}
      />

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (url.trim()) onUrl(url.trim());
        }}
      >
        <input
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://example.com/list.json"
          aria-label="List URL"
          className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-stone-600 dark:bg-stone-900"
        />
        <button type="submit" className={btn} disabled={loading || !url.trim()}>
          Load URL
        </button>
      </form>

      {loading && <p role="status" className="text-sm text-slate-500">Loading…</p>}
      {errors.length > 0 && (
        <div role="alert" className="rounded-lg bg-red-100 p-3 text-sm text-red-900 dark:bg-red-900/30 dark:text-red-200">
          <p className="font-semibold">Couldn't load that list. Your current list is unchanged.</p>
          <ul className="mt-1 list-disc pl-5">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
