'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

async function createLabDatabase({ path: dbPath = path.join(__dirname, 'data', 'lab.sqlite') } = {}) {
  if (dbPath !== ':memory:') fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
    password_salt TEXT, role TEXT NOT NULL DEFAULT 'student', display_name TEXT NOT NULL
  )`);
  const count = db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
  if (!count) {
    const insert = db.prepare('INSERT INTO users (email,password_hash,password_salt,role,display_name) VALUES (?,?,?,?,?)');
    // These deliberately weak hashes are an isolated teaching baseline.
    const crypto = require('node:crypto');
    const weak = crypto.createHash('sha256').update('Training-Only-2026!').digest('hex');
    insert.run('ana@example.test', weak, null, 'student', 'Ana Demo');
    insert.run('admin@example.test', crypto.createHash('sha256').update('Admin-Only-2026!').digest('hex'), null, 'admin', 'Admin Demo');
  }
  return db;
}

function getUserByEmail(db, email) {
  return db.prepare('SELECT id,email,password_hash,password_salt,role,display_name FROM users WHERE email = ?').get(email);
}

module.exports = { createLabDatabase, getUserByEmail };
