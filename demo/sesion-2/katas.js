'use strict';
const fs=require('node:fs');
const path=require('node:path');
const jwt=require('jsonwebtoken');
const {createApp}=require('./main');
const authModule=require('./auth');
const {labDb,loggerSpy}=require('./test/helpers/lab-db');
const ROOT=__dirname;

function classifyBehavior(probe,passwordState) {
  const logs=JSON.stringify(probe.logger);
  return {
    A06: Object.keys(probe.me||{}).sort().join(',')==='display_name,email,id,role'&&probe.roleBody?.role==='student',
    A04: Boolean(passwordState.scrypt&&passwordState.saltsUnique&&passwordState.passwordCheck),
    A07: probe.jwt===true,
    A09: !/(password|token|email)/i.test(logs)&&!logs.includes('Training-Only-2026!')&&!logs.includes('ana@example.test')&&!logs.includes(probe.token)&&probe.wrong?.status===probe.unknown?.status&&JSON.stringify(probe.wrong?.body)===JSON.stringify(probe.unknown?.body)
  };
}

function classifyMeProbe({status,body}) {
  if(status===401) return 'protected';
  if(status===200&&body&&typeof body==='object') return 'vulnerable';
  return 'unexpected';
}

async function probeApp(appFactory=createApp,dbFactory=labDb) {
  const secret='verify-only-secret-with-at-least-32-characters';
  const db=await dbFactory(),logger=loggerSpy(),app=appFactory({db,jwtSecret:secret,logger}),server=app.listen(0);
  await new Promise(r=>server.once('listening',r));
  try {
    const base=`http://127.0.0.1:${server.address().port}`;
    const login=await fetch(base+'/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'ana@example.test',password:'Training-Only-2026!'})});
    const {token}=await login.json();
    const invalidTokens=[token.slice(0,-1)+(token.endsWith('a')?'b':'a'),
      jwt.sign({sub:'1'},secret,{algorithm:'HS256',expiresIn:-1,issuer:'owasp-session-2-lab',audience:'owasp-session-2-client'}),
      jwt.sign({sub:'1'},secret,{algorithm:'HS256',expiresIn:'1m',issuer:'wrong-issuer',audience:'owasp-session-2-client'}),
      jwt.sign({sub:'1'},secret,{algorithm:'HS256',expiresIn:'1m',issuer:'owasp-session-2-lab',audience:'wrong-audience'})];
    const outcomes=[];
    for(const badToken of invalidTokens){const r=await fetch(base+'/me',{headers:{authorization:`Bearer ${badToken}`}});outcomes.push({status:r.status,body:await r.json()});}
    const meRes=await fetch(base+'/me',{headers:{authorization:`Bearer ${token}`}}),me=await meRes.json();
    const forgedRole=jwt.sign({sub:'1',role:'admin'},secret,{algorithm:'HS256',expiresIn:'1m',issuer:'owasp-session-2-lab',audience:'owasp-session-2-client'});
    const roleRes=await fetch(base+'/me',{headers:{authorization:`Bearer ${forgedRole}`}}),roleBody=await roleRes.json();
    const loginBad=async(email)=>fetch(base+'/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password:'incorrect'})});
    const wrong=await loginBad('ana@example.test'),unknown=await loginBad('missing@example.test');
    return {jwt:outcomes.every(x=>classifyMeProbe(x)==='protected'),logger:logger.entries,token,wrong: {status:wrong.status,body:await wrong.json()},unknown:{status:unknown.status,body:await unknown.json()},me,roleBody};
  } finally {await new Promise(r=>server.close(r));db.close();}
}

async function runVerifyAll({appFactory=createApp,dbFactory=labDb,repoRoot=ROOT}={}) {
  const failures=[];
  const pass=(name,ok)=>{if(!ok)failures.push({name});};
  const probe=await probeApp(appFactory,dbFactory);
  const auth=fs.readFileSync(path.join(repoRoot,'auth.js'),'utf8');
  const main=fs.readFileSync(path.join(repoRoot,'main.js'),'utf8');
  const p1=await authModule.hashPassword('Training-Only-2026!'),p2=await authModule.hashPassword('Training-Only-2026!');
  const saltsUnique=Boolean(p1.salt&&p2.salt&&p1.salt!==p2.salt);
  const record={password_hash:p1.hash,password_salt:p1.salt,salt:p1.salt,hash:p1.hash,params:p1.params};
  const passwordCheck=await authModule.verifyPassword('Training-Only-2026!',record);
  const behavior=classifyBehavior(probe,{scrypt:auth.includes('scrypt'),saltsUnique,passwordCheck});
  const pkg=JSON.parse(fs.readFileSync(path.join(repoRoot,'package.json'),'utf8'));
  const replacements=fs.readFileSync(path.join(repoRoot,'fixtures','reemplazos.txt'),'utf8');
  const fakeOnly=replacements.split(/\r?\n/).filter(x=>x.trim()&&!x.trim().startsWith('#')).every(x=>/^TRAINING_FAKE_[A-Z0-9_]+==>TRAINING_FAKE_REDACTED$/.test(x));
  pass('A06 Secure design',/display_name/.test(auth)&&/JWT_SECRET/.test(main)&&behavior.A06);
  pass('A04 Password storage',auth.includes('scrypt')&&auth.includes('timingSafeEqual')&&auth.includes('randomBytes')&&auth.includes('131072')&&behavior.A04);
  pass('A07 JWT authentication',auth.includes('jwt.verify')&&auth.includes('algorithms')&&auth.includes('issuer')&&behavior.A07);
  const workflow=path.resolve(repoRoot,'../../.github/workflows/session-2-lab.yml');
  const workflowText=fs.existsSync(workflow)?fs.readFileSync(workflow,'utf8'):'';
  const actions=[...workflowText.matchAll(/uses:\s*[^@\s]+@([a-f0-9]+)/g)];
  pass('A03 Supply chain',Boolean(pkg.dependencies?.express&&pkg.dependencies?.jsonwebtoken)&&!pkg.dependencies?.lodash&&fs.existsSync(path.join(repoRoot,'package-lock.json'))&&workflowText.includes('npm ci')&&workflowText.includes('npm test')&&actions.length>=2&&actions.every(x=>x[1].length===40)&&!(/curl[^\n]*\|\s*(ba)?sh/i).test(workflowText));
  pass('A08 Integrity and secrets',fakeOnly&&fs.existsSync(path.join(repoRoot,'fixtures','deploy-hardened.yml')));
  pass('A09 Safe logging',behavior.A09&&main.includes('Internal server error'));
  const total=6,passed=total-failures.length;
  return {passed,total,failures};
}

async function main(){
  if(!process.argv.includes('--verify')){console.log('Katas: A06 secure design | A04 passwords | A07 JWT | A03 supply chain | A08 integrity | A09 logging.');console.log('Remediate each control, then run npm run verify.');return;}
  const r=await runVerifyAll();
  console.log(`Remediated katas: ${r.passed}/${r.total}`);
  for(const f of r.failures)console.log(`PENDING ${f.name}`);
  if(r.failures.length)process.exitCode=1;
}
if(require.main===module)main().catch(()=>{console.error('Verification failed safely.');process.exitCode=1;});
module.exports={runVerifyAll,classifyMeProbe,probeApp,classifyBehavior};
