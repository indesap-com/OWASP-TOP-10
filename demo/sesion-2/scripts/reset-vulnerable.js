'use strict';

// Restores the authentication starter and the editable exercise cases.
const fs = require('node:fs');
const path = require('node:path');

const authPath = path.resolve(__dirname, '..', 'auth.js');
const scenariosPath = path.resolve(__dirname, '..', 'fixtures', 'katas');
const vulnerableAuth = String.raw`'use strict';

const crypto = require('node:crypto');
const express = require('express');
const jwt = require('jsonwebtoken');
const { getUserByEmail } = require('./db');

const JWT_ISSUER = 'owasp-session-2-lab';
const JWT_AUDIENCE = 'owasp-session-2-client';
const SCRYPT = { N: 131072, r: 8, p: 1, keylen: 64, maxmem: 256 * 1024 * 1024 };
const GENERIC = { error: 'Invalid credentials' };
const validJwtSecret = (value) => typeof value === 'string' && Buffer.byteLength(value) >= 32;

// INTENTIONALLY VULNERABLE STARTER: SHA-256 is fast and has no per-user salt.
async function hashPassword(password, { salt } = {}) {
  return { salt: salt || '', hash: crypto.createHash('sha256').update(password).digest('hex'), params: { algorithm: 'sha256' } };
}
async function verifyPassword(password, record) {
  return hashPassword(password).then(({ hash }) => hash === record.password_hash);
}

function createAuthRouter({ db, jwtSecret, logger = console }) {
  const router = express.Router();
  router.post('/login', async (req, res) => {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) return res.status(400).json(GENERIC);
    logger.warn?.('login_attempt', { email, password }); // KATA: sensitive value in logs
    try {
      const user = getUserByEmail(db, email);
      const hash = crypto.createHash('sha256').update(password).digest('hex');
      if (!user || hash !== user.password_hash) return res.status(401).json(GENERIC);
      const token = jwt.sign({ sub: String(user.id), role: user.role }, jwtSecret, { algorithm: 'HS256', expiresIn: '15m', issuer: JWT_ISSUER, audience: JWT_AUDIENCE });
      return res.json({ token });
    } catch (err) {
      logger.error?.('login_failed', { error: String(err?.message || 'unknown') });
      return res.status(401).json(GENERIC);
    }
  });
  router.get('/me', (req, res) => {
    const header = req.get('authorization') || '';
    if (!header.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
    try {
      const claims = jwt.decode(header.slice(7)); // KATA: decode does not validate signature
      const user = claims && db.prepare('SELECT id,email,role,display_name FROM users WHERE id = ?').get(Number(claims.sub));
      if (!user) return res.status(401).json({ error: 'Unauthorized' });
      return res.json({ id: user.id, email: user.email, role: user.role, display_name: user.display_name });
    } catch {
      return res.status(401).json({ error: 'Unauthorized' });
    }
  });
  return router;
}

module.exports = { createAuthRouter, hashPassword, verifyPassword, validJwtSecret, JWT_ISSUER, JWT_AUDIENCE, SCRYPT };
`;

const starter = JSON.parse(fs.readFileSync(path.join(scenariosPath, 'starter.json'), 'utf8'));
fs.writeFileSync(authPath, vulnerableAuth, 'utf8');
for (const id of ['A06', 'A03', 'A08']) {
  fs.writeFileSync(path.join(scenariosPath, `${id}.json`), `${JSON.stringify(starter[id], null, 2)}\n`, 'utf8');
}
console.log('Sesión 2 restablecida al starter vulnerable de autenticación.');
console.log('Restaurado: SHA-256 sin sal, credenciales en logs y JWT leído con decode sin validar.');
console.log('También se restauraron los casos editables A06, A03 y A08.');
