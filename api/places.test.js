import { createHandler, parseQuery } from './places';

function mockRes() {
  const res = { statusCode: 0, body: null };
  res.status = (c) => ((res.statusCode = c), res);
  res.json = (b) => ((res.body = b), res);
  return res;
}

describe('parseQuery', () => {
  it('requires valid coordinates', () => {
    expect(parseQuery({}).error).toBeDefined();
    expect(parseQuery({ lat: '91', lng: '0' }).error).toBeDefined();
    expect(parseQuery({ lat: 'abc', lng: '0' }).error).toBeDefined();
    expect(parseQuery({ lat: '25', lng: '181' }).error).toBeDefined();
  });

  it('only allows 20, 40 or 60 results, as 1 to 3 pages', () => {
    const q = (max) => parseQuery({ lat: '25', lng: '121', max }).pages;
    expect([q(undefined), q('20'), q('40'), q('60'), q('100'), q('x')]).toEqual([1, 1, 2, 3, 1, 1]);
  });

  it('clamps and defaults the radius', () => {
    expect(parseQuery({ lat: '25', lng: '121' }).radius).toBe(1500);
    expect(parseQuery({ lat: '25', lng: '121', radius: '999999' }).radius).toBe(50000);
    expect(parseQuery({ lat: '25', lng: '121', radius: '1' }).radius).toBe(100);
  });
});

describe('area lookup', () => {
  const run = async (places) => {
    const fetchFn = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ places }) });
    const res = mockRes();
    await createHandler({ fetchFn, getKey: () => 'k' })({ method: 'GET', query: { q: ' Taipei 101 ' } }, res);
    return { res, fetchFn };
  };

  it('turns text into coordinates', async () => {
    const { res, fetchFn } = await run([{ id: 'area1', location: { latitude: 25, longitude: 121 }, formattedAddress: 'Xinyi' }]);
    expect(res.body).toEqual({ area: { lat: 25, lng: 121, label: 'Xinyi', placeId: 'area1' } });
    expect(fetchFn.mock.calls[0][0]).toBe('https://places.googleapis.com/v1/places:searchText');
    expect(JSON.parse(fetchFn.mock.calls[0][1].body).textQuery).toBe('Taipei 101');
  });

  it('returns a null area when nothing matches, and rejects empty text', async () => {
    expect((await run(undefined)).res.body).toEqual({ area: null });
    expect(parseQuery({ q: '  ' }).error).toBeDefined();
  });
});

describe('places handler', () => {
  const req = { method: 'GET', query: { lat: '25.03', lng: '121.56', radius: '1000' } };

  const at = (lat, lng) => ({ latitude: lat, longitude: lng });

  it('calls Google with the key server-side and returns places', async () => {
    const fetchFn = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ places: [{ id: 'p', location: at(25.03, 121.56) }] }) });
    const res = mockRes();
    await createHandler({ fetchFn, getKey: () => 'SECRET' })(req, res);
    expect(res.statusCode).toBe(200);
    expect(res.body.places.map((p) => p.id)).toEqual(['p']);
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe('https://places.googleapis.com/v1/places:searchText');
    expect(init.headers['X-Goog-Api-Key']).toBe('SECRET');
    expect(init.headers['X-Goog-FieldMask']).toContain('nextPageToken');
    const body = JSON.parse(init.body);
    expect(body).toMatchObject({ textQuery: 'restaurants', includedType: 'restaurant', pageSize: 20 });
    expect(body.rankPreference).toBe('DISTANCE');
    expect(body.locationBias.circle).toEqual({ center: { latitude: 25.03, longitude: 121.56 }, radius: 1000 });
    expect(JSON.stringify(res.body)).not.toContain('SECRET');
  });

  it('follows page tokens for up to 3 pages and de-duplicates', async () => {
    const page = (ids, next) => ({ ok: true, json: async () => ({ places: ids.map((id) => ({ id, location: at(25.03, 121.56) })), nextPageToken: next }) });
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(page(['a', 'b'], 't1'))
      .mockResolvedValueOnce(page(['b', 'c'], 't2'))
      .mockResolvedValueOnce(page(['d'], 't3'));
    const res = mockRes();
    await createHandler({ fetchFn, getKey: () => 'k' })({ ...req, query: { ...req.query, max: '60' } }, res);
    expect(fetchFn).toHaveBeenCalledTimes(3); // never a 4th, even though a token remains
    expect(JSON.parse(fetchFn.mock.calls[1][1].body).pageToken).toBe('t1');
    expect(JSON.parse(fetchFn.mock.calls[2][1].body).pageToken).toBe('t2');
    expect(res.body.places.map((p) => p.id)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('returns the merged pages nearest first', async () => {
    const page = (list, next) => ({ ok: true, json: async () => ({ places: list.map(([id, lat]) => ({ id, location: at(lat, 121.56) })), nextPageToken: next }) });
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(page([['b', 25.034], ['d', 25.038]], 't'))
      .mockResolvedValueOnce(page([['a', 25.031], ['c', 25.036]]));
    const res = mockRes();
    await createHandler({ fetchFn, getKey: () => 'k' })({ ...req, query: { ...req.query, radius: '2000', max: '40' } }, res);
    expect(res.body.places.map((p) => p.id)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('drops places outside the radius and stops paging once it reaches them', async () => {
    const fetchFn = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        places: [{ id: 'near', location: at(25.031, 121.56) }, { id: 'far', location: at(25.045, 121.575) }],
        nextPageToken: 't', // nearest first, so page 2 would only hold farther places
      }),
    });
    const res = mockRes();
    await createHandler({ fetchFn, getKey: () => 'k' })({ ...req, query: { ...req.query, max: '60' } }, res); // radius 1000 m
    expect(res.body.places.map((p) => p.id)).toEqual(['near']);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('keeps earlier pages if a later page fails, but fails if the first does', async () => {
    const ok = { ok: true, json: async () => ({ places: [{ id: 'a' }], nextPageToken: 't' }) };
    let res = mockRes();
    await createHandler({ fetchFn: vi.fn().mockResolvedValueOnce(ok).mockResolvedValueOnce({ ok: false, status: 500 }), getKey: () => 'k' })(req, res);
    expect(res.statusCode).toBe(200);
    expect(res.body.places.map((p) => p.id)).toEqual(['a']);

    res = mockRes();
    await createHandler({ fetchFn: vi.fn().mockResolvedValue({ ok: false, status: 500 }), getKey: () => 'k' })(req, res);
    expect(res.statusCode).toBe(502);
  });

  it('fails clearly without a key, with bad input, or on upstream errors', async () => {
    const fetchFn = vi.fn();
    let res = mockRes();
    await createHandler({ fetchFn, getKey: () => undefined })(req, res);
    expect(res.statusCode).toBe(500);

    res = mockRes();
    await createHandler({ fetchFn, getKey: () => 'k' })({ method: 'GET', query: {} }, res);
    expect(res.statusCode).toBe(400);

    res = mockRes();
    await createHandler({ fetchFn, getKey: () => 'k' })({ method: 'POST', query: {} }, res);
    expect(res.statusCode).toBe(405);
    expect(fetchFn).not.toHaveBeenCalled();

    res = mockRes();
    await createHandler({ fetchFn: vi.fn().mockResolvedValue({ ok: false, status: 403 }), getKey: () => 'k' })(req, res);
    expect(res.statusCode).toBe(502);
    expect(res.body.error).not.toMatch(/key/i);
  });
});
