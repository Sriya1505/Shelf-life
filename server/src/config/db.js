const mongoose = require('mongoose');
const env = require('./env');

mongoose.set('strictQuery', true);

let connectPromise = null;

async function connectDB(uri = env.mongoUri) {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }
  if (!connectPromise) {
    connectPromise = (async () => {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
      // Make sure indexes (unique email, TTL on consumedAt, ...) exist before we serve traffic.
      await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
      return mongoose.connection;
    })().catch((err) => {
      connectPromise = null;
      throw err;
    });
  }
  return connectPromise;
}

async function disconnectDB() {
  connectPromise = null;
  await mongoose.disconnect();
}

module.exports = { connectDB, disconnectDB };
