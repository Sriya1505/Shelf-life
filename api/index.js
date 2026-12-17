const createApp = require('../server/src/app');
const { connectDB } = require('../server/src/config/db');
const env = require('../server/src/config/env');

const app = createApp();

module.exports = async (req, res) => {
  const pathOnly = (req.url || '').split('?')[0];
  if (pathOnly === '/api/health') {
    return app(req, res);
  }
  if (!process.env.MONGO_URI && !process.env.MONGODB_URI) {
    return res.status(503).json({
      success: false,
      message: 'MONGO_URI (or MONGODB_URI) environment variable is not configured on this deployment',
      data: null,
    });
  }
  try {
    await connectDB(env.mongoUri);
  } catch (err) {
    console.error('[api] MongoDB connection failed:', err.message);
    const isAuth = /bad auth|authentication failed/i.test(err.message);
    return res.status(503).json({
      success: false,
      message: isAuth
        ? 'MongoDB authentication failed (bad auth). Verify your Atlas Database Access username/password in MONGODB_URI (remove < > brackets and URL-encode special characters).'
        : 'Could not connect to MongoDB. Check Atlas Network Access (allow 0.0.0.0/0) and credentials.',
      data: null,
    });
  }
  return app(req, res);
};
