const {
  app,
  request,
  useTestDB,
  createHousehold,
  joinHousehold,
  addItem,
  dayFromToday,
  auth,
} = require('./helpers');

useTestDB();

/**
 * Household isolation: a user from household B must not be able to see or
 * touch anything in household A. We answer 404 (not 403) for item ids so an
 * attacker can't even confirm the id exists.
 */
let a;
let aMember;
let b;
let itemA;

beforeEach(async () => {
  a = await createHousehold('Alpha', 'House A');
  aMember = await joinHousehold(a.household.inviteCode, 'AlphaMate');
  b = await createHousehold('Bravo', 'House B');
  itemA = await addItem(a.token, { name: 'Secret cheese', expiryDate: dayFromToday(1), isShared: true });
});

describe('cross-household access', () => {
  it.each([
    ['GET', (id) => request(app).get(`/api/items/${id}`)],
    ['PUT', (id) => request(app).put(`/api/items/${id}`).send({ quantity: 9 })],
    ['DELETE', (id) => request(app).delete(`/api/items/${id}`)],
    ['claim', (id) => request(app).patch(`/api/items/${id}/claim`).send({})],
    ['share', (id) => request(app).patch(`/api/items/${id}/claim`).send({ shared: false })],
    ['release', (id) => request(app).delete(`/api/items/${id}/claim`)],
    ['status', (id) => request(app).patch(`/api/items/${id}/status`).send({ status: 'Wasted' })],
  ])('%s on another household item returns 404', async (_label, makeReq) => {
    const res = await makeReq(itemA._id).set(auth(b.token));
    expect(res.status).toBe(404);
  });

  it('leaves the item untouched after the attempts', async () => {
    await request(app).put(`/api/items/${itemA._id}`).set(auth(b.token)).send({ quantity: 9 });
    await request(app).patch(`/api/items/${itemA._id}/claim`).set(auth(b.token)).send({});
    const res = await request(app).get(`/api/items/${itemA._id}`).set(auth(a.token));
    expect(res.body.data.quantity).toBe(1);
    expect(res.body.data.claimedBy).toBeNull();
  });

  it('lists, radar, suggestions and reports only show your own household', async () => {
    await addItem(b.token, { name: 'Bravo bread', expiryDate: dayFromToday(1) });

    const listB = await request(app).get('/api/items').set(auth(b.token));
    expect(listB.body.data.items.map((i) => i.name)).toEqual(['Bravo bread']);

    const radarB = await request(app).get('/api/items/expiring').set(auth(b.token));
    expect(radarB.body.data.items.map((i) => i.name)).toEqual(['Bravo bread']);

    const listA = await request(app).get('/api/items').set(auth(aMember.token));
    expect(listA.body.data.items.map((i) => i.name)).toEqual(['Secret cheese']);

    await request(app).patch(`/api/items/${itemA._id}/status`).set(auth(a.token)).send({ status: 'Wasted' });
    const reportB = await request(app).get('/api/reports/waste').set(auth(b.token));
    expect(reportB.body.data.wasted).toBe(0);
    expect(reportB.body.data.rescueScores.map((r) => r.name)).toEqual(['Bravo']);
  });
});
