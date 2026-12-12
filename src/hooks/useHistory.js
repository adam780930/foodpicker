import { useCallback, useEffect, useState } from 'react';
import { HISTORY_LIMIT, loadHistory, saveHistory } from '../domain/storage';

/** Last picks, newest first, remembered in localStorage. */
export function useHistory() {
  const [history, setHistory] = useState(loadHistory);

  useEffect(() => {
    saveHistory(history);
  }, [history]);

  const add = useCallback((entry) => setHistory((h) => [entry, ...h].slice(0, HISTORY_LIMIT)), []);
  const clear = useCallback(() => setHistory([]), []);
  return { history, add, clear };
}
