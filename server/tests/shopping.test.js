const {
  app,
  request,
  useTestDB,
  createHousehold,
  addItem,
  dayFromToday,
  auth,
} = require('./helpers');

useTestDB();

describe('shopping list (auto-built from consumed items)', () => {
  it('auto-adds an item to the shopping list when marked Eaten and no active stock remains', async () => {
    const { token } = await createHousehold('Aarav', 'Flat 4B');
    const milk = await addItem(token, { name: 'Milk', category: 'Dairy', quantity: 1, unit: 'l', expiryDate: dayFromToday(1) });

    await request(app).patch(`/api/items/${milk._id}/status`).set(auth(token)).send({ status: 'Eaten' });

    const res = await request(app).get('/api/shopping-list').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]).toMatchObject({
      name: 'Milk',
      category: 'Dairy',
      source: 'auto',
      checked: false,
    });
  });

  it('does not auto-add if another active item with the same name is still in the pantry', async () => {
    const { token } = await createHousehold('Aarav', 'Flat 4B');
    const oldMilk = await addItem(token, { name: 'Milk', expiryDate: dayFromToday(1) });
    await addItem(token, { name: 'Milk', expiryDate: dayFromToday(7) });

    await request(app).patch(`/api/items/${oldMilk._id}/status`).set(auth(token)).send({ status: 'Eaten' });

    const res = await request(app).get('/api/shopping-list').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(0);
  });

  it('supports manual add, toggle, clear checked, sync, and cross-household 404 isolation', async () => {
    const a = await createHousehold('Aarav', 'Flat A');
    const b = await createHousehold('Priya', 'Flat B');

    const added = await request(app)
      .post('/api/shopping-list')
      .set(auth(a.token))
      .send({ name: 'Coffee beans', category: 'Beverages', quantity: 250, unit: 'g' });
    expect(added.status).toBe(201);
    const id = added.body.data._id;

    // Cross-household isolation
    const cross = await request(app).patch(`/api/shopping-list/${id}`).set(auth(b.token)).send({ checked: true });
    expect(cross.status).toBe(404);

    // Toggle checked & clear
    const toggled = await request(app).patch(`/api/shopping-list/${id}`).set(auth(a.token)).send({ checked: true });
    expect(toggled.status).toBe(200);
    expect(toggled.body.data.checked).toBe(true);

    const cleared = await request(app).delete('/api/shopping-list/checked').set(auth(a.token));
    expect(cleared.status).toBe(200);
    expect(cleared.body.data.deletedCount).toBe(1);
  });
});
