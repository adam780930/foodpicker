/**
 * Maps a Google Places API (New) place to a FoodOption.
 * Expected fields (see api/places.js field mask): id, displayName.text, primaryTypeDisplayName.text,
 * types, priceLevel, regularOpeningHours.periods.
 */
import { DAYS } from '../domain/constants';

const PRICE = {
  PRICE_LEVEL_FREE: 1,
  PRICE_LEVEL_INEXPENSIVE: 1,
  PRICE_LEVEL_MODERATE: 2,
  PRICE_LEVEL_EXPENSIVE: 3,
  PRICE_LEVEL_VERY_EXPENSIVE: 3,
};
const WEEK = 7 * 24 * 60;
const MEAL_WINDOWS = {
  breakfast: [6 * 60, 10 * 60 + 30],
  lunch: [10 * 60 + 30, 16 * 60],
  dinner: [16 * 60, 22 * 60],
};
const MIN_OVERLAP = 30; // minutes of opening inside a meal window to count as serving that meal
const GENERIC_TYPES = new Set(['restaurant', 'food', 'point_of_interest', 'establishment']);

const titleCase = (s) => s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
const minuteOfWeek = ({ day, hour = 0, minute = 0 }) => day * 1440 + hour * 60 + minute;

/**
 * Approximation: `meals` is the union of meals served on any day and `days` the days with any meal,
 * because FoodOption models them as independent lists.
 * @returns {{ meals: string[], days: string[] } | null} null when no hours overlap any meal window
 */
export function mealsAndDaysFromPeriods(periods) {
  const meals = new Set();
  const days = new Set();
  for (const p of periods) {
    if (!p.open) continue;
    const start = minuteOfWeek(p.open);
    let end = p.close ? minuteOfWeek(p.close) : start + WEEK; // no close = open 24h
    if (end <= start) end += WEEK;
    for (let d = 0; d < 7; d++) {
      for (const [meal, [a, b]] of Object.entries(MEAL_WINDOWS)) {
        for (const shift of [-WEEK, 0, WEEK]) {
          const overlap = Math.min(end, d * 1440 + b + shift) - Math.max(start, d * 1440 + a + shift);
          if (overlap >= MIN_OVERLAP) {
            meals.add(meal);
            days.add(DAYS[d]);
          }
        }
      }
    }
  }
  if (meals.size === 0) return null;
  return { meals: Object.keys(MEAL_WINDOWS).filter((m) => meals.has(m)), days: DAYS.filter((d) => days.has(d)) };
}

const clock = (minute) =>
  [Math.floor((minute % 1440) / 60), minute % 60].map((n) => String(n).padStart(2, '0')).join(':');

/** Google periods as the list schema's `hours`, one entry per day (periods longer than a day are split). */
export function hoursFromPeriods(periods) {
  return periods.flatMap((p) => {
    if (!p.open) return [];
    // A period with no close means the place never closes.
    if (!p.close) return DAYS.map((day) => ({ day, open: '00:00', close: '00:00' }));
    const start = minuteOfWeek(p.open);
    let end = minuteOfWeek(p.close);
    if (end <= start) end += WEEK;
    const hours = [];
    for (let from = start; from < end; from += 1440) {
      const to = Math.min(end, from + 1440);
      hours.push({ day: DAYS[Math.floor(from / 1440) % 7], open: clock(from), close: clock(to) });
    }
    return hours;
  });
}

/** @returns {import('../domain/constants').FoodOption | null} */
export function mapPlace(place) {
  const name = place?.displayName?.text;
  if (!place?.id || !name) return null;

  const periods = place.regularOpeningHours?.periods;
  let meals = ['breakfast', 'lunch', 'dinner'];
  let days;
  let hours;
  if (Array.isArray(periods) && periods.length > 0) {
    const mapped = mealsAndDaysFromPeriods(periods);
    if (!mapped) return null;
    ({ meals, days } = mapped);
    hours = hoursFromPeriods(periods);
  }

  const types = place.types ?? [];
  const option = {
    id: place.id,
    placeId: place.id,
    name,
    meals,
    fastFood: types.includes('fast_food_restaurant'),
    tags: types.filter((t) => !GENERIC_TYPES.has(t)).slice(0, 3).map(titleCase),
  };
  const cuisine = place.primaryTypeDisplayName?.text;
  if (cuisine) option.cuisine = cuisine;
  if (days) option.days = days;
  if (hours) option.hours = hours;
  const price = PRICE[place.priceLevel];
  if (price) option.price = price;
  return option;
}
