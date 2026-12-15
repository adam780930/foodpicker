import { SourceError } from './errors';
import { createFileSource } from './fileSource';
import { createNearbySource } from './nearbySource';
import { mapPlace, mealsAndDaysFromPeriods } from './places';
import { createRemoteSource } from './remoteSource';

const goodList = { version: 1, name: 'Remote', items: [{ id: 'a', name: 'A', meals: ['lunch'] }] };
const resp = (body, init = {}) => ({ ok: true, status: 200, text: async () => JSON.stringify(body), json: async () => body, ...init });

describe('createFileSource', () => {
  it('loads a valid file', async () => {
    const file = new File([JSON.stringify(goodList)], 'list.json', { type: 'application/json' });
    await expect(createFileSource(file).load()).resolves.toEqual(goodList);
  });

  it('rejects an invalid file with readable errors', async () => {
    const file = new File(['{"version":1,"items":[{"id":"a","name":"A","meals":["brunch"]}]}'], 'bad.json');
    const err = await createFileSource(file).load().catch((e) => e);
    expect(err).toBeInstanceOf(SourceError);
    expect(err.errors[0]).toMatch(/items\[0\]\.meals\[0\]/);
  });

  it('rejects files over 1 MB without reading them', async () => {
    const file = { name: 'big.json', size: 2_000_000 };
    await expect(createFileSource(file).load()).rejects.toThrow(/too large/);
  });
});

