/**
 * Accessible radio group rendered as a row/grid of buttons.
 * @param {{
 *   legend: string,
 *   options: readonly { value: string, label: string }[],
 *   value: string,
 *   onChange: (value: string) => void,
 *   columns?: string,
 * }} props
 */
export default function OptionGroup({ legend, options, value, onChange, columns = 'grid-cols-3' }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold text-slate-700 dark:text-slate-300">{legend}</legend>
      <div className={`grid gap-2 ${columns}`}>
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <label
              key={o.value}
              className={`cursor-pointer rounded-lg border px-2 py-2 text-center text-sm font-medium transition-colors
                has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-orange-500 has-[:focus-visible]:ring-offset-2
                ${selected
                  ? 'border-orange-500 bg-orange-500 text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:border-orange-400 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200'}`}
            >
              <input
                type="radio"
                name={legend}
                value={o.value}
                checked={selected}
                onChange={() => onChange(o.value)}
                className="sr-only"
              />
              {o.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
