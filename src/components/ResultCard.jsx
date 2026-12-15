import { mapsUrl } from '../domain/maps';
import PlaceLink from './PlaceLink';

const dollars = (n) => (n ? '$'.repeat(n) : null);

/**
 * @param {{
 *   result: import('../domain/constants').FoodOption | null,
 *   attempted: boolean,   // true once the user has pressed Pick at least once
 *   spinName?: string,    // shown while the shuffle animation runs
 *   origin?: import('../domain/constants').FoodList['origin'], // where directions start; blank = the user's location
 * }} props
 */
export default function ResultCard({ result, attempted, spinName, origin }) {
  return (
    <section
      aria-label="Result"
      aria-live="polite"
      aria-busy={Boolean(spinName)}
      className="min-h-36 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-stone-700 dark:bg-stone-900"
    >
      <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-stone-400">We are having:</h2>
      {spinName ? (
        <p aria-hidden="true" className="mt-2 text-3xl font-bold text-slate-400">{spinName}</p>
      ) : result ? (
        <div className="mt-2">
          <p className="text-3xl font-bold text-slate-900 dark:text-white">
            <PlaceLink href={mapsUrl(result, origin)}>{result.name}</PlaceLink>
          </p>
          <p className="mt-1 text-slate-600 dark:text-stone-300">
            {[result.cuisine, dollars(result.price), result.fastFood ? 'Fast food' : null].filter(Boolean).join(' · ')}
          </p>
          {result.tags && result.tags.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {result.tags.map((t) => (
                <li key={t} className="rounded-full bg-orange-100 px-2.5 py-0.5 text-xs font-medium text-orange-800 dark:bg-orange-900/40 dark:text-orange-200">
                  {t}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <p className="mt-2 text-2xl font-semibold text-slate-400">{attempted ? 'No matches' : '...'}</p>
      )}
    </section>
  );
}