describe('createRemoteSource', () => {
  it('loads and validates a remote list', async () => {
    const fetchFn = vi.fn().mockResolvedValue(resp(goodList));
    await expect(createRemoteSource('https://example.com/list.json', fetchFn).load()).resolves.toEqual(goodList);
    expect(fetchFn).toHaveBeenCalledWith('https://example.com/list.json', expect.anything());
  });

  it.each(['not a url', 'ftp://example.com/x.json', 'javascript:alert(1)'])('rejects %s without fetching', async (url) => {
    const fetchFn = vi.fn();
    await expect(createRemoteSource(url, fetchFn).load()).rejects.toThrow(/valid http/);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('reports HTTP errors, network errors and bad payloads', async () => {
    await expect(createRemoteSource('https://x.test/a', vi.fn().mockResolvedValue(resp({}, { ok: false, status: 404 }))).load()).rejects.toThrow(/404/);
    await expect(createRemoteSource('https://x.test/a', vi.fn().mockRejectedValue(new TypeError('x'))).load()).rejects.toThrow(/Could not reach/);
    await expect(createRemoteSource('https://x.test/a', vi.fn().mockResolvedValue(resp({ version: 1 }))).load()).rejects.toBeInstanceOf(SourceError);
  });
});

describe('Places mapping', () => {
  const at = (day, hour, minute = 0) => ({ day, hour, minute });

  it('maps hours to meals and days', () => {
    // Mon-Fri 11:00-21:00 => lunch + dinner, no breakfast
    const periods = [1, 2, 3, 4, 5].map((d) => ({ open: at(d, 11), close: at(d, 21) }));
    expect(mealsAndDaysFromPeriods(periods)).toEqual({ meals: ['lunch', 'dinner'], days: ['mon', 'tue', 'wed', 'thu', 'fri'] });
  });

  it('treats a missing close as open 24h', () => {
    const r = mealsAndDaysFromPeriods([{ open: at(0, 0) }]);
    expect(r.meals).toEqual(['breakfast', 'lunch', 'dinner']);
    expect(r.days).toHaveLength(7);
  });

  it('handles hours that cross midnight and the Saturday->Sunday wrap', () => {
    // Saturday 17:00 -> Sunday 02:00
    expect(mealsAndDaysFromPeriods([{ open: at(6, 17), close: at(0, 2) }])).toEqual({ meals: ['dinner'], days: ['sat'] });
  });

  it('returns null when hours never overlap a meal window', () => {
    expect(mealsAndDaysFromPeriods([{ open: at(1, 23), close: at(2, 3) }])).toBeNull();
  });

  it('maps a full place', () => {
    const place = {
      id: 'p1',
      displayName: { text: 'Pho Place' },
      primaryTypeDisplayName: { text: 'Vietnamese Restaurant' },
      types: ['vietnamese_restaurant', 'restaurant', 'food'],
      priceLevel: 'PRICE_LEVEL_MODERATE',
      regularOpeningHours: { periods: [{ open: at(1, 11), close: at(1, 21) }] },
    };
    expect(mapPlace(place)).toEqual({
      id: 'p1',
      placeId: 'p1',
      name: 'Pho Place',
      cuisine: 'Vietnamese Restaurant',
      meals: ['lunch', 'dinner'],
      days: ['mon'],
      hours: [{ day: 'mon', open: '11:00', close: '21:00' }],
      fastFood: false,
      price: 2,
      tags: ['Vietnamese Restaurant'],
    });
  });

  it('flags fast food, defaults to all meals without hours, and skips unusable places', () => {
    const fast = mapPlace({ id: 'p2', displayName: { text: 'Quick' }, types: ['fast_food_restaurant'] });
    expect(fast.fastFood).toBe(true);
    expect(fast.meals).toEqual(['breakfast', 'lunch', 'dinner']);
    expect(fast).not.toHaveProperty('days');
    expect(fast).not.toHaveProperty('price');
    expect(mapPlace({ displayName: { text: 'No id' } })).toBeNull();
    expect(mapPlace({ id: 'x' })).toBeNull();
  });
});

describe('createNearbySource', () => {
  const getPosition = async () => ({ lat: 25.03, lng: 121.56 });
  const places = [{ id: 'p1', displayName: { text: 'One' }, types: ['restaurant'] }];

  it('passes location to the proxy and returns a valid list', async () => {
    const fetchFn = vi.fn().mockResolvedValue(resp({ places }));
    const list = await createNearbySource({ proxyUrl: '/api/places', getPosition, fetchFn, miles: 10 }).load();
    expect(fetchFn.mock.calls[0][0]).toBe('/api/places?lat=25.03&lng=121.56&radius=16093&max=20');
    expect(list.items.map((i) => i.id)).toEqual(['p1']);
    expect(list.name).toBe('Nearby restaurants');
    expect(list.origin).toBeUndefined(); // the device location is never stored
  });

  it('asks the proxy for the chosen number of results', async () => {
    const fetchFn = vi.fn().mockResolvedValue(resp({ places }));
    await createNearbySource({ getPosition, fetchFn, limit: 60 }).load();
    expect(fetchFn.mock.calls[0][0]).toContain('max=60');
  });

  it('searches a typed area without asking for the device location', async () => {
    const area = { lat: 1, lng: 2, label: 'Main St, Springfield' };
    const fetchFn = vi.fn().mockResolvedValueOnce(resp({ area })).mockResolvedValueOnce(resp({ places }));
    const locate = vi.fn();
    const list = await createNearbySource({ area: ' main st ', miles: 20, getPosition: locate, fetchFn }).load();
    expect(fetchFn.mock.calls.map((c) => c[0])).toEqual(['/api/places?q=main+st', '/api/places?lat=1&lng=2&radius=32187&max=20']);
    expect(list.name).toBe('Within 20 mi of Main St, Springfield');
    expect(list.origin).toEqual({ lat: 1, lng: 2, label: 'Main St, Springfield' }); // a typed area is the directions origin
    expect(locate).not.toHaveBeenCalled();
  });

  it('says when an area cannot be found', async () => {
    const fetchFn = vi.fn().mockResolvedValue(resp({ area: null }));
    await expect(createNearbySource({ area: 'nowhere', fetchFn }).load()).rejects.toThrow(/Couldn't find "nowhere"/);
  });

  it('reports proxy failures, empty results and location errors', async () => {
    const load = (fetchFn, pos = getPosition) => createNearbySource({ getPosition: pos, fetchFn }).load();
    await expect(load(vi.fn().mockResolvedValue(resp({}, { ok: false, status: 404 })))).rejects.toThrow(/404.*proxy/);
    await expect(load(vi.fn().mockResolvedValue(resp({ places: [] })))).rejects.toThrow(/No restaurants/);
    await expect(load(vi.fn().mockRejectedValue(new Error('x')))).rejects.toThrow(/Could not reach/);
    await expect(load(vi.fn(), async () => { throw new SourceError('Location permission was denied'); })).rejects.toThrow(/denied/);
  });
});
