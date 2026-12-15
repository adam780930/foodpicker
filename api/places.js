// Serverless proxy for Google Places API (New): restaurant search (Text Search, up to 3 pages = 60 places) and
// area lookup (Text Search).
// Deploy on Vercel (or adapt the signature for Netlify/Cloudflare). Set GOOGLE_MAPS_API_KEY in the host's
// environment variables. The key stays on the server; the browser only talks to this endpoint.
//
// Cost note: every page of 20 is one billed request, so a search is 1 to 3 calls depending on `max`. Requesting
// regularOpeningHours puts each call in a higher Places pricing tier. Drop it from FIELD_MASK if you don't need
// meal/day filtering for nearby results.

const PAGE_SIZE = 20; // Text Search returns 20 per page and at most 60 in total
const MAX_RESULTS = [20, 40, 60]; // what the client may ask for; each 20 is one billed request
const FIELD_MASK = [
  'nextPageToken',
  'places.id',
  'places.location',
  'places.displayName',
  'places.primaryTypeDisplayName',
  'places.types',
  'places.priceLevel',
  'places.regularOpeningHours',
].join(',');

const TEXT_ENDPOINT = 'https://places.googleapis.com/v1/places:searchText';
const TEXT_FIELD_MASK = 'places.id,places.location,places.displayName,places.formattedAddress';
const MAX_RADIUS = 50_000; // the Places API limit, in meters
const EARTH_M = 6_371_000;
const rad = (d) => (d * Math.PI) / 180;

/** Great-circle distance in meters. */
function distance(a, b) {
  const h =
    Math.sin(rad(b.latitude - a.latitude) / 2) ** 2 +
    Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(rad(b.longitude - a.longitude) / 2) ** 2;
  return 2 * EARTH_M * Math.asin(Math.sqrt(h));
}

const num = (v) => (v === undefined || v === '' ? NaN : Number(v));

/** Validate query params. Returns { error }, { q } (look up an area) or { lat, lng, radius, pages } (search). */
export function parseQuery(query) {
  if (query.q !== undefined) {
    const q = String(query.q).trim();
    return q && q.length <= 200 ? { q } : { error: 'q must be 1 to 200 characters' };
  }
  const lat = num(query.lat);
  const lng = num(query.lng);
  if (!(lat >= -90 && lat <= 90) || !(lng >= -180 && lng <= 180)) return { error: 'lat and lng are required numbers' };
  const radius = Math.min(MAX_RADIUS, Math.max(100, Number.isFinite(num(query.radius)) ? num(query.radius) : 1500));
  const max = num(query.max);
  return { lat, lng, radius, pages: (MAX_RESULTS.includes(max) ? max : MAX_RESULTS[0]) / PAGE_SIZE };
}

export function createHandler({ fetchFn = (...a) => fetch(...a), getKey = () => process.env.GOOGLE_MAPS_API_KEY } = {}) {
  return async function handler(req, res) {
    if (req.method && req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
    const apiKey = getKey();
    if (!apiKey) return res.status(500).json({ error: 'Server is missing GOOGLE_MAPS_API_KEY' });

    const q = parseQuery(req.query ?? {});
    if (q.error) return res.status(400).json({ error: q.error });

    const lookup = q.q !== undefined;
    const post = async (mask, body) => {
      let upstream;
      try {
        upstream = await fetchFn(TEXT_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': apiKey, 'X-Goog-FieldMask': mask },
          body: JSON.stringify(body),
        });
      } catch {
        return { error: 'Could not reach Google Places' };
      }
      if (!upstream.ok) {
        return { error: `Google Places responded with ${upstream.status}` };
      }
      return { data: await upstream.json() };
    };

    if (!lookup) {
      const center = { latitude: q.lat, longitude: q.lng };
      const base = {
        textQuery: 'restaurants',
        includedType: 'restaurant',
        pageSize: PAGE_SIZE,
        // Distance ranking needs a bias circle as its reference point. It is not a hard limit, so results are
        // trimmed to the radius below.
        locationBias: { circle: { center, radius: q.radius } },
        rankPreference: 'DISTANCE',
      };
      const found = new Map();
      let pageToken;
      for (let page = 0; page < q.pages; page++) {
        const r = await post(FIELD_MASK, pageToken ? { ...base, pageToken } : base);
        if (r.error) {
          if (page === 0) return res.status(502).json({ error: r.error });
          break; // keep what the earlier pages found
        }
        let reachedEdge = false;
        for (const p of r.data.places ?? []) {
          if (p.location && distance(center, p.location) > q.radius) {
            reachedEdge = true;
            continue;
          }
          if (p.id && !found.has(p.id)) found.set(p.id, p);
        }
        pageToken = r.data.nextPageToken;
        if (!pageToken || reachedEdge) break; // nearest first, so later pages are all farther out: save the call
      }
      // Google sorts each page, but a later page can start closer than the previous one ended, so sort the lot.
      const away = (p) => (p.location ? distance(center, p.location) : Infinity);
      return res.status(200).json({ places: [...found.values()].sort((a, b) => away(a) - away(b)) });
    }

    const r = await post(TEXT_FIELD_MASK, { textQuery: q.q, pageSize: 1 });
    if (r.error) return res.status(502).json({ error: r.error });
    const data = r.data;

    // 200 with a null area, so the app can tell "no such place" from "proxy not deployed" (404).
    const [match] = data.places ?? [];
    const area = match?.location
      ? {
          lat: match.location.latitude,
          lng: match.location.longitude,
          label: match.formattedAddress ?? match.displayName?.text ?? q.q,
          placeId: match.id,
        }
      : null;
    return res.status(200).json({ area });
  };
}

export default createHandler();
