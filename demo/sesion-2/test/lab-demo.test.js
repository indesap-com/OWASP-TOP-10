'use strict';
const test=require('node:test'); const assert=require('node:assert/strict'); const {classifyMeProbe}=require('../test-lab');
test('probe classifier recognizes vulnerable, protected and unexpected outcomes',()=>{
 assert.equal(classifyMeProbe({status:200,body:{id:1}}),'vulnerable');
 assert.equal(classifyMeProbe({status:401,body:{error:'Unauthorized'}}),'protected');
 assert.equal(classifyMeProbe({status:500,body:{}}),'unexpected');
});
