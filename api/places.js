// Serverless proxy for Google Places API (New) Nearby Search.
// Deploy on Vercel (or adapt the signature for Netlify/Cloudflare). Set GOOGLE_MAPS_API_KEY in the host's
// environment variables. The key stays on the server; the browser only talks to this endpoint.
//
// Cost note: requesting regularOpeningHours puts this call in a higher Places pricing tier. Drop it from
// FIELD_MASK if you don't need meal/day filtering for nearby results.

const ENDPOINT = 'https://places.googleapis.com/v1/places:searchNearby';
const FIELD_MASK = [
  'places.id',
  'places.displayName',
  'places.primaryTypeDisplayName',
  'places.types',
  'places.priceLevel',
  'places.regularOpeningHours',
].join(',');

const TEXT_ENDPOINT = 'https://places.googleapis.com/v1/places:searchText';
const TEXT_FIELD_MASK = 'places.location,places.displayName,places.formattedAddress';
const MAX_RADIUS = 50_000; // the Places API limit, in meters

const num = (v) => (v === undefined || v === '' ? NaN : Number(v));

/** Validate query params. Returns { error }, { q } (look up an area) or { lat, lng, radius } (search). */
export function parseQuery(query) {
  if (query.q !== undefined) {
    const q = String(query.q).trim();
    return q && q.length <= 200 ? { q } : { error: 'q must be 1 to 200 characters' };
  }
  const lat = num(query.lat);
  const lng = num(query.lng);
  if (!(lat >= -90 && lat <= 90) || !(lng >= -180 && lng <= 180)) return { error: 'lat and lng are required numbers' };
  const radius = Math.min(MAX_RADIUS, Math.max(100, Number.isFinite(num(query.radius)) ? num(query.radius) : 1500));
  return { lat, lng, radius };
}

export function createHandler({ fetchFn = (...a) => fetch(...a), getKey = () => process.env.GOOGLE_MAPS_API_KEY } = {}) {
  return async function handler(req, res) {
    if (req.method && req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
    const apiKey = getKey();
    if (!apiKey) return res.status(500).json({ error: 'Server is missing GOOGLE_MAPS_API_KEY' });

    const q = parseQuery(req.query ?? {});
    if (q.error) return res.status(400).json({ error: q.error });

    const lookup = q.q !== undefined;
    let upstream;
    try {
      upstream = await fetchFn(lookup ? TEXT_ENDPOINT : ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask': lookup ? TEXT_FIELD_MASK : FIELD_MASK,
        },
        body: JSON.stringify(
          lookup
            ? { textQuery: q.q, pageSize: 1 }
            : {
                includedTypes: ['restaurant'],
                maxResultCount: 20,
                locationRestriction: { circle: { center: { latitude: q.lat, longitude: q.lng }, radius: q.radius } },
              },
        ),
      });
    } catch {
      return res.status(502).json({ error: 'Could not reach Google Places' });
    }
    if (!upstream.ok) return res.status(502).json({ error: `Google Places responded with ${upstream.status}` });
    const data = await upstream.json();
    if (!lookup) return res.status(200).json({ places: data.places ?? [] });

    // 200 with a null area, so the app can tell "no such place" from "proxy not deployed" (404).
    const [match] = data.places ?? [];
    const area = match?.location
      ? {
          lat: match.location.latitude,
          lng: match.location.longitude,
          label: match.formattedAddress ?? match.displayName?.text ?? q.q,
        }
      : null;
    return res.status(200).json({ area });
  };
}

export default createHandler();
