'use strict';
const test=require('node:test'); const assert=require('node:assert/strict'); const fs=require('node:fs'); const path=require('node:path');
const root=path.resolve(__dirname,'..'), repo=path.resolve(root,'../..');
test('executable manifest is valid, locked and has exact useful dependencies',()=>{
 const pkg=JSON.parse(fs.readFileSync(path.join(root,'package.json'))),lock=JSON.parse(fs.readFileSync(path.join(root,'package-lock.json')));
 assert.ok(pkg.dependencies.express&&pkg.dependencies.jsonwebtoken);assert.ok(Object.values(pkg.dependencies).every(v=>!v.includes('*')));assert.ok(!pkg.dependencies.expresss&&!pkg.dependencies.lodash);assert.equal(lock.packages[''].dependencies.express,pkg.dependencies.express);
});
test('active workflow is scoped, immutable and does not execute remote scripts',()=>{
 const w=fs.readFileSync(path.join(repo,'.github/workflows/session-2-lab.yml'),'utf8');assert.match(w,/demo\/sesion-2\/\*\*/);assert.match(w,/npm ci/);assert.match(w,/npm test/);
 const uses=[...w.matchAll(/uses:\s*[^@\s]+@([a-f0-9]+)/g)];assert.ok(uses.length>=3);assert.ok(uses.every(m=>m[1].length===40));assert.match(w,/gitleaks\/gitleaks-action@/);assert.match(w,/fetch-depth:\s*0/);assert.doesNotMatch(w,/curl[^\n]*\|\s*(ba)?sh/i);assert.doesNotMatch(w,/deploy/i);
});
test('vulnerable workflow remains an inert fixture only',()=>{assert.ok(fs.existsSync(path.join(root,'fixtures/deploy-vulnerable.yml')));assert.doesNotMatch(fs.readFileSync(path.join(repo,'.github/workflows/session-2-lab.yml'),'utf8'),/deploy-vulnerable/);});
