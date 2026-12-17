// Runs before every test file (jest "setupFiles"), before any app module is required.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';
process.env.ENABLE_CRON = 'false';
process.env.APP_TIMEZONE = 'Asia/Kolkata';
