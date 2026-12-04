'use strict';
const test=require('node:test'); const assert=require('node:assert/strict'); const {classifyMeProbe,runVerifyAll,classifyBehavior}=require('../katas');
test('security probe classifier distinguishes JWT outcomes',()=>{
 for(const probe of [{status:401,body:{error:'Unauthorized'}},{status:401,body:{}},{status:401,body:{}},{status:401,body:{}},{status:401,body:{}}]) assert.equal(classifyMeProbe(probe),'protected');
 assert.equal(classifyMeProbe({status:200,body:{id:1,role:'admin'}}),'vulnerable');
 assert.equal(classifyMeProbe({status:418,body:{}}),'unexpected');
});
test('verify reports all six controls in either exercise state',async()=>{
 const result=await runVerifyAll();
 assert.equal(result.total,6);
 assert.equal(result.passed+result.failures.length,result.total);
});
test('simulated secure behavior reaches all behavioral passes and regressions fail closed',()=>{
 const safe={jwt:true,logger:[],token:'header.payload.signature',wrong:{status:401,body:{error:'Invalid credentials'}},unknown:{status:401,body:{error:'Invalid credentials'}},me:{id:1,email:'ana@example.test',role:'student',display_name:'Ana Demo'},roleBody:{role:'student'}};
 const password={scrypt:true,saltsUnique:true,passwordCheck:true};
 assert.deepEqual(classifyBehavior(safe,password),{A06:true,A04:true,A07:true,A09:true});
 assert.equal(classifyBehavior({...safe,jwt:false},password).A07,false);
 assert.equal(classifyBehavior({...safe,logger:[['warn','login',{password:'fake'}]]},password).A09,false);
 assert.equal(classifyBehavior({...safe,roleBody:{role:'admin'}},password).A06,false);
 assert.equal(classifyBehavior(safe,{...password,saltsUnique:false}).A04,false);
});
