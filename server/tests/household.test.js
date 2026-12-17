const { app, request, useTestDB, registerUser, createHousehold, joinHousehold, auth } = require('./helpers');

useTestDB();

describe('households', () => {
  it('creates a household with a 6-char invite code and makes the creator owner', async () => {
    const { household, user } = await createHousehold('Owner', 'Flat 9');
    expect(household.name).toBe('Flat 9');
    expect(household.inviteCode).toMatch(/^[A-Z0-9]{6}$/);
    expect(household.members).toHaveLength(1);
    expect(household.members[0].role).toBe('owner');
    expect(household.members[0].user._id).toBe(user._id);
  });

  it('lets another user join with the invite code (case-insensitive)', async () => {
    const owner = await createHousehold();
    const member = await registerUser('Member');
    const res = await request(app)
      .post('/api/households/join')
      .set(auth(member.token))
      .send({ inviteCode: owner.household.inviteCode.toLowerCase() });

    expect(res.status).toBe(200);
    expect(res.body.data.members).toHaveLength(2);
    expect(res.body.data.members.find((m) => m.user._id === member.user._id).role).toBe('member');
  });

  it('returns 404 for an invalid invite code', async () => {
    const user = await registerUser();
    const res = await request(app).post('/api/households/join').set(auth(user.token)).send({ inviteCode: 'ZZZZZZ' });
    expect(res.status).toBe(404);
  });

  it('returns 400 for a malformed invite code', async () => {
    const user = await registerUser();
    const res = await request(app).post('/api/households/join').set(auth(user.token)).send({ inviteCode: 'abc' });
    expect(res.status).toBe(400);
  });

  it('returns 409 when a user already in a household tries to create or join another', async () => {
    const a = await createHousehold('Alpha');
    const b = await createHousehold('Bravo');

    const create = await request(app).post('/api/households').set(auth(a.token)).send({ name: 'Second' });
    expect(create.status).toBe(409);

    const join = await request(app)
      .post('/api/households/join')
      .set(auth(a.token))
      .send({ inviteCode: b.household.inviteCode });
    expect(join.status).toBe(409);
  });

  it('blocks household-scoped routes with 403 until the user has a household', async () => {
    const user = await registerUser();
    const res = await request(app).get('/api/items').set(auth(user.token));
    expect(res.status).toBe(403);
  });

  it('only lets the owner regenerate the invite code', async () => {
    const owner = await createHousehold();
    const member = await joinHousehold(owner.household.inviteCode);

    const denied = await request(app).post('/api/households/invite-code').set(auth(member.token));
    expect(denied.status).toBe(403);

    const ok = await request(app).post('/api/households/invite-code').set(auth(owner.token));
    expect(ok.status).toBe(200);
    expect(ok.body.data.inviteCode).not.toBe(owner.household.inviteCode);
  });

  it('lets a member leave, but not the owner while others remain', async () => {
    const owner = await createHousehold();
    const member = await joinHousehold(owner.household.inviteCode);

    expect((await request(app).post('/api/households/leave').set(auth(owner.token))).status).toBe(409);
    expect((await request(app).post('/api/households/leave').set(auth(member.token))).status).toBe(200);

    const me = await request(app).get('/api/auth/me').set(auth(member.token));
    expect(me.body.data.user.household).toBeNull();
  });
});
