/**
 * @typedef {'breakfast'|'lunch'|'dinner'} Meal
 * @typedef {'sun'|'mon'|'tue'|'wed'|'thu'|'fri'|'sat'} Day
 *
 * @typedef {Object} FoodOption
 * @property {string} id
 * @property {string} name
 * @property {string} [cuisine]
 * @property {Meal[]} meals
 * @property {Day[]} [days]        missing = available every day
 * @property {boolean} [fastFood]
 * @property {1|2|3} [price]
 * @property {string[]} [tags]
 *
 * @typedef {Object} FoodList
 * @property {1} version
 * @property {string} [name]
 * @property {FoodOption[]} items
 *
 * @typedef {Object} Filters
 * @property {Day} day
 * @property {Meal} meal
 * @property {boolean} includeFastFood
 * @property {string[]} [cuisines]   empty/missing = any cuisine
 * @property {1|2|3} [maxPrice]      missing = any price; items without a price always pass
 *
 * @typedef {Object} HistoryEntry
 * @property {string} id
 * @property {string} name
 * @property {Day} day
 * @property {Meal} meal
 * @property {number} at             epoch ms
 *
 * Every data source (sample, file, remote URL, nearby) implements this shape:
 * @typedef {Object} FoodSource
 * @property {string} id
 * @property {string} label
 * @property {() => Promise<FoodList>} load   rejects with SourceError on failure
 */

export const MEALS = ['breakfast', 'lunch', 'dinner'];
export const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
