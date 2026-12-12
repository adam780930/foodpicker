import sample from '../../data/restaurants.sample.json';
import { MAX_ITEMS, parseFoodList } from './schema';
import { listToJson } from './exportList';

const valid = (over = {}) => ({
  version: 1,
  items: [{ id: 'a', name: 'A', meals: ['lunch'] }],
  ...over,
});

describe('parseFoodList', () => {
  it('accepts the bundled sample', () => {
    expect(parseFoodList(sample).ok).toBe(true);
  });

  it('accepts JSON text and strips unknown fields', () => {
    const r = parseFoodList(JSON.stringify(valid({ extra: 1, items: [{ id: 'a', name: 'A', meals: ['lunch'], mystery: true }] })));
    expect(r.ok).toBe(true);
    expect(r.data.items[0]).not.toHaveProperty('mystery');
    expect(r.data).not.toHaveProperty('extra');
  });

  it('reports invalid JSON', () => {
    const r = parseFoodList('{nope');
    expect(r.ok).toBe(false);
    expect(r.errors[0]).toMatch(/Not valid JSON/);
  });

  it('reports the path of a bad field', () => {
    const r = parseFoodList(valid({ items: [{ id: 'a', name: 'A', meals: ['lunch'] }, { id: 'b', name: 'B', meals: ['brunch'] }] }));
    expect(r.ok).toBe(false);
    expect(r.errors.join('\n')).toMatch(/items\[1\]\.meals\[0\]/);
  });

  it('rejects a wrong version, empty items, bad price, bad day', () => {
    expect(parseFoodList(valid({ version: 2 })).ok).toBe(false);
    expect(parseFoodList(valid({ items: [] })).ok).toBe(false);
    expect(parseFoodList(valid({ items: [{ id: 'a', name: 'A', meals: ['lunch'], price: 4 }] })).ok).toBe(false);
    expect(parseFoodList(valid({ items: [{ id: 'a', name: 'A', meals: ['lunch'], days: ['funday'] }] })).ok).toBe(false);
  });

  it('rejects empty meals', () => {
    expect(parseFoodList(valid({ items: [{ id: 'a', name: 'A', meals: [] }] })).ok).toBe(false);
  });

  it('rejects duplicate ids', () => {
    const item = { id: 'a', name: 'A', meals: ['lunch'] };
    const r = parseFoodList(valid({ items: [item, item] }));
    expect(r.ok).toBe(false);
    expect(r.errors[0]).toMatch(/items\[1\]\.id: duplicate id "a"/);
  });

  it('enforces the item and size limits', () => {
    const many = Array.from({ length: MAX_ITEMS + 1 }, (_, i) => ({ id: String(i), name: 'x', meals: ['lunch'] }));
    expect(parseFoodList(valid({ items: many })).ok).toBe(false);
    expect(parseFoodList('x'.repeat(1_000_001)).errors[0]).toMatch(/too large/);
  });

  it('caps the number of reported errors', () => {
    const bad = Array.from({ length: 20 }, (_, i) => ({ id: String(i), name: '', meals: ['lunch'] }));
    const r = parseFoodList(valid({ items: bad }));
    expect(r.errors).toHaveLength(6);
    expect(r.errors.at(-1)).toMatch(/and 15 more/);
  });
});

describe('listToJson', () => {
  it('round-trips through the parser', () => {
    const r = parseFoodList(listToJson(sample));
    expect(r.ok).toBe(true);
    expect(r.data).toEqual(sample);
  });
});
