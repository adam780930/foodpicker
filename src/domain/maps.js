const MAPS_PREFIX = 'https://www.google.com/maps/';

/**
 * Google Maps directions to a restaurant. `placeId` (set for nearby results) makes Google open that exact place.
 * Without an `origin` Google starts from the user's own location.
 * @param {{ name: string, placeId?: string }} place
 * @param {{ lat: number, lng: number, label?: string, placeId?: string }} [origin]
 */
export function mapsUrl({ name, placeId }, origin) {
  const params = new URLSearchParams({ api: '1', destination: name });
  if (placeId) params.set('destination_place_id', placeId);
  if (origin) {
    // The address reads better in Maps than bare coordinates; the place id makes sure it is the same place.
    params.set('origin', origin.label || `${origin.lat},${origin.lng}`);
    if (origin.label && origin.placeId) params.set('origin_place_id', origin.placeId);
  }
  return `${MAPS_PREFIX}dir/?${params}`;
}

/** A stored URL is only used if it is a Google Maps link. */
export const isMapsUrl = (url) => typeof url === 'string' && url.startsWith(MAPS_PREFIX);
