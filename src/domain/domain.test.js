import { isMapsUrl, mapsUrl } from './maps';
import sample from '../../data/restaurants.sample.json';
import { filterOptions } from './filter';
import { pickPreferred, pickRandom } from './pick';
import { dayFromDate, mealFromDate } from './defaults';

const items = sample.items;
const names = (list) => list.map((i) => i.name).sort();

describe('sample data', () => {
  it('has unique ids', () => {
    expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
  });
});

describe('filterOptions', () => {
  it('Sunday breakfast without fast food', () => {
    const result = filterOptions(items, { day: 'sun', meal: 'breakfast', includeFastFood: false });
    expect(names(result)).toEqual(
      ['Cook at home', 'Jade Garden Dim Sum', 'Sunrise Diner', 'Taipei Breakfast Bar'].sort(),
    );
  });

  it('includes fast food when enabled', () => {
    const result = filterOptions(items, { day: 'mon', meal: 'breakfast', includeFastFood: true });
    expect(names(result)).toContain('Golden Bagel Co.');
    const without = filterOptions(items, { day: 'mon', meal: 'breakfast', includeFastFood: false });
    expect(names(without)).not.toContain('Golden Bagel Co.');
  });

  it('treats a missing days field as every day', () => {
    const opt = { id: 'x', name: 'X', meals: ['dinner'] };
    expect(filterOptions([opt], { day: 'wed', meal: 'dinner', includeFastFood: false })).toEqual([opt]);
  });

  it('returns empty when nothing matches', () => {
    expect(filterOptions(items, { day: 'sun', meal: 'breakfast', includeFastFood: false }).length).toBeGreaterThan(0);
    expect(filterOptions([], { day: 'sun', meal: 'lunch', includeFastFood: true })).toEqual([]);
  });
});

describe('pickRandom', () => {
  const a = { id: 'a', name: 'A', meals: ['lunch'] };
  const b = { id: 'b', name: 'B', meals: ['lunch'] };
  const c = { id: 'c', name: 'C', meals: ['lunch'] };

  it('returns null for an empty list', () => {
    expect(pickRandom([])).toBeNull();
  });

  it('uses the injected rng', () => {
    expect(pickRandom([a, b, c], () => 0)).toBe(a);
    expect(pickRandom([a, b, c], () => 0.5)).toBe(b);
    expect(pickRandom([a, b, c], () => 0.999)).toBe(c);
  });

  it('never returns the excluded option when others exist', () => {
    for (const r of [0, 0.3, 0.6, 0.99]) {
      expect(pickRandom([a, b, c], () => r, ['a'])?.id).not.toBe('a');
    }
  });

  it('returns the excluded option if it is the only candidate', () => {
    expect(pickRandom([a], () => 0, ['a'])).toBe(a);
  });

  it('is safe if rng returns 1', () => {
    expect(pickRandom([a, b], () => 1)).toBe(b);
  });
});

describe('defaults', () => {
  it('maps date to day', () => {
    expect(dayFromDate(new Date(2026, 11, 13, 12))).toBe('sun');
    expect(dayFromDate(new Date(2026, 11, 14, 12))).toBe('mon');
  });

  it('maps time to meal', () => {
    expect(mealFromDate(new Date(2026, 11, 11, 8, 0))).toBe('breakfast');
    expect(mealFromDate(new Date(2026, 11, 11, 10, 29))).toBe('breakfast');
    expect(mealFromDate(new Date(2026, 11, 11, 10, 30))).toBe('lunch');
    expect(mealFromDate(new Date(2026, 11, 11, 15, 59))).toBe('lunch');
    expect(mealFromDate(new Date(2026, 11, 11, 16, 0))).toBe('dinner');
    expect(mealFromDate(new Date(2026, 11, 11, 23, 0))).toBe('dinner');
  });
});

describe('filterOptions: cuisine and price', () => {
  const base = { day: 'mon', meal: 'dinner', includeFastFood: true };

  it('filters by selected cuisines', () => {
    const result = filterOptions(items, { ...base, cuisines: ['Italian'] });
    expect(result.length).toBeGreaterThan(0);
    expect(result.every((i) => i.cuisine === 'Italian')).toBe(true);
  });

  it('treats an empty cuisine list as any', () => {
    expect(filterOptions(items, { ...base, cuisines: [] })).toEqual(filterOptions(items, base));
  });

  it('filters by max price but keeps unpriced items', () => {
    const cheap = filterOptions(items, { ...base, maxPrice: 1 });
    expect(cheap.every((i) => i.price <= 1)).toBe(true);
    const unpriced = { id: 'u', name: 'U', meals: ['dinner'] };
    expect(filterOptions([unpriced], { ...base, maxPrice: 1 })).toEqual([unpriced]);
  });
});

describe('pickPreferred', () => {
  const mk = (id) => ({ id, name: id, meals: ['lunch'] });
  const [a, b, c] = [mk('a'), mk('b'), mk('c')];

  it('avoids the current result and recent picks when possible', () => {
    for (const r of [0, 0.5, 0.99]) {
      expect(pickPreferred([a, b, c], () => r, { currentId: 'a', recentIds: ['b'] })).toBe(c);
    }
  });

  it('relaxes recent picks if they would leave nothing, but still avoids the current result', () => {
    for (const r of [0, 0.99]) {
      expect(pickPreferred([a, b], () => r, { currentId: 'a', recentIds: ['b'] })).toBe(b);
    }
  });

  it('returns the only candidate even if it is the current result', () => {
    expect(pickPreferred([a], () => 0, { currentId: 'a' })).toBe(a);
  });

  it('returns null for no candidates', () => {
    expect(pickPreferred([], () => 0)).toBeNull();
  });
});

describe('mapsUrl', () => {
  it('links to directions for a place, from the search origin when there is one', () => {
    const url = new URL(mapsUrl({ name: "Joe's Pizza", placeId: 'ChIJabc' }, { lat: 40.75, lng: -73.98, label: 'Times Sq, New York', placeId: 'areaId' }));
    expect(url.origin + url.pathname).toBe('https://www.google.com/maps/dir/');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      api: '1',
      destination: "Joe's Pizza",
      destination_place_id: 'ChIJabc',
      origin: 'Times Sq, New York',
      origin_place_id: 'areaId',
    });
    expect(new URL(mapsUrl({ name: 'A' }, { lat: 40.75, lng: -73.98 })).searchParams.get('origin')).toBe('40.75,-73.98');
  });

  it('leaves out the origin and place id when unknown, so Google starts from the user', () => {
    const params = new URL(mapsUrl({ name: 'Home cooking' })).searchParams;
    expect(Object.fromEntries(params)).toEqual({ api: '1', destination: 'Home cooking' });
  });

  it('only trusts stored Google Maps links', () => {
    expect(isMapsUrl(mapsUrl({ name: 'A' }))).toBe(true);
    expect(isMapsUrl('javascript:alert(1)')).toBe(false);
    expect(isMapsUrl(undefined)).toBe(false);
  });
});
