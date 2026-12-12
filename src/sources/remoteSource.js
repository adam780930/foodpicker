import { MAX_BYTES, parseFoodList } from '../domain/schema';
import { SourceError } from './errors';

/**
 * Load a food list from any HTTP(S) endpoint that returns the JSON schema in PRD §6.
 * This is the "database" source: put your list behind a REST endpoint
 * (Supabase REST view, Firebase function, your own API...) and point this at it.
 * @param {string} url
 * @param {typeof fetch} [fetchFn]
 * @returns {import('../domain/constants').FoodSource}
 */
export function createRemoteSource(url, fetchFn = (...a) => fetch(...a)) {
  return {
    id: 'remote',
    label: url,
    async load() {
      let parsedUrl;
      try {
        parsedUrl = new URL(url);
      } catch {
        throw new SourceError('Enter a valid http(s) URL');
      }
      if (!['http:', 'https:'].includes(parsedUrl.protocol)) throw new SourceError('Enter a valid http(s) URL');

      let res;
      try {
        res = await fetchFn(parsedUrl.href, { headers: { Accept: 'application/json' } });
      } catch {
        throw new SourceError('Could not reach that URL (network error or blocked by CORS)');
      }
      if (!res.ok) throw new SourceError(`The server responded with ${res.status}`);
      const text = await res.text();
      if (text.length > MAX_BYTES) throw new SourceError('Response is too large (max 1 MB)');
      const parsed = parseFoodList(text);
      if (!parsed.ok) throw new SourceError(parsed.errors);
      return parsed.data;
    },
  };
}
