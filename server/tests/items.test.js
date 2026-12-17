const Item = require('../src/models/Item');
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

let owner;
let member;

beforeEach(async () => {
  owner = await createHousehold('Owner');
  member = await joinHousehold(owner.household.inviteCode, 'Member');
});

describe('POST /api/items validation', () => {
  it.each([
    ['quantity 0', { quantity: 0 }, 'quantity'],
    ['negative quantity', { quantity: -2 }, 'quantity'],
    ['impossible date', { expiryDate: '2026-02-30' }, 'expiryDate'],
    ['garbage date', { expiryDate: 'tomorrow' }, 'expiryDate'],
    ['bad unit', { unit: 'bucket' }, 'unit'],
    ['bad location', { location: 'garage' }, 'location'],
    ['empty name', { name: '   ' }, 'name'],
  ])('rejects %s with 400', async (_label, override, field) => {
    const res = await request(app)
      .post('/api/items')
      .set(auth(owner.token))
      .send({ name: 'Milk', quantity: 1, unit: 'l', location: 'fridge', expiryDate: dayFromToday(3), ...override });
    expect(res.status).toBe(400);
    expect(res.body.errors.map((e) => e.field)).toContain(field);
  });

  it('does not let the client set status, owner or household', async () => {
    const res = await request(app)
      .post('/api/items')
      .set(auth(owner.token))
      .send({ name: 'Milk', quantity: 1, expiryDate: dayFromToday(3), status: 'Eaten', owner: member.user._id });
    expect(res.status).toBe(400); // .strict() rejects unknown keys
  });
});

describe('item CRUD', () => {
  it('creates an item with server-derived status, owner and no consumedAt', async () => {
    const soon = await addItem(owner.token, { expiryDate: dayFromToday(2) });
    const fresh = await addItem(owner.token, { expiryDate: dayFromToday(10) });
    const today = await addItem(owner.token, { expiryDate: dayFromToday(0) });
    const past = await addItem(owner.token, { expiryDate: dayFromToday(-1) });

    expect(soon.status).toBe('Use soon');
    expect(soon.daysLeft).toBe(2);
    expect(fresh.status).toBe('Fresh');
    expect(today.status).toBe('Use soon'); // expiring today is still usable
    expect(past.status).toBe('Expired');
    expect(soon.owner.name).toBe('Owner');

    const raw = await Item.findById(soon._id).lean();
    expect(raw).not.toHaveProperty('consumedAt'); // TTL must not be armed on creation
  });

  it('lists with filters and pagination', async () => {
    await addItem(owner.token, { name: 'Milk', location: 'fridge', expiryDate: dayFromToday(5) });
    await addItem(owner.token, { name: 'Rice', location: 'shelf', category: 'Grains', unit: 'kg', expiryDate: dayFromToday(60) });
    await addItem(member.token, { name: 'Peas', location: 'freezer', category: 'Frozen', unit: 'g', expiryDate: dayFromToday(1) });

    const all = await request(app).get('/api/items').set(auth(owner.token));
    expect(all.status).toBe(200);
    expect(all.body.data.items.map((i) => i.name)).toEqual(['Peas', 'Milk', 'Rice']); // by expiry
    expect(all.body.data.pagination.total).toBe(3);

    const shelf = await request(app).get('/api/items?location=shelf').set(auth(owner.token));
    expect(shelf.body.data.items.map((i) => i.name)).toEqual(['Rice']);

    const mine = await request(app).get('/api/items?mine=true').set(auth(member.token));
    expect(mine.body.data.items.map((i) => i.name)).toEqual(['Peas']);

    const page2 = await request(app).get('/api/items?limit=2&page=2').set(auth(owner.token));
    expect(page2.body.data.items).toHaveLength(1);
    expect(page2.body.data.pagination.pages).toBe(2);

    const bad = await request(app).get('/api/items?limit=1000').set(auth(owner.token));
    expect(bad.status).toBe(400);
  });

  it('updates fields and recomputes status when the expiry date changes', async () => {
    const item = await addItem(owner.token, { expiryDate: dayFromToday(10) });
    const res = await request(app)
      .put(`/api/items/${item._id}`)
      .set(auth(owner.token))
      .send({ quantity: 2, expiryDate: dayFromToday(1) });
    expect(res.status).toBe(200);
    expect(res.body.data.quantity).toBe(2);
    expect(res.body.data.status).toBe('Use soon');
  });

  it("forbids a regular member from editing or deleting someone else's item", async () => {
    const item = await addItem(owner.token);
    const put = await request(app).put(`/api/items/${item._id}`).set(auth(member.token)).send({ quantity: 5 });
    const del = await request(app).delete(`/api/items/${item._id}`).set(auth(member.token));
    expect(put.status).toBe(403);
    expect(del.status).toBe(403);
  });

  it('lets the household owner delete any item', async () => {
    const item = await addItem(member.token);
    const res = await request(app).delete(`/api/items/${item._id}`).set(auth(owner.token));
    expect(res.status).toBe(200);
    expect(await Item.countDocuments()).toBe(0);
  });

  it('returns 400 for a malformed id and 404 for a well-formed unknown id', async () => {
    expect((await request(app).get('/api/items/not-an-id').set(auth(owner.token))).status).toBe(400);
    expect((await request(app).get('/api/items/64b000000000000000000000').set(auth(owner.token))).status).toBe(404);
  });
});

