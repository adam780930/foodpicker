import OptionGroup from './OptionGroup';

const PRICE_OPTIONS = [
  { value: 'any', label: 'Any' },
  { value: '1', label: '$' },
  { value: '2', label: '$$' },
  { value: '3', label: '$$$' },
];

/**
 * @param {{
 *   cuisines: string[], selectedCuisines: string[], onToggleCuisine: (c: string) => void,
 *   maxPrice: 1|2|3|undefined, onMaxPrice: (p: 1|2|3|undefined) => void,
 *   avoidRepeats: boolean, onAvoidRepeats: (v: boolean) => void,
 * }} props
 */
export default function Filters({ cuisines, selectedCuisines, onToggleCuisine, maxPrice, onMaxPrice, avoidRepeats, onAvoidRepeats }) {
  return (
    <details className="rounded-xl border border-slate-200 bg-white/60 p-3 dark:border-stone-700 dark:bg-stone-900/60">
      <summary className="cursor-pointer text-sm font-semibold text-slate-700 dark:text-stone-300">More filters</summary>
      <div className="mt-3 flex flex-col gap-4">
        <OptionGroup
          legend="Max price"
          options={PRICE_OPTIONS}
          value={String(maxPrice ?? 'any')}
          onChange={(v) => onMaxPrice(v === 'any' ? undefined : Number(v))}
          columns="grid-cols-4"
        />

        {cuisines.length > 0 && (
          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-slate-700 dark:text-stone-300">Cuisine</legend>
            <div className="flex flex-wrap gap-2">
              {cuisines.map((c) => {
                const on = selectedCuisines.includes(c);
                return (
                  <label
                    key={c}
                    className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-orange-500 ${
                      on
                        ? 'border-orange-500 bg-orange-500 text-white'
                        : 'border-slate-300 bg-white text-slate-700 dark:border-stone-600 dark:bg-stone-900 dark:text-stone-200'
                    }`}
                  >
                    <input type="checkbox" className="sr-only" checked={on} onChange={() => onToggleCuisine(c)} />
                    {c}
                  </label>
                );
              })}
            </div>
          </fieldset>
        )}

        <label className="flex cursor-pointer items-center gap-3 text-sm font-medium">
          <input
            type="checkbox"
            checked={avoidRepeats}
            onChange={(e) => onAvoidRepeats(e.target.checked)}
            className="h-5 w-5 accent-orange-500"
          />
          Avoid my last 3 picks
        </label>
      </div>
    </details>
  );
}
