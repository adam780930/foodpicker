import { parseFoodList } from './schema';

const LIST_KEY = 'foodpicker.list.v1';
const HISTORY_KEY = 'foodpicker.history.v1';
export const HISTORY_LIMIT = 10;

function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* storage unavailable or full: the app still works, it just won't remember */
  }
}

/** @returns {import('./constants').FoodList | null} */
export function loadStoredList() {
  const raw = read(LIST_KEY);
  if (!raw) return null;
  const parsed = parseFoodList(raw);
  return parsed.ok ? parsed.data : null;
}
export const saveList = (list) => write(LIST_KEY, JSON.stringify(list));
export const clearStoredList = () => write(LIST_KEY, null);

/** @returns {import('./constants').HistoryEntry[]} */
export function loadHistory() {
  try {
    const parsed = JSON.parse(read(HISTORY_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.slice(0, HISTORY_LIMIT) : [];
  } catch {
    return [];
  }
}
export const saveHistory = (history) => write(HISTORY_KEY, JSON.stringify(history));
