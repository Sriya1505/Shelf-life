/* eslint-disable no-console */
const env = require('./src/config/env');
const createApp = require('./src/app');
const { connectDB, disconnectDB } = require('./src/config/db');
const { runExpiryUpdate, scheduleExpiryJob } = require('./src/jobs/expiryJob');

async function start() {
  await connectDB();
  console.log('[db] connected');

  if (env.enableCron) {
    // Catch up immediately in case the server was down at 00:05.
    const r = await runExpiryUpdate();
    console.log(`[expiryJob] startup run: ${r.useSoon} -> Use soon, ${r.expired} -> Expired`);
    scheduleExpiryJob();
  }

  const server = createApp().listen(env.port, () => {
    console.log(`[api] ShelfLife listening on http://localhost:${env.port}`);
  });

  const shutdown = async (signal) => {
    console.log(`[api] ${signal} received, shutting down`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

process.on('unhandledRejection', (reason) => {
  console.error('[fatal] unhandled rejection', reason);
  process.exit(1);
});

start().catch((err) => {
  console.error('[fatal] failed to start', err.message);
  process.exit(1);
});
