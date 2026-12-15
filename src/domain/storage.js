import { parseFoodList } from './schema';

const LIST_KEY = 'foodpicker.list.v1';
const DRAFT_KEY = 'foodpicker.draft.v1';
const SEARCH_KEY = 'foodpicker.search.v1';
const THEME_KEY = 'foodpicker.theme.v1';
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

/** The list being built. Unlike a FoodList it may still be empty. */
export function loadDraft() {
  try {
    const draft = JSON.parse(read(DRAFT_KEY) ?? 'null');
    const items = draft?.items?.length ? parseFoodList(draft).data?.items : [];
    return { name: typeof draft?.name === 'string' ? draft.name : '', items: items ?? [] };
  } catch {
    return { name: '', items: [] };
  }
}
export const saveDraft = ({ name, items }) => write(DRAFT_KEY, JSON.stringify({ version: 1, name, items }));

/** The last area, range and result limit used for "Find nearby". An empty area means the current location. */
export function loadSearch() {
  try {
    const { area, miles, limit } = JSON.parse(read(SEARCH_KEY) ?? '{}');
    return { area: typeof area === 'string' ? area : '', miles, limit };
  } catch {
    return { area: '' };
  }
}
export const saveSearch = (search) => write(SEARCH_KEY, JSON.stringify(search));

export const THEMES = ['system', 'light', 'dark'];
/** @returns {'system'|'light'|'dark'} */
export function loadTheme() {
  const theme = read(THEME_KEY);
  return THEMES.includes(theme) ? theme : 'system';
}
export const saveTheme = (theme) => write(THEME_KEY, theme);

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
