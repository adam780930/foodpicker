import { DAYS } from './constants';

/** @param {Date} now */
export function dayFromDate(now) {
  return DAYS[now.getDay()];
}

/** Before 10:30 breakfast, before 16:00 lunch, otherwise dinner. @param {Date} now */
export function mealFromDate(now) {
  const minutes = now.getHours() * 60 + now.getMinutes();
  if (minutes < 10 * 60 + 30) return 'breakfast';
  if (minutes < 16 * 60) return 'lunch';
  return 'dinner';
}
