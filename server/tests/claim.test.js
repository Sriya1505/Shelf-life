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
let alice;
let bob;

beforeEach(async () => {
  owner = await createHousehold('Owner');
  alice = await joinHousehold(owner.household.inviteCode, 'Alice');
  bob = await joinHousehold(owner.household.inviteCode, 'Bob');
});

const claim = (token, id, body = {}) =>
  request(app).patch(`/api/items/${id}/claim`).set(auth(token)).send(body);

describe('PATCH /api/items/:id/claim', () => {
  it('lets a member claim a Use-soon item and records who/when/at-what-status', async () => {
    const item = await addItem(owner.token, { expiryDate: dayFromToday(1) });
    const res = await claim(alice.token, item._id);

    expect(res.status).toBe(200);
    expect(res.body.data.claimedBy.name).toBe('Alice');
    expect(res.body.data.claimedAt).toBeTruthy();
    expect(res.body.data.claimedWhileStatus).toBe('Use soon');
  });

  it('returns 409 with the claimer name when the item is already claimed', async () => {
    const item = await addItem(owner.token, { expiryDate: dayFromToday(1) });
    await claim(alice.token, item._id).expect(200);

    const res = await claim(bob.token, item._id);
    expect(res.status).toBe(409);
    expect(res.body.message).toBe('Already claimed by Alice');
  });

  it("forbids claiming someone else's Fresh item unless it is shared", async () => {
    const item = await addItem(owner.token, { expiryDate: dayFromToday(10) });
    expect((await claim(alice.token, item._id)).status).toBe(403);

    // owner marks it free for anyone
    const share = await claim(owner.token, item._id, { shared: true });
    expect(share.status).toBe(200);
    expect(share.body.data.isShared).toBe(true);

    expect((await claim(alice.token, item._id)).status).toBe(200);
  });

  it('only the owner can toggle shared', async () => {
    const item = await addItem(owner.token);
    expect((await claim(alice.token, item._id, { shared: true })).status).toBe(403);
  });

  it('cannot claim an Expired or consumed item', async () => {
    const expired = await addItem(owner.token, { expiryDate: dayFromToday(-1) });
    expect((await claim(owner.token, expired._id)).status).toBe(409);

    const eaten = await addItem(owner.token);
    await request(app).patch(`/api/items/${eaten._id}/status`).set(auth(owner.token)).send({ status: 'Eaten' });
    expect((await claim(owner.token, eaten._id)).status).toBe(409);
  });

  it('lets the claimer release a claim so someone else can take it', async () => {
    const item = await addItem(owner.token, { expiryDate: dayFromToday(1) });
    await claim(alice.token, item._id).expect(200);

    expect((await request(app).delete(`/api/items/${item._id}/claim`).set(auth(bob.token))).status).toBe(403);
    expect((await request(app).delete(`/api/items/${item._id}/claim`).set(auth(alice.token))).status).toBe(200);
    expect((await claim(bob.token, item._id)).status).toBe(200);
  });

  it('rejects unexpected body fields', async () => {
    const item = await addItem(owner.token, { expiryDate: dayFromToday(1) });
    expect((await claim(alice.token, item._id, { claimedBy: bob.user._id })).status).toBe(400);
  });
});

describe('claim race condition', () => {
  it('two simultaneous claims: exactly one 200 and one 409', async () => {
    const item = await addItem(owner.token, { expiryDate: dayFromToday(1) });

    const results = await Promise.all([claim(alice.token, item._id), claim(bob.token, item._id)]);
    const statuses = results.map((r) => r.status).sort();

    expect(statuses).toEqual([200, 409]);

    const winner = results.find((r) => r.status === 200).body.data.claimedBy._id;
    const stored = await Item.findById(item._id).lean();
    expect(String(stored.claimedBy)).toBe(winner); // DB agrees with the response
  });

  it('ten simultaneous claims: still exactly one winner', async () => {
    const item = await addItem(owner.token, { expiryDate: dayFromToday(1) });
    const tokens = [alice.token, bob.token, owner.token];
    const results = await Promise.all(Array.from({ length: 10 }, (_, i) => claim(tokens[i % 3], item._id)));

    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(9);
  });
});
