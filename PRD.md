# FoodPicker — Product Requirements Document

| | |
|---|---|
| **Status** | v0.4: M1–M6 implemented (see §10) |
| **Last updated** | 2026-12-13 |
| **Replaces** | [DinnerRNG](https://project.adamtsaidev.com/DinnerRNG/index.html) (vanilla HTML/JS, marked WIP) |
| **Stack** | React + JavaScript (JSDoc for types) + Vite + Tailwind CSS |

---

## 1. Summary

FoodPicker answers the question "what should we eat?" The user picks a day of the week and a meal (breakfast, lunch or dinner), and the app randomly picks a place from a list of options that fit.

This project rebuilds the older **DinnerRNG** page in React, adds a few features, and sets up a clean data layer. The food list starts as a local JSON file. Later it can come from a database or from a Google Maps nearby search, without the UI needing to change.

## 2. Background: what DinnerRNG does today

The current page has:

- A heading ("What to eat?!")
- Seven day-of-week options (Sunday through Saturday)
- A "Which meal is it?" choice and a **Generate option** button
- An **Include fast food** toggle
- A result area ("We are having: …")

Its problems: it is unfinished (WIP), hard to extend, the data is not separate from the UI, and there are no tests.

## 3. Goals and non-goals

### Goals
1. **Feature parity** with DinnerRNG: pick a day, pick a meal, toggle fast food, generate a random result.
2. **Data-driven**: options load from a JSON file with a documented schema. Users can load their own JSON file.
3. **Easy to test**: the selection logic is pure functions, randomness can be injected, and there are unit and component tests.
4. **Swappable data sources**: all sources sit behind one `FoodSource` interface, so a database or Google Maps source can be added later.
5. **Modern and responsive UI** that works on phones, since the app is often used on the go.

### Non-goals (for the MVP)
- User accounts, login, or cloud sync
- Real restaurant data, reviews, or menus
- Ordering or delivery integration
- A backend server (the MVP is a static site)

## 4. Users and use cases

**Main user:** a person or household that can't decide where or what to eat.

| # | As a user, I want to… | So that… |
|---|---|---|
| U1 | pick today's day and meal and get one random suggestion | I don't have to decide myself |
| U2 | re-roll if I don't like the result | I'm not stuck with a bad pick |
| U3 | exclude fast food | I can eat healthier or nicer on some days |
| U4 | load my own list from a JSON file | the suggestions are places I actually go to |
| U5 | not get the same place I just had | there is some variety |
| U6 | have the app default to today and the current meal | it takes one tap on a normal day |

## 5. Features and requirements

Priority: **P0** = MVP, **P1** = nice to have in v1, **P2** = later.

### 5.1 Picking (P0)
- **FR-1** Day selector with Sun to Sat. It defaults to today's day.
- **FR-2** Meal selector with Breakfast, Lunch and Dinner. It defaults by local time: before 10:30 is breakfast, before 16:00 is lunch, otherwise dinner.
- **FR-3** An **Include fast food** toggle, on by default.
- **FR-4** A **Pick for me** button that shows one random option from the filtered list.
- **FR-5** The result shows the name, cuisine, price level ($ to $$$) and tags.
- **FR-6** A **Re-roll** button that picks again and never returns the option currently shown, unless it is the only match.
- **FR-7** If nothing matches, show an empty state that says which filter to loosen (for example, "No breakfast spots on Sunday with fast food off").

### 5.2 Filtering logic (P0)
An option is a candidate when all of these are true:
- `meals` includes the selected meal
- `days` includes the selected day (if `days` is missing, the option counts as available every day)
- `fastFood === false`, **or** the fast-food toggle is on

Every candidate has the same chance of being picked. (Weighted picks are P2.)

### 5.3 Data loading (P0)
- **FR-8** On first load, the app loads the bundled sample list (`data/restaurants.sample.json`).
- **FR-9** **Import JSON**: the user can choose a `.json` file. It is checked against the schema in §6. If it is invalid, the app shows readable errors (for example, "items[3].meals: expected one of breakfast, lunch, dinner") and keeps the current list.
- **FR-10** The imported list is saved in `localStorage` and restored on the next visit. A **Reset to sample data** action brings back the bundled list.
- **FR-11** The app shows which list is active and how many items it has.

### 5.4 Extras (P1)
- **FR-12** **Recent history**: the last 10 picks are saved in `localStorage` and shown in a small list.
- **FR-13** **Avoid recent repeats** toggle: leaves out anything picked in the last N picks (default 3).
- **FR-14** Extra filters for **cuisine** (multi-select) and **max price**.
- **FR-15** A short "spin" or shuffle animation before the result appears. It is skipped when the user has `prefers-reduced-motion` set.
- **FR-16** **Export JSON**: download the active list, so users can edit it and import it again.

### 5.5 Open now (P1)
- **FR-22** When the list has opening hours, an **Open now only** toggle (on by default) leaves out places known to be closed. It is hidden when no item has hours.
  - It applies only when the selected day is today and the selected meal is the current one.
  - A place that closes within 30 minutes counts as closed.
  - A place with no hours is never excluded.
  - If this leaves nothing, the empty state says so and names the toggle.
  - Assumption: hours are in the device's time zone. Holiday and special hours are not considered.

### 5.6 List builder (P1)
- **FR-17** A **Build a list** tab, separate from the picker, to add, edit and remove restaurants and **export** them as a §6 JSON file.
  - Name and at least one meal and day are required. Cuisine, price, fast food, tags and one set of opening hours are optional.
  - The unfinished list is saved in `localStorage`. It does not change the picker's active list.

### 5.7 Search area and range (P1)
- **FR-23** **Find nearby** searches around a typed address or place name, or the current location if left blank.
  - The range is 5 (default), 10, 15 or 20 miles, in a straight line.
  - The loaded list is named after the matched address, so a wrong match is visible. An area that can't be found shows an error and keeps the current list.
  - The last area and range are remembered. A search returns at most 20 places.

### 5.8 Theme (P1)
- **FR-24** A three-way theme switch: **System** (default, follows the device and its changes), **Light** and **Dark**. The choice is remembered and applied before the first paint.

### 5.9 Future (P2)
- **FR-18** Weekly planner: generate a pick for every day and meal at once.
- **FR-19** **Database source** (for example Supabase or Firebase) to sync lists across devices.
- **FR-20** **Google Maps source**: use the user's location and the Places API (Nearby Search) to build a temporary list. Places API types map to `cuisine`, `price_level` maps to `price`, and opening hours map to `days`. The API key must go through a serverless proxy, never into the client bundle.
- **FR-21** Weighted picks (favorites come up more often).

## 6. Data model

### 6.1 JSON file schema (v1)

```jsonc
{
  "version": 1,                 // schema version, required
  "name": "Sample food list",   // display name, optional
  "items": [
    {
      "id": "pho-real",                         // unique string, required
      "name": "Pho Real",                       // required
      "cuisine": "Vietnamese",                  // optional
      "meals": ["lunch", "dinner"],             // required, at least 1 of breakfast | lunch | dinner
      "days": ["tue", "wed", "thu", "fri", "sat", "sun"], // optional, sun..sat, missing = every day
      "fastFood": false,                        // optional, defaults to false
      "price": 2,                               // optional, 1 | 2 | 3
      "tags": ["noodle soup", "banh mi"],       // optional
      "hours": [                                // optional, 24-hour "HH:MM"; missing = unknown
        { "day": "tue", "open": "11:00", "close": "21:00" } // close < open = past midnight, equal = 24h
      ]
    }
  ]
}
```

Validation rules: `id` values must be unique; unknown fields are ignored (so older apps can read newer files); a file can be at most 1 MB and have at most 1,000 items.

### 6.2 Type definitions (JSDoc)

The shapes below are documented as JSDoc `@typedef`s in `src/domain/constants.js`, so editors give autocomplete without TypeScript.

```js
/**
 * @typedef {'breakfast'|'lunch'|'dinner'} Meal
 * @typedef {'sun'|'mon'|'tue'|'wed'|'thu'|'fri'|'sat'} Day
 *
 * @typedef {Object} FoodOption
 * @property {string} id
 * @property {string} name
 * @property {string} [cuisine]
 * @property {Meal[]} meals
 * @property {Day[]} [days]        missing = every day
 * @property {boolean} [fastFood]
 * @property {1|2|3} [price]
 * @property {string[]} [tags]
 * @property {{day: Day, open: string, close: string}[]} [hours]
 *
 * @typedef {Object} FoodList
 * @property {1} version
 * @property {string} [name]
 * @property {FoodOption[]} items
 *
 * Every data source, present and future, implements this:
 * @typedef {Object} FoodSource
 * @property {string} id        // 'sample' | 'file' | 'database' | 'google-maps'
 * @property {string} label
 * @property {() => Promise<FoodList>} load
 */
```

The sample data is in `data/restaurants.sample.json`: 22 made-up places covering every meal, day, cuisine, price level and fast-food value.

## 7. Technical design

| Area | Choice | Why |
|---|---|---|
| Build | Vite | Fast, simple static output |
| Language | JavaScript (ES2022) with JSDoc type comments | No build-time type step; editors still show types from `@typedef`s |
| Validation | Zod (added in M2) | Runtime checks for imported files |
| State | React state + a `useFoodList` hook | The app is small, so no Redux is needed |
| Styling | Tailwind CSS (v4, via `@tailwindcss/vite`) | Utility classes, small bundle, no separate CSS files to maintain |
| Testing | Vitest + React Testing Library | Works natively with Vite |
| Hosting | Static deploy to `project.adamtsaidev.com` (or Vercel/Netlify) | Same place as the old version |

### Suggested structure
```
src/
  domain/        filter.js, pick.js, schema.js   ← pure logic, no React
  sources/       sampleSource.js, fileSource.js  ← FoodSource implementations
  hooks/         useFoodList.js, useHistory.js
  components/    DayPicker, MealPicker, Filters, ResultCard, ImportButton
  App.jsx
data/
  restaurants.sample.json
```

### Testability
- `filterOptions(items, { day, meal, includeFastFood })` and `pickRandom(items, rng, excludeIds)` are pure functions.
- `rng` is passed in (defaulting to `Math.random`), so tests can use a seeded or fixed generator and get the same result every run.
- "Now" (used to default the day and meal) is passed in as well, so the time-of-day defaults can be tested.

## 8. Acceptance criteria (MVP)

- [ ] Opening the app with no saved data shows the sample list, today's day, and the meal for the current time.
- [ ] With Sunday + Breakfast + fast food off, every pick is in the expected set (Sunrise Diner, Jade Garden Dim Sum, Taipei Breakfast Bar, Cook at home).
- [ ] Re-roll never shows the same item twice in a row when two or more candidates exist.
- [ ] Importing a valid file replaces the list, and the list survives a page reload.
- [ ] Importing an invalid file shows errors and leaves the current list unchanged.
- [ ] A filter combination with no matches shows the empty state, not a crash or a blank result.
- [ ] Everything works with the keyboard alone, and the result is announced to screen readers (`aria-live="polite"`).
- [ ] Layout works from 360 px wide up to desktop.
- [ ] Unit test coverage of `src/domain` is at least 90%, and `npm test` passes in CI.

### Open now and list builder
- [ ] With **Open now only** applied, no pick is a place known to be closed or closing within 30 minutes.
- [ ] Items without hours still appear, and turning the toggle off restores the previous results.
- [ ] A restaurant can be added, edited and removed without touching JSON, and the list survives a reload.
- [ ] The exported file passes import validation.

### Search area and range
- [ ] A typed area is searched without asking for location permission.
- [ ] Results are within the chosen 5, 10, 15 or 20 miles of the chosen point.

## 9. Success metrics

This is a personal or portfolio project, so success is qualitative:
- Getting a result takes **one tap** on a normal day.
- A new data source can be added by writing a single `FoodSource` file, with no UI changes.
- The deployed demo loads in under 1 second on a phone connection (Lighthouse performance score of 90 or more).

## 10. Milestones

| Phase | Scope | Status |
|---|---|---|
| **M1: Parity** | Vite scaffold, domain logic + tests, day/meal/fast-food pickers, sample JSON, result card | Done |
| **M2: Your data** | JSON import/validation, localStorage persistence, reset, export | Done |
| **M3: Polish** | History, avoid repeats, cuisine/price filters, animation | Done |
| **M4: Sources** | Remote URL ("database") source, Google Maps source via serverless proxy | Built and unit-tested with mocks; **not yet run against the live Google API** |
| **M5: Open now and list builder** | Open-now filter (FR-22), list builder (FR-17) | Done |
| **M6: Area search** | Search area and range (FR-23) | Built and unit-tested with mocks; **not yet run against the live Google API** |

Deviations from the plan above:
- FR-19 ("database source") was built as a generic **remote URL source**: any REST endpoint that returns the §6 JSON works, including Supabase or Firebase endpoints. There is no vendor SDK or login.
- FR-12 to FR-16 (P1) are all in. FR-18 (weekly planner) and FR-21 (weighted picks) are still not built.
- Nearby results approximate `meals` and `days` from Google opening hours (see README).

## 11. Open questions

1. Should the day selector be a single choice (as in DinnerRNG) or allow several days (for example "any weekday")?
2. Should "Cook at home" be a built-in option users can switch on or off, rather than an item in the data?
3. Is Google Maps the preferred places provider, or should Yelp Fusion be considered (better price and category data)?
4. Should the final deploy replace the DinnerRNG URL or live at a new path?
