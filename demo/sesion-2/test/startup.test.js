'use strict';
const test=require('node:test'); const assert=require('node:assert/strict'); const {createApp}=require('../main'); const {labDb}=require('./helpers/lab-db');
test('server refuses absent or short JWT_SECRET',async()=>{const db=await labDb();try{assert.throws(()=>createApp({db}),/JWT_SECRET/);assert.throws(()=>createApp({db,jwtSecret:'short'}),/JWT_SECRET/);}finally{db.close();}});
