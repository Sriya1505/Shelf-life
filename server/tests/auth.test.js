const { app, request, useTestDB, registerUser, auth } = require('./helpers');

useTestDB();

describe('POST /api/auth/register', () => {
  it('creates a user, returns a token and never exposes passwordHash', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Asha', email: 'ASHA@Example.com', password: 'Password123!' });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toEqual(expect.any(String));
    expect(res.body.data.user.email).toBe('asha@example.com'); // normalised
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash/);
  });

  it('returns 409 for a duplicate email (case-insensitive)', async () => {
    const body = { name: 'Asha', email: 'asha@example.com', password: 'Password123!' };
    await request(app).post('/api/auth/register').send(body).expect(201);
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...body, email: 'Asha@Example.com' });
    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });

  it.each([
    [{ name: 'A', email: 'a@b.co', password: 'Password123!' }, 'name'],
    [{ name: 'Asha', email: 'not-an-email', password: 'Password123!' }, 'email'],
    [{ name: 'Asha', email: 'a@b.co', password: 'short' }, 'password'],
    [{}, 'name'],
  ])('returns 400 with field errors for invalid input %#', async (body, field) => {
    const res = await request(app).post('/api/auth/register').send(body);
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Validation failed');
    expect(res.body.errors.map((e) => e.field)).toContain(field);
  });

  it('rejects NoSQL-injection style objects in place of strings', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: { $gt: '' }, password: { $gt: '' } });
    expect(res.status).toBe(400);
  });

  it('returns 400 for malformed JSON', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .set('Content-Type', 'application/json')
      .send('{"name": "oops"');
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Malformed JSON body');
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(async () => {
    await request(app)
      .post('/api/auth/register')
      .send({ name: 'Asha', email: 'asha@example.com', password: 'Password123!' });
  });

  it('logs in with correct credentials', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'asha@example.com', password: 'Password123!' });
    expect(res.status).toBe(200);
    expect(res.body.data.token).toEqual(expect.any(String));
    expect(res.body.data.user.passwordHash).toBeUndefined();
  });

  it('gives the same 401 message for wrong password and unknown email', async () => {
    const wrongPw = await request(app)
      .post('/api/auth/login')
      .send({ email: 'asha@example.com', password: 'WrongPassword!' });
    const unknown = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'Password123!' });

    expect(wrongPw.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrongPw.body.message).toBe(unknown.body.message);
  });
});

describe('protected routes', () => {
  it('returns 401 without a token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('returns 401 with a forged token', async () => {
    const res = await request(app).get('/api/auth/me').set(auth('not.a.jwt'));
    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Invalid authentication token');
  });

  it('returns the current user for a valid token', async () => {
    const { token, user } = await registerUser('Ravi');
    const res = await request(app).get('/api/auth/me').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.data.user._id).toBe(user._id);
    expect(res.body.data.household).toBeNull();
  });

  it('returns 404 JSON for unknown routes', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });
});
