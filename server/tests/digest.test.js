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
const Recipe = require('../src/models/Recipe');
const { runWeeklyDigestJob } = require('../src/services/digestService');

useTestDB();

describe('weekly email digest', () => {
  const origKey = process.env.RESEND_API_KEY;
  const origFetch = global.fetch;

  afterEach(() => {
    if (origKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = origKey;
    global.fetch = origFetch;
  });

  it('builds a household-scoped weekly digest preview with expiring items and top recipes', async () => {
    const a = await createHousehold('Aarav', 'Flat 4B');
    await joinHousehold(a.household.inviteCode, 'Priya');
    await addItem(a.token, { name: 'Milk', expiryDate: dayFromToday(1) });
    await addItem(a.token, { name: 'Coriander', expiryDate: dayFromToday(-1) });
    await Recipe.create({
      title: 'Quick Milk Chai',
      ingredients: ['milk', 'tea'],
      steps: ['Boil milk and tea.'],
      prepTime: 5,
      tags: ['drink'],
    });

    const res = await request(app).get('/api/reports/digest').set(auth(a.token));
    expect(res.status).toBe(200);
    expect(res.body.data.recipients).toHaveLength(2);
    expect(res.body.data.summary.expiringSoon.map((i) => i.name)).toEqual(['Milk']);
    expect(res.body.data.summary.expired.map((i) => i.name)).toEqual(['Coriander']);
    expect(res.body.data.summary.topRecipes[0].title).toBe('Quick Milk Chai');
  });

  it('returns preview mode when RESEND_API_KEY is unset, and sends via Resend when configured', async () => {
    const a = await createHousehold('Aarav', 'Flat 4B');
    await addItem(a.token, { name: 'Paneer', expiryDate: dayFromToday(2) });

    delete process.env.RESEND_API_KEY;
    const preview = await request(app).post('/api/reports/digest/send').set(auth(a.token));
    expect(preview.status).toBe(200);
    expect(preview.body.data.sent).toBe(false);
    expect(preview.body.data.mode).toBe('preview');

    process.env.RESEND_API_KEY = 're_test_123';
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ id: 'email_123' }),
    });
    const live = await request(app).post('/api/reports/digest/send').set(auth(a.token));
    expect(live.status).toBe(200);
    expect(live.body.data.sent).toBe(true);
    expect(live.body.data.mode).toBe('email');
    expect(live.body.data.emailId).toBe('email_123');

    const jobResult = await runWeeklyDigestJob();
    expect(jobResult.householdsProcessed).toBe(1);
  });
});
