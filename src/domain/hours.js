import { DAYS } from './constants';

export const CLOSING_SOON_MINUTES = 30;
const DAY = 24 * 60;
const WEEK = 7 * DAY;

const toMinutes = (time) => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};

/** Opening periods as [start, end) minutes since Sunday 00:00. `end` may run past the end of the week. */
function intervals(hours) {
  return hours.map(({ day, open, close }) => {
    const base = DAYS.indexOf(day) * DAY;
    const start = base + toMinutes(open);
    let end = base + toMinutes(close);
    if (end <= start) end += DAY; // past midnight; open === close means 24 hours
    return [start, end];
  });
}

/**
 * Is the place open at `date`, and staying open for more than `closingSoon` minutes?
 * Times are compared in the device's local time zone.
 * @param {import('./constants').FoodOption} item
 * @param {Date} date
 * @returns {boolean | undefined} undefined when the item has no hours
 */
export function isOpenAt(item, date, closingSoon = CLOSING_SOON_MINUTES) {
  if (!item.hours?.length) return undefined;
  const now = date.getDay() * DAY + date.getHours() * 60 + date.getMinutes();
  // Repeat the week on both sides so Saturday night runs into Sunday.
  const all = intervals(item.hours)
    .flatMap(([a, b]) => [-WEEK, 0, WEEK].map((shift) => [a + shift, b + shift]))
    .sort((x, y) => x[0] - y[0]);

  // Follow back-to-back periods so that 24-hour places never look like they are about to close.
  let until = now;
  for (const [start, end] of all) {
    if (start <= until && end > until) until = end;
  }
  return until - now > closingSoon;
}
