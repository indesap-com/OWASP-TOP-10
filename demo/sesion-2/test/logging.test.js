'use strict';
const test=require('node:test'); const assert=require('node:assert/strict'); const {loggerSpy}=require('./helpers/lab-db');
test('test logger spy can detect sensitive events without needing a vulnerable app',()=>{const l=loggerSpy();l.warn('login_attempt',{password:'training-only'});assert.match(JSON.stringify(l.entries),/training-only/);});
