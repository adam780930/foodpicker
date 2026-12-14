import { isOpenAt } from './hours';

/**
 * @param {import('./constants').FoodOption[]} items
 * @param {import('./constants').Filters} filters
 */
export function filterOptions(items, { day, meal, includeFastFood, cuisines = [], maxPrice, openAt }) {
  return items.filter(
    (item) =>
      item.meals.includes(meal) &&
      (item.days === undefined || item.days.includes(day)) &&
      (includeFastFood || !item.fastFood) &&
      (cuisines.length === 0 || cuisines.includes(item.cuisine)) &&
      (maxPrice === undefined || item.price === undefined || item.price <= maxPrice) &&
      (openAt === undefined || isOpenAt(item, openAt) !== false),
  );
}
