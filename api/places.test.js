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

  it('clamps and defaults the radius', () => {
    expect(parseQuery({ lat: '25', lng: '121' }).radius).toBe(1500);
    expect(parseQuery({ lat: '25', lng: '121', radius: '999999' }).radius).toBe(5000);
    expect(parseQuery({ lat: '25', lng: '121', radius: '1' }).radius).toBe(100);
  });
});

describe('places handler', () => {
  const req = { method: 'GET', query: { lat: '25.03', lng: '121.56', radius: '1000' } };

  it('calls Google with the key server-side and returns places', async () => {
    const fetchFn = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ places: [{ id: 'p' }] }) });
    const res = mockRes();
    await createHandler({ fetchFn, getKey: () => 'SECRET' })(req, res);
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ places: [{ id: 'p' }] });
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe('https://places.googleapis.com/v1/places:searchNearby');
    expect(init.headers['X-Goog-Api-Key']).toBe('SECRET');
    expect(JSON.parse(init.body).locationRestriction.circle).toEqual({ center: { latitude: 25.03, longitude: 121.56 }, radius: 1000 });
    expect(JSON.stringify(res.body)).not.toContain('SECRET');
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
