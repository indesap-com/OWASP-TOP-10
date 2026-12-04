'use strict';
const test=require('node:test'); const assert=require('node:assert/strict');
const {createApp}=require('../main'); const {labDb,loggerSpy}=require('./helpers/lab-db');
test('internal exception returns generic body and logs detail only internally',async()=>{
 const db=await labDb(),logger=loggerSpy(),app=createApp({db,jwtSecret:'training-only-secret-long-enough-123',logger});
 const server=app.listen(0); await new Promise(r=>server.once('listening',r));
 try { const res=await fetch(`http://127.0.0.1:${server.address().port}/login`,{method:'POST',headers:{'content-type':'application/json'},body:'{ malformed'}); assert.equal(res.status,500); assert.deepEqual(await res.json(),{error:'Internal server error'}); assert.match(JSON.stringify(logger.entries),/position 2/); } finally {await new Promise(r=>server.close(r));db.close();}
});
