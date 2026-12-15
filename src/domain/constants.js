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
 * @property {Hours[]} [hours]     missing = unknown, never treated as closed
 * @property {string} [placeId]    Google place id (nearby results)
 *
 * @typedef {Object} Hours
 * @property {Day} day             day the period starts
 * @property {string} open         'HH:MM', 24-hour clock
 * @property {string} close        'HH:MM'; earlier than `open` = past midnight, equal = 24 hours
 *
 * @typedef {Object} FoodList
 * @property {1} version
 * @property {string} [name]
 * @property {{ lat: number, lng: number, label?: string, placeId?: string }} [origin]   centre of a typed-area search; map links start here
 * @property {FoodOption[]} items
 *
 * @typedef {Object} Filters
 * @property {Day} day
 * @property {Meal} meal
 * @property {boolean} includeFastFood
 * @property {string[]} [cuisines]   empty/missing = any cuisine
 * @property {1|2|3} [maxPrice]      missing = any price; items without a price always pass
 * @property {Date} [openAt]         leave out places known to be closed at this time
 *
 * @typedef {Object} HistoryEntry
 * @property {string} id
 * @property {string} name
 * @property {Day} day
 * @property {Meal} meal
 * @property {string} [mapUrl]       Google Maps directions link, as it was when picked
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
