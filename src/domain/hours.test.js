import { filterOptions } from './filter';
import { isOpenAt } from './hours';
import { parseFoodList } from './schema';

// 13 December 2026 is a Sunday.
const at = (dayOfWeek, h, m = 0) => new Date(2026, 11, 13 + dayOfWeek, h, m);
const place = (...hours) => ({ id: 'p', name: 'P', meals: ['lunch'], hours });
const period = (day, open, close) => ({ day, open, close });

describe('isOpenAt', () => {
  it('is unknown without hours', () => {
    expect(isOpenAt({}, at(1, 12))).toBeUndefined();
    expect(isOpenAt(place(), at(1, 12))).toBeUndefined();
  });

  it('opens on the minute and treats closing soon as closed', () => {
    const p = place(period('mon', '11:00', '21:00'));
    expect(isOpenAt(p, at(1, 10, 59))).toBe(false);
    expect(isOpenAt(p, at(1, 11))).toBe(true);
    expect(isOpenAt(p, at(1, 20, 29))).toBe(true);
    expect(isOpenAt(p, at(1, 20, 30))).toBe(false);
    expect(isOpenAt(p, at(1, 21), 0)).toBe(false);
    expect(isOpenAt(p, at(2, 12))).toBe(false); // no Tuesday entry
  });

  it('handles overnight hours and the Saturday to Sunday wrap', () => {
    expect(isOpenAt(place(period('mon', '17:00', '02:00')), at(2, 1))).toBe(true);
    expect(isOpenAt(place(period('sat', '17:00', '02:00')), at(0, 1))).toBe(true);
  });

  it('handles split shifts and 24-hour places', () => {
    const split = place(period('mon', '11:00', '14:00'), period('mon', '17:00', '21:00'));
    expect(isOpenAt(split, at(1, 15))).toBe(false);
    expect(isOpenAt(split, at(1, 18))).toBe(true);
    const always = place(period('mon', '00:00', '00:00'), period('tue', '00:00', '00:00'));
    expect(isOpenAt(always, at(1, 23, 50))).toBe(true);
  });
});

describe('open-now filtering', () => {
  const items = [
    { ...place(period('mon', '11:00', '21:00')), id: 'shut' },
    { id: 'unknown', name: 'U', meals: ['lunch'] },
  ];
  const filters = { day: 'mon', meal: 'lunch', includeFastFood: true };

  it('excludes only places known to be closed, and only when asked', () => {
    expect(filterOptions(items, { ...filters, openAt: at(1, 10, 45) }).map((i) => i.id)).toEqual(['unknown']);
    expect(filterOptions(items, filters)).toHaveLength(2);
  });

  it('keeps hours through validation and rejects bad times', () => {
    const list = (hours) => ({ version: 1, items: [{ id: 'a', name: 'A', meals: ['lunch'], hours }] });
    const good = [period('mon', '11:00', '21:00')];
    expect(parseFoodList(list(good)).data.items[0].hours).toEqual(good);
    expect(parseFoodList(list([period('mon', '11am', '21:00')])).errors[0]).toMatch(/hours\[0\]\.open/);
  });
});
