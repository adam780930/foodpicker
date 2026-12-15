import { isMapsUrl, mapsUrl } from '../domain/maps';
import PlaceLink from './PlaceLink';

const DAY_LABEL = { sun: 'Sun', mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat' };

/** @param {{ history: import('../domain/constants').HistoryEntry[], onClear: () => void }} props */
export default function HistoryList({ history, onClear }) {
  if (history.length === 0) return null;
  return (
    <section aria-label="Recent picks">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-700 dark:text-stone-300">Recent picks</h2>
        <button type="button" onClick={onClear} className="text-xs text-slate-500 underline hover:text-slate-700 dark:text-stone-400">
          Clear
        </button>
      </div>
      <ol className="mt-2 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white text-sm dark:divide-stone-700 dark:border-stone-700 dark:bg-stone-900">
        {history.map((h) => (
          <li key={h.at + h.id} className="flex justify-between px-3 py-2">
            <span className="font-medium">
              <PlaceLink href={isMapsUrl(h.mapUrl) ? h.mapUrl : mapsUrl(h)}>{h.name}</PlaceLink>
            </span>
            <span className="text-slate-500 dark:text-stone-400">
              {DAY_LABEL[h.day]} · {h.meal}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
