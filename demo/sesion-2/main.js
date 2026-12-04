'use strict';

const express = require('express');
const { createLabDatabase } = require('./db');
const { createAuthRouter, hashPassword, validJwtSecret } = require('./auth');

function createApp({ db, jwtSecret, logger = console } = {}) {
  if (!validJwtSecret(jwtSecret)) throw new Error('JWT_SECRET must contain at least 32 characters');
  if (!db) throw new Error('A database connection is required');
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));
  app.use(createAuthRouter({ db, jwtSecret, logger }));
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    const reason = err?.type === 'entity.parse.failed' ? 'invalid_json' : 'internal_error';
    logger.error?.('request_failed', { reason });
    return res.status(500).json({ error: 'Internal server error' });
  });
  return app;
}

async function start() {
  const db = await createLabDatabase({ hashPassword });
  const app = createApp({ db, jwtSecret: process.env.JWT_SECRET });
  const server = app.listen(Number(process.env.PORT) || 3001, () => console.log(`Session 2 lab listening on ${server.address().port}`));
  return { app, db, server };
}

if (require.main === module) {
  start().catch((err) => { console.error(`Startup failed: ${err.message}`); process.exitCode = 1; });
}

module.exports = { createApp, start };
