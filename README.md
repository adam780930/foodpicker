# FoodPicker

Pick a day and a meal, get a random place to eat. React + Vite + Tailwind CSS. See [PRD.md](PRD.md).

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # Vitest + React Testing Library
npm run build    # static site in dist/
```

## Food lists

The app starts with `data/restaurants.sample.json`. Replace it from the UI:

| Source | How |
|---|---|
| **JSON file** | "Import JSON". Checked against the schema (PRD §6); errors list the exact field. Max 1 MB / 1000 items. |
| **Remote URL / database** | "Load URL" accepts any http(s) endpoint that returns the same JSON (a Supabase REST view, a Firebase function, your own API). It must allow CORS. |
| **Nearby restaurants** | "Find nearby" searches 5, 10, 15 or 20 miles (returning up to 20, 40 or 60 places) around an address or place you type, or your location if blank. Uses the Google Places proxy below. |

The active list is remembered in `localStorage`. "Export JSON" downloads it, and "Reset to sample" restores the bundled list.

**Open now only** appears when the list has opening hours (nearby results, or an `hours` field as in PRD §6). It applies to today's current meal, skips places closing within 30 minutes, keeps places with unknown hours, and uses your device's time zone. Holiday hours are not considered.

**Build a list** is a separate tab for adding restaurants by hand and exporting them as JSON. To pick from that list, import the exported file.

**Theme**: the icon switch at the top right chooses System (follows your device, the default), Light or Dark, and is remembered.

Click the active list's name to see everything in it and download it as JSON.

**Map links**: every restaurant name (the result, recent picks, the list view and the list builder) opens Google Maps directions in a new tab. For a typed-area search the route starts at that area. With "my location" (or a list without a search area) no start is given, so Google Maps starts from where you are, and your coordinates are never saved or exported.

## Nearby search setup (Google Places)

The Google API key must never be in the browser, so the app calls a small serverless function, `api/places.js`.

1. Enable **Places API (New)** in Google Cloud and create an API key. Restrict it to that API.
2. Deploy to Vercel (it picks up `api/` automatically) and set the env var `GOOGLE_MAPS_API_KEY`.
3. Locally, copy the template and add your own key (`.env` is git-ignored, so the key is never committed):
   ```
   cp .env.example .env
   ```
   Then edit `.env`, uncomment `GOOGLE_MAPS_API_KEY=` and paste your key after it.
4. Run `vercel dev` instead of `npm run dev` so `/api/places` exists. Or set `VITE_PLACES_PROXY_URL` (see `.env.example`) to a deployed proxy.

Notes:
- Nearby search uses Places Text Search, 20 places per page. The **Up to 20 / 40 / 60 results** menu sets how many pages it follows (default 20), and each page is one billed request (see the pricing note below). Typing an area adds one more Text Search request first. Results are ranked nearest first and trimmed to the chosen radius, and paging stops early once it passes the radius (saving billed requests).
- Requesting opening hours puts each call in a higher Places pricing tier. Remove `places.regularOpeningHours` from `FIELD_MASK` in `api/places.js` to avoid that (nearby places then count as open for every meal and day).
- Meals and days are inferred from opening hours (breakfast 06:00–10:30, lunch 10:30–16:00, dinner 16:00–22:00, at least 30 min of overlap). Because a list item has separate `meals` and `days`, this is an approximation.
- "Fast food" comes from Google's `fast_food_restaurant` type.
- This code is covered by unit tests with mocked responses. It has **not** been run against the live Google API.

## Adding a new source

Write a function that returns `{ id, label, load }`, where `load()` resolves to a valid food list or throws a `SourceError`. See `src/sources/`. The UI needs no changes beyond a button.
