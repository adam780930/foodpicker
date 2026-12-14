import { useEffect, useState } from 'react';
import { loadTheme, saveTheme } from '../domain/storage';

/** The chosen theme ('system', 'light' or 'dark'), applied to <html data-theme>. */
export function useTheme() {
  const [theme, setTheme] = useState(loadTheme);

  useEffect(() => {
    saveTheme(theme);
    const query = window.matchMedia?.('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && Boolean(query?.matches));
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    };
    apply();
    if (theme !== 'system') return undefined;
    query?.addEventListener?.('change', apply); // follow the device while the page is open
    return () => query?.removeEventListener?.('change', apply);
  }, [theme]);

  return [theme, setTheme];
}
