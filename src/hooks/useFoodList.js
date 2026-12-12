import { useCallback, useState } from 'react';
import { clearStoredList, loadStoredList, saveList } from '../domain/storage';
import { sampleList } from '../sources/sampleSource';

/** Holds the active food list, remembers it in localStorage, and loads new lists from any FoodSource. */
export function useFoodList() {
  const [list, setList] = useState(() => loadStoredList() ?? sampleList);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState([]);

  /** @returns {Promise<boolean>} true if the list was replaced */
  const loadFrom = useCallback(async (source) => {
    setLoading(true);
    setErrors([]);
    try {
      const next = await source.load();
      setList(next);
      saveList(next);
      return true;
    } catch (e) {
      setErrors(e.errors ?? ['Something went wrong loading that list']);
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  const reset = useCallback(() => {
    setList(sampleList);
    clearStoredList();
    setErrors([]);
  }, []);

  return { list, isSample: list === sampleList, loading, errors, loadFrom, reset };
}
