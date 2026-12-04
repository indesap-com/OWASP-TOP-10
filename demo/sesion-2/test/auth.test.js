'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../main');
const { labDb, loggerSpy } = require('./helpers/lab-db');
const SECRET = 'training-only-secret-that-is-long-enough';
async function withServer(fn) {
  const db = await labDb(); const logger = loggerSpy(); const server = createApp({ db, jwtSecret: SECRET, logger }).listen(0);
  await new Promise((r) => server.once('listening', r));
  try { await fn(`http://127.0.0.1:${server.address().port}`, db, logger); } finally { await new Promise((r) => server.close(r)); db.close(); }
}
test('synthetic account can log in', async () => withServer(async (url) => {
  const res = await fetch(url + '/login', { method: 'POST', headers: {'content-type':'application/json'}, body: JSON.stringify({email:'ana@example.test',password:'Training-Only-2026!'}) });
  assert.equal(res.status, 200); assert.ok((await res.json()).token);
}));
test('bad credentials have same generic response', async () => withServer(async (url) => {
  const call = (email,password) => fetch(url + '/login', {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password})});
  const a=await call('absent@example.test','wrong'), b=await call('ana@example.test','wrong');
  assert.equal(a.status,401); assert.deepEqual(await a.json(),await b.json());
}));
test('missing, array and object credentials are rejected', async () => withServer(async (url) => {
  for (const body of [{}, {email:['ana@example.test'],password:'x'}, {email:{},password:'x'}]) {
    const res=await fetch(url+'/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}); assert.ok(res.status===400 || res.status===401);
  }
}));
test('GET /me rejects requests without a Bearer token', async () => withServer(async (url) => assert.equal((await fetch(url+'/me')).status,401)));
test('current role and allowlisted fields come from SQLite', async () => withServer(async (url,db) => {
  const login=await fetch(url+'/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'ana@example.test',password:'Training-Only-2026!'})}); const {token}=await login.json();
  db.prepare("UPDATE users SET role='admin' WHERE id=1").run(); const res=await fetch(url+'/me',{headers:{authorization:`Bearer ${token}`}}); const body=await res.json();
  assert.equal(body.role,'admin'); assert.deepEqual(Object.keys(body).sort(),['display_name','email','id','role']);
}));
