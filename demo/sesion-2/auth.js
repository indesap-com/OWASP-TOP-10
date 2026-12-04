'use strict';

const crypto = require('node:crypto');
const { promisify } = require('node:util');
const express = require('express');
const jwt = require('jsonwebtoken');
const { getUserByEmail } = require('./db');

const JWT_ISSUER = 'owasp-session-2-lab';
const JWT_AUDIENCE = 'owasp-session-2-client';
const SCRYPT = { N: 131072, r: 8, p: 1, keylen: 64, maxmem: 256 * 1024 * 1024 };
const SALT_BYTES = 16;
const scryptAsync = promisify(crypto.scrypt);
const GENERIC = { error: 'Invalid credentials' };
const UNAUTHORIZED = { error: 'Unauthorized' };
const DUMMY_RECORD = {
  password_hash: '00'.repeat(SCRYPT.keylen),
  password_salt: '00'.repeat(SALT_BYTES)
};
const validJwtSecret = (value) => typeof value === 'string' && Buffer.byteLength(value) >= 32;

function derivePasswordKey(password, salt) {
  const { keylen, ...options } = SCRYPT;
  return scryptAsync(password, salt, keylen, options);
}

async function hashPassword(password) {
  const salt = crypto.randomBytes(SALT_BYTES);
  const hash = await derivePasswordKey(password, salt);
  return { salt: salt.toString('hex'), hash: hash.toString('hex'), params: { algorithm: 'scrypt', ...SCRYPT } };
}

function isHexOfSize(value, bytes) {
  return typeof value === 'string' && value.length === bytes * 2 && /^[0-9a-f]+$/i.test(value);
}

async function verifyPassword(password, record) {
  const validRecord = isHexOfSize(record?.password_hash, SCRYPT.keylen) &&
    isHexOfSize(record?.password_salt, SALT_BYTES);
  const { password_hash, password_salt } = validRecord ? record : DUMMY_RECORD;
  const expected = Buffer.from(password_hash, 'hex');
  const derived = await derivePasswordKey(password, Buffer.from(password_salt, 'hex'));
  return crypto.timingSafeEqual(expected, derived) && validRecord;
}

function createAuthRouter({ db, jwtSecret, logger = console }) {
  const router = express.Router();
  router.post('/login', async (req, res) => {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) return res.status(400).json(GENERIC);
    try {
      const user = getUserByEmail(db, email);
      if (!await verifyPassword(password, user)) {
        logger.warn?.('login_rejected', { outcome: 'invalid_credentials' });
        return res.status(401).json(GENERIC);
      }
      const token = jwt.sign({ sub: String(user.id), role: user.role }, jwtSecret, { algorithm: 'HS256', expiresIn: '15m', issuer: JWT_ISSUER, audience: JWT_AUDIENCE });
      logger.info?.('login_succeeded', { outcome: 'authenticated' });
      return res.json({ token });
    } catch {
      logger.error?.('login_failed', { outcome: 'internal_error' });
      return res.status(401).json(GENERIC);
    }
  });
  router.get('/me', (req, res) => {
    const header = req.get('authorization') || '';
    if (!header.startsWith('Bearer ')) return res.status(401).json(UNAUTHORIZED);
    try {
      const claims = jwt.verify(header.slice(7), jwtSecret, {
        algorithms: ['HS256'],
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE
      });
      const subject = claims?.sub;
      if (!Number.isSafeInteger(claims?.exp) || typeof subject !== 'string' || !/^[1-9][0-9]*$/.test(subject)) {
        return res.status(401).json(UNAUTHORIZED);
      }
      const userId = Number(subject);
      if (!Number.isSafeInteger(userId)) return res.status(401).json(UNAUTHORIZED);
      const user = db.prepare('SELECT id,email,role,display_name FROM users WHERE id = ?').get(userId);
      if (!user) return res.status(401).json(UNAUTHORIZED);
      return res.json({ id: user.id, email: user.email, role: user.role, display_name: user.display_name });
    } catch {
      return res.status(401).json(UNAUTHORIZED);
    }
  });
  return router;
}

module.exports = { createAuthRouter, hashPassword, verifyPassword, validJwtSecret, JWT_ISSUER, JWT_AUDIENCE, SCRYPT };
