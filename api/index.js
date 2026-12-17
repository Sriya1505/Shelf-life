const createApp = require('../server/src/app');
const { connectDB } = require('../server/src/config/db');
const env = require('../server/src/config/env');

const app = createApp();

module.exports = async (req, res) => {
  if (req.url === '/api/health') {
    return app(req, res);
  }
  if (!process.env.MONGO_URI) {
    return res.status(503).json({
      success: false,
      message: 'MONGO_URI environment variable is not configured on this deployment',
      data: null,
    });
  }
  await connectDB(env.mongoUri);
  return app(req, res);
};
