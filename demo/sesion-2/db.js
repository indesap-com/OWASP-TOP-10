'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const TRAINING_USERS = [
  ['ana@example.test', 'Training-Only-2026!', 'student', 'Ana Demo'],
  ['admin@example.test', 'Admin-Only-2026!', 'admin', 'Admin Demo']
];

async function seedTrainingUsers(db, hashPassword) {
  const records = [];
  for (const [email, password, role, name] of TRAINING_USERS) {
    const { hash, salt } = await hashPassword(password);
    records.push([email, hash, salt || null, role, name]);
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    if (db.prepare('SELECT COUNT(*) AS n FROM users').get().n === 0) {
      const insert = db.prepare('INSERT INTO users (email,password_hash,password_salt,role,display_name) VALUES (?,?,?,?,?)');
      for (const record of records) insert.run(...record);
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

async function upgradeTrainingUsers(db, hashPassword) {
  const upgrade = db.prepare(`UPDATE users SET password_hash = ?, password_salt = ?
    WHERE id = ? AND password_salt IS NULL AND password_hash = ?`);
  for (const [email, password] of TRAINING_USERS) {
    const user = getUserByEmail(db, email);
    if (user?.password_salt !== null) continue;

    // Match only the known starter records. Login never accepts these legacy hashes.
    const legacyHash = createHash('sha256').update(password).digest('hex');
    if (user.password_hash !== legacyHash) continue;
    const { hash, salt } = await hashPassword(password);
    if (salt) upgrade.run(hash, salt, user.id, legacyHash);
  }
}

async function createLabDatabase({
  path: dbPath = path.join(__dirname, 'data', 'lab.sqlite'),
  hashPassword = require('./auth').hashPassword
} = {}) {
  if (dbPath !== ':memory:') fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  try {
    db.exec(`CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
      password_salt TEXT, role TEXT NOT NULL DEFAULT 'student', display_name TEXT NOT NULL
    )`);
    const count = db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
    if (count === 0) await seedTrainingUsers(db, hashPassword);
    else await upgradeTrainingUsers(db, hashPassword);
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

function getUserByEmail(db, email) {
  return db.prepare('SELECT id,email,password_hash,password_salt,role,display_name FROM users WHERE email = ?').get(email);
}

module.exports = { createLabDatabase, getUserByEmail };
