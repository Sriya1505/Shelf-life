const dotenv = require('dotenv');

dotenv.config();

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/shelflife',
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  // Timezone the household lives in. Expiry dates are calendar days, so
  // "today" must be computed in the user's zone, not the server's.
  appTimezone: process.env.APP_TIMEZONE || 'Asia/Kolkata',
  enableCron: process.env.ENABLE_CRON !== 'false',
};

if (!env.jwtSecret) {
  if (env.nodeEnv === 'production') {
    throw new Error('JWT_SECRET must be set in production');
  }
  env.jwtSecret = 'dev-only-insecure-secret-change-me';
  // eslint-disable-next-line no-console
  console.warn('[env] JWT_SECRET not set - using an insecure development secret');
}

module.exports = env;
