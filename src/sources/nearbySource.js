import { parseFoodList } from '../domain/schema';
import { SourceError } from './errors';
import { mapPlace } from './places';

export const DEFAULT_PROXY_URL = import.meta.env?.VITE_PLACES_PROXY_URL || '/api/places';

function browserPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new SourceError('This browser does not support location'));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      (err) =>
        reject(new SourceError(err.code === 1 ? 'Location permission was denied' : 'Could not get your location')),
      { timeout: 10_000 },
    );
  });
}

/**
 * Nearby restaurants via a serverless proxy (the Google API key never reaches the browser).
 * @param {{ proxyUrl?: string, radius?: number, getPosition?: () => Promise<{lat:number,lng:number}>, fetchFn?: typeof fetch }} [options]
 * @returns {import('../domain/constants').FoodSource}
 */
export function createNearbySource({
  proxyUrl = DEFAULT_PROXY_URL,
  radius = 1500,
  getPosition = browserPosition,
  fetchFn = (...a) => fetch(...a),
} = {}) {
  return {
    id: 'nearby',
    label: 'Nearby restaurants',
    async load() {
      const { lat, lng } = await getPosition();
      const query = new URLSearchParams({ lat: String(lat), lng: String(lng), radius: String(radius) });

      let res;
      try {
        res = await fetchFn(`${proxyUrl}?${query}`);
      } catch {
        throw new SourceError('Could not reach the places proxy');
      }
      if (!res.ok) {
        throw new SourceError(`Nearby search failed (${res.status}). Is the places proxy deployed? See README.`);
      }
      let body;
      try {
        body = await res.json();
      } catch {
        throw new SourceError('The places proxy returned something unexpected');
      }

      const items = (body.places ?? []).map(mapPlace).filter(Boolean);
      if (items.length === 0) throw new SourceError('No restaurants found nearby');
      const parsed = parseFoodList({ version: 1, name: 'Nearby restaurants', items });
      if (!parsed.ok) throw new SourceError(parsed.errors);
      return parsed.data;
    },
  };
}
