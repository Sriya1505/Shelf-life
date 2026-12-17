const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const createApp = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const { todayUTC, addDays, toDateOnlyString } = require('../src/utils/dates');

let mongod;
const app = createApp();

/** Call at the top of each test file: in-memory MongoDB, wiped between tests. */
function useTestDB() {
  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    await connectDB(mongod.getUri());
  });

  afterEach(async () => {
    const { collections } = mongoose.connection;
    await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
  });

  afterAll(async () => {
    await disconnectDB();
    await mongod?.stop();
  });
}

let counter = 0;

async function registerUser(name = 'User') {
  counter += 1;
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name, email: `${name.toLowerCase()}${counter}@test.dev`, password: 'Password123!' });
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { token: res.body.data.token, user: res.body.data.user };
}

/** Owner + household. Returns { token, user, household }. */
async function createHousehold(name = 'Owner', householdName = 'Test Flat') {
  const owner = await registerUser(name);
  const res = await request(app)
    .post('/api/households')
    .set('Authorization', `Bearer ${owner.token}`)
    .send({ name: householdName });
  if (res.status !== 201) throw new Error(`household failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { ...owner, household: res.body.data };
}

async function joinHousehold(inviteCode, name = 'Member') {
  const member = await registerUser(name);
  const res = await request(app)
    .post('/api/households/join')
    .set('Authorization', `Bearer ${member.token}`)
    .send({ inviteCode });
  if (res.status !== 200) throw new Error(`join failed: ${res.status} ${JSON.stringify(res.body)}`);
  return member;
}

/** "YYYY-MM-DD" n days from today (in APP_TIMEZONE). */
function dayFromToday(n) {
  return toDateOnlyString(addDays(todayUTC(), n));
}

async function addItem(token, overrides = {}) {
  const res = await request(app)
    .post('/api/items')
    .set('Authorization', `Bearer ${token}`)
    .send({
      name: 'Milk',
      category: 'Dairy',
      quantity: 1,
      unit: 'l',
      location: 'fridge',
      expiryDate: dayFromToday(5),
      ...overrides,
    });
  if (res.status !== 201) throw new Error(`addItem failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.data;
}

const auth = (token) => ({ Authorization: `Bearer ${token}` });

module.exports = {
  app,
  request,
  useTestDB,
  registerUser,
  createHousehold,
  joinHousehold,
  addItem,
  dayFromToday,
  auth,
};
