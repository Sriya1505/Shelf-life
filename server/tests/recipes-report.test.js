const { seedDatabase } = require('../src/seed/seed');
const { app, request, useTestDB, createHousehold, addItem, dayFromToday, auth } = require('./helpers');
const { signToken } = require('../src/middleware/auth');

useTestDB();

/**
 * Expected results were computed BY HAND from src/seed/data.js
 * (see docs/recipe-ranking-verification.md for the full table).
 */
describe('GET /api/recipes/suggestions (seeded)', () => {
  let users;

  beforeEach(async () => {
    ({ users } = await seedDatabase({ bcryptCost: 4 }));
  });

  it("ranks recipes for Aarav exactly as hand-computed", async () => {
    const res = await request(app).get('/api/recipes/suggestions?limit=12').set(auth(signToken(users.aarav._id)));
    expect(res.status).toBe(200);

    const got = res.body.data.map((r) => [r.title, r.score]);
    expect(got).toEqual([
      ['Cheese Toast', 1.4],
      ['French Toast', 1.4],
      ['Creamy Mushroom Pasta', 1.4],
      ['Banana Smoothie', 1.35],
      ['Chicken Stir-fry', 1.2],
      ['Palak Paneer', 1.033],
      ['Aloo Matar', 1],
      ['Masala Omelette', 0.8],
      ['Tomato Rice', 0.8],
      ['Apple Cinnamon Oats', 0.7],
      ['Cucumber Raita', 0.533],
      ['Lemon Rice', 0.4],
    ]);

    const palak = res.body.data.find((r) => r.title === 'Palak Paneer');
    // Paneer is claimed by Priya, so it is "missing" for Aarav.
    expect(palak.missingIngredients).toEqual(['paneer']);
    expect(palak.urgentIngredients).toEqual(['spinach']);
    expect(palak.matchRatio).toBe(0.83);

    const omelette = res.body.data.find((r) => r.title === 'Masala Omelette');
    // Coriander is Expired, so it doesn't count.
    expect(omelette.missingIngredients).toEqual(['coriander']);
  });

  it('respects claims: Priya gets paneer, loses the mushrooms Aarav claimed', async () => {
    const res = await request(app).get('/api/recipes/suggestions?limit=12').set(auth(signToken(users.priya._id)));
    const score = Object.fromEntries(res.body.data.map((r) => [r.title, r.score]));
    expect(score['Palak Paneer']).toBe(1.4); // 6/6 + 2 urgent (spinach, paneer)
    expect(score['Creamy Mushroom Pasta']).toBe(1.033); // 5/6 + 1 urgent (milk)
  });
});

describe('suggestions matching', () => {
  it('matches case-insensitively and by substring ("AMUL MILK" satisfies "milk")', async () => {
    const owner = await createHousehold();
    const Recipe = require('../src/models/Recipe');
    await Recipe.create({ title: 'Milkshake', ingredients: ['Milk', 'banana'], steps: [], prepTime: 5 });
    await addItem(owner.token, { name: '  AMUL MILK ', expiryDate: dayFromToday(1) });

    const res = await request(app).get('/api/recipes/suggestions').set(auth(owner.token));
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]).toMatchObject({
      title: 'Milkshake',
      matchedIngredients: ['milk'],
      missingIngredients: ['banana'],
      matchRatio: 0.5,
      urgencyBonus: 0.2,
      score: 0.7,
    });
  });
});

describe('GET /api/reports/waste (seeded)', () => {
  it('returns saved vs wasted, waste by category and rescue scores', async () => {
    const { users } = await seedDatabase({ bcryptCost: 4 });
    const res = await request(app).get('/api/reports/waste').set(auth(signToken(users.rohan._id)));

    expect(res.status).toBe(200);
    const r = res.body.data;
    expect(r.saved).toBe(5);
    expect(r.wasted).toBe(3);
    expect(r.wasteRate).toBe(38);
    expect(r.wasteByCategory).toEqual([
      { category: 'Produce', count: 2 },
      { category: 'Dairy', count: 1 },
    ]);
    expect(r.rescueScores.map(({ name, rescued, eaten, wasted }) => ({ name, rescued, eaten, wasted }))).toEqual([
      { name: 'Priya', rescued: 2, eaten: 3, wasted: 0 },
      { name: 'Aarav', rescued: 1, eaten: 1, wasted: 2 },
      { name: 'Rohan', rescued: 1, eaten: 1, wasted: 1 },
    ]);
    expect(r.atRisk).toEqual({ useSoon: 9, expired: 2 });
  });

  it('validates the month parameter', async () => {
    const owner = await createHousehold();
    expect((await request(app).get('/api/reports/waste?month=2026-13').set(auth(owner.token))).status).toBe(400);
    const empty = await request(app).get('/api/reports/waste?month=2020-01').set(auth(owner.token));
    expect(empty.body.data).toMatchObject({ month: '2020-01', saved: 0, wasted: 0, wasteRate: 0 });
  });
});
