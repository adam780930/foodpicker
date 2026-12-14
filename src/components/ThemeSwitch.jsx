import { LuMonitor, LuMoon, LuSun } from 'react-icons/lu';

const OPTIONS = [
  { value: 'system', label: 'System', Icon: LuMonitor },
  { value: 'light', label: 'Light', Icon: LuSun },
  { value: 'dark', label: 'Dark', Icon: LuMoon },
];

/** @param {{ value: 'system'|'light'|'dark', onChange: (theme: 'system'|'light'|'dark') => void }} props */
export default function ThemeSwitch({ value, onChange }) {
  return (
    <fieldset className="flex shrink-0 gap-0.5 rounded-full border border-slate-300 bg-white p-0.5 dark:border-stone-600 dark:bg-stone-900">
      <legend className="sr-only">Theme</legend>
      {OPTIONS.map(({ value: option, label, Icon }) => (
        <label
          key={option}
          title={`${label} theme`}
          className={`cursor-pointer rounded-full p-1.5 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-orange-500 ${
            value === option
              ? 'bg-orange-500 text-white'
              : 'text-slate-600 hover:text-orange-600 dark:text-stone-300 dark:hover:text-orange-400'
          }`}
        >
          <input
            type="radio"
            name="theme"
            className="sr-only"
            checked={value === option}
            onChange={() => onChange(option)}
          />
          <Icon aria-hidden="true" className="h-4 w-4" />
          <span className="sr-only">{label}</span>
        </label>
      ))}
    </fieldset>
  );
}
