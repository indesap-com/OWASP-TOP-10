'use strict';
const { DatabaseSync } = require('node:sqlite');
const { hashPassword } = require('../../auth');
async function labDb() {
  const db = new DatabaseSync(':memory:');
  db.exec('CREATE TABLE users (id INTEGER PRIMARY KEY,email TEXT UNIQUE,password_hash TEXT,password_salt TEXT,role TEXT,display_name TEXT)');
  for (const [id,email,password,role,name] of [[1,'ana@example.test','Training-Only-2026!','student','Ana Demo'],[2,'admin@example.test','Admin-Only-2026!','admin','Admin Demo']]) {
    const record=await hashPassword(password);
    db.prepare('INSERT INTO users VALUES (?,?,?,?,?,?)').run(id,email,record.hash,record.salt||null,role,name);
  }
  return db;
}
function loggerSpy() { return { entries: [], warn(...args) { this.entries.push(['warn',...args]); }, error(...args) { this.entries.push(['error',...args]); }, info(...args) { this.entries.push(['info',...args]); } }; }
module.exports = { labDb, loggerSpy };
