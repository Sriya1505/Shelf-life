const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const env = require('./config/env');
const { errorHandler, notFound } = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const householdRoutes = require('./routes/householdRoutes');
const itemRoutes = require('./routes/itemRoutes');
const recipeRoutes = require('./routes/recipeRoutes');
const reportRoutes = require('./routes/reportRoutes');
const shoppingRoutes = require('./routes/shoppingRoutes');

/**
 * The Express app is built here and exported WITHOUT listening, so Supertest
 * can drive it in-process against an in-memory MongoDB.
 */
function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: env.clientOrigin.split(',').map((s) => s.trim()) }));
  app.use(express.json({ limit: '10kb' }));
  if (env.nodeEnv !== 'test') app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));

  app.get('/api/health', (_req, res) => {
    res.json({ success: true, message: 'ShelfLife API is healthy', data: { time: new Date() } });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/households', householdRoutes);
  app.use('/api/items', itemRoutes);
  app.use('/api/recipes', recipeRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/shopping-list', shoppingRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
