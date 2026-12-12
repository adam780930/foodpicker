import { useEffect, useMemo, useState } from 'react';
import Filters from './components/Filters';
import HistoryList from './components/HistoryList';
import ListPanel from './components/ListPanel';
import OptionGroup from './components/OptionGroup';
import ResultCard from './components/ResultCard';
import { dayFromDate, mealFromDate } from './domain/defaults';
import { downloadList } from './domain/exportList';
import { filterOptions } from './domain/filter';
import { pickPreferred } from './domain/pick';
import { useFoodList } from './hooks/useFoodList';
import { useHistory } from './hooks/useHistory';
import { createFileSource } from './sources/fileSource';
import { createNearbySource } from './sources/nearbySource';
import { createRemoteSource } from './sources/remoteSource';

const DAY_OPTIONS = [
  { value: 'sun', label: 'Sun' },
  { value: 'mon', label: 'Mon' },
  { value: 'tue', label: 'Tue' },
  { value: 'wed', label: 'Wed' },
  { value: 'thu', label: 'Thu' },
  { value: 'fri', label: 'Fri' },
  { value: 'sat', label: 'Sat' },
];

const MEAL_OPTIONS = [
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'dinner', label: 'Dinner' },
];

const DAY_NAMES = {
  sun: 'Sunday', mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday',
};

const AVOID_COUNT = 3;
const SPIN_TICKS = 10;
const SPIN_MS = 80;

function prefersReducedMotion() {
  // No matchMedia (tests, very old browsers) => skip the animation.
  return typeof window.matchMedia !== 'function' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export default function App() {
  const { list, isSample, loading, errors, loadFrom, reset: resetList } = useFoodList();
  const { history, add: addHistory, clear: clearHistory } = useHistory();

  const [day, setDay] = useState(() => dayFromDate(new Date()));
  const [meal, setMeal] = useState(() => mealFromDate(new Date()));
  const [includeFastFood, setIncludeFastFood] = useState(true);
  const [cuisines, setCuisines] = useState([]);
  const [maxPrice, setMaxPrice] = useState(undefined);
  const [avoidRepeats, setAvoidRepeats] = useState(false);

  const [result, setResult] = useState(null);
  const [attempted, setAttempted] = useState(false);
  const [spin, setSpin] = useState(null); // { final, name, ticks } while shuffling

  const cuisineOptions = useMemo(
    () => [...new Set(list.items.map((i) => i.cuisine).filter(Boolean))].sort(),
    [list],
  );
  const candidates = useMemo(
    () => filterOptions(list.items, { day, meal, includeFastFood, cuisines, maxPrice }),
    [list, day, meal, includeFastFood, cuisines, maxPrice],
  );
  const filtersActive = !includeFastFood || cuisines.length > 0 || maxPrice !== undefined;

  function clearResult() {
    setResult(null);
    setAttempted(false);
    setSpin(null);
  }

  // Changing a filter makes the previous result stale.
  function withReset(setter) {
    return (value) => {
      setter(value);
      clearResult();
    };
  }

  function commit(option) {
    setResult(option);
    setAttempted(true);
    addHistory({ id: option.id, name: option.name, day, meal, at: Date.now() });
  }

  function pick() {
    if (spin) return;
    const recentIds = avoidRepeats ? history.slice(0, AVOID_COUNT).map((h) => h.id) : [];
    const final = pickPreferred(candidates, Math.random, { currentId: result?.id, recentIds });
    if (!final) return;
    if (candidates.length > 1 && !prefersReducedMotion()) {
      setSpin({ final, name: final.name, ticks: SPIN_TICKS });
    } else {
      commit(final);
    }
  }

  useEffect(() => {
    if (!spin) return undefined;
    const timer = setTimeout(() => {
      if (spin.ticks <= 0 || candidates.length === 0) {
        commit(spin.final);
        setSpin(null);
      } else {
        const random = candidates[Math.floor(Math.random() * candidates.length)];
        setSpin({ ...spin, ticks: spin.ticks - 1, name: random.name });
      }
    }, SPIN_MS);
    return () => clearTimeout(timer);
    // commit/candidates intentionally read at fire time
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spin]);

  async function loadSource(source) {
    if (await loadFrom(source)) {
      clearResult();
      setCuisines([]);
    }
  }

  function toggleCuisine(c) {
    setCuisines((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));
    clearResult();
  }

  return (
    <main className="min-h-screen bg-orange-50 px-4 py-8 text-slate-900 dark:bg-slate-900 dark:text-slate-100">
      <div className="mx-auto flex w-full max-w-md flex-col gap-6">
        <header>
          <h1 className="text-3xl font-extrabold tracking-tight">What to eat?!</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Pick a day and a meal, and we'll choose for you.
          </p>
        </header>

        <OptionGroup legend="Day" options={DAY_OPTIONS} value={day} onChange={withReset(setDay)} columns="grid-cols-4" />
        <OptionGroup legend="Which meal is it?" options={MEAL_OPTIONS} value={meal} onChange={withReset(setMeal)} />

        <label className="flex cursor-pointer items-center gap-3 text-sm font-medium">
          <input
            type="checkbox"
            checked={includeFastFood}
            onChange={(e) => withReset(setIncludeFastFood)(e.target.checked)}
            className="h-5 w-5 accent-orange-500"
          />
          Include fast food
        </label>

        <Filters
          cuisines={cuisineOptions}
          selectedCuisines={cuisines}
          onToggleCuisine={toggleCuisine}
          maxPrice={maxPrice}
          onMaxPrice={withReset(setMaxPrice)}
          avoidRepeats={avoidRepeats}
          onAvoidRepeats={setAvoidRepeats}
        />

        <button
          type="button"
          onClick={pick}
          disabled={candidates.length === 0 || Boolean(spin)}
          className="rounded-xl bg-orange-500 px-4 py-3 text-lg font-bold text-white shadow transition-colors hover:bg-orange-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 disabled:cursor-not-allowed disabled:bg-slate-300 dark:disabled:bg-slate-700"
        >
          {result ? 'Re-roll' : 'Pick for me'}
        </button>

        {candidates.length === 0 && (
          <p role="status" className="rounded-lg bg-amber-100 p-3 text-sm text-amber-900 dark:bg-amber-900/30 dark:text-amber-200">
            No {meal} spots on {DAY_NAMES[day]}
            {filtersActive ? ' with your current filters' : ''}. Try another day or meal
            {filtersActive ? ', or loosen a filter' : ''}.
          </p>
        )}

        <ResultCard result={result} attempted={attempted} spinName={spin?.name} />

        <HistoryList history={history} onClear={clearHistory} />

        <ListPanel
          list={list}
          isSample={isSample}
          loading={loading}
          errors={errors}
          onFile={(file) => loadSource(createFileSource(file))}
          onUrl={(url) => loadSource(createRemoteSource(url))}
          onNearby={() => loadSource(createNearbySource())}
          onExport={() => downloadList(list)}
          onReset={() => {
            resetList();
            clearResult();
            setCuisines([]);
          }}
        />
      </div>
    </main>
  );
}