describe('PATCH /api/items/:id/status', () => {
  it('marks Eaten, sets consumedAt/consumedBy, and hides it from the default list', async () => {
    const item = await addItem(owner.token);
    const res = await request(app)
      .patch(`/api/items/${item._id}/status`)
      .set(auth(owner.token))
      .send({ status: 'Eaten' });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('Eaten');
    expect(res.body.data.consumedAt).toBeTruthy();
    expect(res.body.data.consumedBy.name).toBe('Owner');

    const list = await request(app).get('/api/items').set(auth(owner.token));
    expect(list.body.data.items).toHaveLength(0);
  });

  it('returns 409 if the item is already consumed', async () => {
    const item = await addItem(owner.token);
    await request(app).patch(`/api/items/${item._id}/status`).set(auth(owner.token)).send({ status: 'Wasted' });
    const again = await request(app)
      .patch(`/api/items/${item._id}/status`)
      .set(auth(owner.token))
      .send({ status: 'Eaten' });
    expect(again.status).toBe(409);
  });

  it('only allows the owner or the claimer', async () => {
    const item = await addItem(owner.token, { expiryDate: dayFromToday(1) }); // Use soon -> claimable
    const denied = await request(app)
      .patch(`/api/items/${item._id}/status`)
      .set(auth(member.token))
      .send({ status: 'Eaten' });
    expect(denied.status).toBe(403);

    await request(app).patch(`/api/items/${item._id}/claim`).set(auth(member.token)).send({}).expect(200);
    const ok = await request(app)
      .patch(`/api/items/${item._id}/status`)
      .set(auth(member.token))
      .send({ status: 'Eaten' });
    expect(ok.status).toBe(200);
    expect(ok.body.data.rescued).toBe(true); // eaten after being claimed while Use soon
  });

  it.each([['Fresh'], ['Expired'], ['eaten'], [undefined]])('rejects status %p', async (status) => {
    const item = await addItem(owner.token);
    const res = await request(app).patch(`/api/items/${item._id}/status`).set(auth(owner.token)).send({ status });
    expect(res.status).toBe(400);
  });
});

describe('GET /api/items/expiring', () => {
  it('returns items within N days, most urgent first, excluding consumed and (by default) expired', async () => {
    await addItem(owner.token, { name: 'In 3', expiryDate: dayFromToday(3) });
    await addItem(owner.token, { name: 'Today', expiryDate: dayFromToday(0) });
    await addItem(owner.token, { name: 'In 1', expiryDate: dayFromToday(1) });
    await addItem(owner.token, { name: 'In 4', expiryDate: dayFromToday(4) });
    await addItem(owner.token, { name: 'Yesterday', expiryDate: dayFromToday(-1) });
    const eaten = await addItem(owner.token, { name: 'Eaten', expiryDate: dayFromToday(1) });
    await request(app).patch(`/api/items/${eaten._id}/status`).set(auth(owner.token)).send({ status: 'Eaten' });

    const res = await request(app).get('/api/items/expiring?days=3').set(auth(owner.token));
    expect(res.status).toBe(200);
    expect(res.body.data.items.map((i) => i.name)).toEqual(['Today', 'In 1', 'In 3']);
    expect(res.body.data.items.map((i) => i.daysLeft)).toEqual([0, 1, 3]);

    const withExpired = await request(app).get('/api/items/expiring?days=3&includeExpired=true').set(auth(owner.token));
    expect(withExpired.body.data.items.map((i) => i.name)).toEqual(['Yesterday', 'Today', 'In 1', 'In 3']);
  });

  it('validates the days parameter', async () => {
    expect((await request(app).get('/api/items/expiring?days=-1').set(auth(owner.token))).status).toBe(400);
    expect((await request(app).get('/api/items/expiring?days=abc').set(auth(owner.token))).status).toBe(400);
  });
});
