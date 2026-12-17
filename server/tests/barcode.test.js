const { app, request, useTestDB, createHousehold, auth } = require('./helpers');

useTestDB();

describe('barcode lookup via Open Food Facts', () => {
  const origFetch = global.fetch;

  afterEach(() => {
    global.fetch = origFetch;
  });

  it('returns mapped product fields when Open Food Facts finds a barcode', async () => {
    const { token } = await createHousehold('Aarav', 'Flat 4B');
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        status: 1,
        product: {
          product_name: 'Amul Taaza Toned Milk',
          brands: 'Amul',
          quantity: '1 l',
          categories_tags: ['en:dairies', 'en:milks'],
        },
      }),
    });

    const res = await request(app).get('/api/items/barcode/8901262010023').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      barcode: '8901262010023',
      name: 'Amul Taaza Toned Milk',
      category: 'Dairy',
      quantity: 1,
      unit: 'l',
    });
  });

  it('returns 404 when the barcode is unknown', async () => {
    const { token } = await createHousehold('Aarav', 'Flat 4B');
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ status: 0 }),
    });

    const res = await request(app).get('/api/items/barcode/9999999999999').set(auth(token));
    expect(res.status).toBe(404);
  });

  it('returns 400 for an invalid barcode format', async () => {
    const { token } = await createHousehold('Aarav', 'Flat 4B');
    const res = await request(app).get('/api/items/barcode/abc').set(auth(token));
    expect(res.status).toBe(400);
  });

  it('returns 502 when Open Food Facts is unreachable', async () => {
    const { token } = await createHousehold('Aarav', 'Flat 4B');
    global.fetch = jest.fn().mockRejectedValue(new Error('network down'));

    const res = await request(app).get('/api/items/barcode/8901262010023').set(auth(token));
    expect(res.status).toBe(502);
  });
});
