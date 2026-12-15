import { parseFoodList } from '../domain/schema';
import { SourceError } from './errors';
import { mapPlace } from './places';

export const RANGE_MILES = [5, 10, 15, 20];
export const RESULT_LIMITS = [20, 40, 60];
export const milesToMeters = (miles) => Math.round(miles * 1609.344);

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
 * Restaurants around the current location, or around `area` if given, via a serverless proxy
 * (the Google API key never reaches the browser).
 * @param {{ proxyUrl?: string, miles?: number, limit?: number, area?: string, getPosition?: () => Promise<{lat:number,lng:number}>, fetchFn?: typeof fetch }} [options]
 * @returns {import('../domain/constants').FoodSource}
 */
export function createNearbySource({
  proxyUrl = DEFAULT_PROXY_URL,
  miles = RANGE_MILES[0],
  limit = RESULT_LIMITS[0],
  area = '',
  getPosition = browserPosition,
  fetchFn = (...a) => fetch(...a),
} = {}) {
  async function ask(params) {
    let res;
    try {
      res = await fetchFn(`${proxyUrl}?${new URLSearchParams(params)}`);
    } catch {
      throw new SourceError('Could not reach the places proxy');
    }
    if (!res.ok) {
      throw new SourceError(`Nearby search failed (${res.status}). Is the places proxy deployed? See README.`);
    }
    try {
      return await res.json();
    } catch {
      throw new SourceError('The places proxy returned something unexpected');
    }
  }

  return {
    id: 'nearby',
    label: 'Nearby restaurants',
    async load() {
      const text = area.trim();
      let center;
      if (text) {
        center = (await ask({ q: text })).area;
        if (!center) throw new SourceError(`Couldn't find "${text}". Try a fuller address or place name.`);
      } else {
        center = await getPosition();
      }
      const body = await ask({
        lat: String(center.lat),
        lng: String(center.lng),
        radius: String(milesToMeters(miles)),
        max: String(limit),
      });

      const items = (body.places ?? []).map(mapPlace).filter(Boolean);
      if (items.length === 0) throw new SourceError(`No restaurants found within ${miles} miles`);
      // Name the matched address, so a wrong match is easy to spot.
      const name = text ? `Within ${miles} mi of ${center.label}` : 'Nearby restaurants';
      // Only a typed area becomes the directions origin. With no origin Google starts from the user's own
      // location, so their coordinates are never saved or exported.
      const origin = text ? { lat: center.lat, lng: center.lng, label: center.label, placeId: center.placeId } : undefined;
      const parsed = parseFoodList({ version: 1, name, origin, items });
      if (!parsed.ok) throw new SourceError(parsed.errors);
      return parsed.data;
    },
  };
}
