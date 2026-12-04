'use strict';
const fs=require('node:fs');
const path=require('node:path');
const jwt=require('jsonwebtoken');
const {createApp}=require('./main');
const authModule=require('./auth');
const {labDb,loggerSpy}=require('./test/helpers/lab-db');
const ROOT=__dirname;

const KATAS={
  A06:{name:'Diseño seguro',risk:'Exposición de campos internos o uso de un rol no autorizado.',method:'Se revisaron los campos públicos y el origen del rol en el perfil de ejemplo.'},
  A04:{name:'Almacenamiento de contraseñas',risk:'Un hash rápido sin sal única reduce la protección de las contraseñas almacenadas.',method:'Se compararon el algoritmo y las sales producidas por la función de hash para dos muestras sintéticas.'},
  A07:{name:'Autenticación JWT',risk:'La lectura de un JWT sin validarlo permite confiar en información no autenticada.',method:'Se revisó el código de autenticación y el resultado general del control de validación de JWT.'},
  A03:{name:'Cadena de suministro',risk:'Dependencias sin fijar o código remoto sin verificar pueden introducir cambios no revisados.',method:'Se verificaron las versiones del manifiesto de práctica y la configuración activa del repositorio.'},
  A08:{name:'Integridad de software y datos',risk:'Un secreto puede permanecer en el historial aunque ya no esté en la versión actual.',method:'Se buscaron marcadores ficticios en las revisiones del historial de ejemplo.'},
  A09:{name:'Registro y alertamiento',risk:'Un evento que registra credenciales puede exponerlas a quien lea los logs.',method:'Se inspeccionaron los eventos capturados y se compararon las respuestas de autenticación fallida.'}
};

function hasSensitiveLogFields(probe) {
  const logs=JSON.stringify(probe.logger);
  return /(password|token|email)/i.test(logs)||logs.includes('Training-Only-2026!')||
    logs.includes('ana@example.test')||Boolean(probe.token&&logs.includes(probe.token));
}

function classifyBehavior(probe,passwordState) {
  return {
    A06: Object.keys(probe.me||{}).sort().join(',')==='display_name,email,id,role'&&probe.roleBody?.role==='student',
    A04: Boolean(passwordState.scrypt&&passwordState.saltsUnique&&passwordState.passwordCheck),
    A07: probe.jwt===true,
    A09: !hasSensitiveLogFields(probe)&&probe.wrong?.status===probe.unknown?.status&&JSON.stringify(probe.wrong?.body)===JSON.stringify(probe.unknown?.body)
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

async function evaluateKatas({appFactory=createApp,dbFactory=labDb,repoRoot=ROOT,ids=Object.keys(KATAS)}={}) {
  const selected=new Set(ids);
  const needsProbe=selected.has('A07')||selected.has('A09');
  const probe=needsProbe?await probeApp(appFactory,dbFactory):null;
  const read=(file)=>fs.readFileSync(path.join(repoRoot,file),'utf8');
  const readScenario=(id)=>JSON.parse(read(`fixtures/katas/${id}.json`));
  const auth=selected.has('A04')||selected.has('A07')?read('auth.js'):'';
  const main=selected.has('A09')?read('main.js'):'';
  const behavior=probe&&classifyBehavior(probe,{});
  const results={};
  if(selected.has('A06')){
    const {publicFields,roleSource}=readScenario('A06');
    const fieldsAllowed=Array.isArray(publicFields)&&
      JSON.stringify([...publicFields].sort())===JSON.stringify(['display_name','email','id','role']);
    const trustedRole=roleSource==='stored-profile';
    results.A06={
      passed:fieldsAllowed&&trustedRole,
      evidence:`Campos públicos: ${fieldsAllowed?'solo los autorizados':'la lista no coincide con los campos autorizados'}. Origen del rol: ${trustedRole?'perfil almacenado':'fuente no autorizada'}.`
    };
  }
  if(selected.has('A04')){
    const p1=await authModule.hashPassword('Training-Only-2026!'),p2=await authModule.hashPassword('Training-Only-2026!');
    const record={password_hash:p1.hash,password_salt:p1.salt,salt:p1.salt,hash:p1.hash,params:p1.params};
    const saltsUnique=Boolean(p1.salt&&p2.salt&&p1.salt!==p2.salt);
    const weakSample=p1.params?.algorithm==='sha256'&&!p1.salt&&!p2.salt&&p1.hash===p2.hash;
    results.A04={
      passed:auth.includes('scrypt')&&auth.includes('timingSafeEqual')&&auth.includes('randomBytes')&&auth.includes('131072')&&saltsUnique&&await authModule.verifyPassword('Training-Only-2026!',record),
      evidence:weakSample
        ? 'Ambas muestras dieron el mismo hash SHA-256 y ninguna tuvo sal.'
        : saltsUnique?'Las dos muestras usaron sales distintas.':'Las muestras no acreditaron el uso de sales distintas.'
    };
  }
  if(selected.has('A07')){
    const hasVerification=auth.includes('jwt.verify')&&auth.includes('algorithms')&&auth.includes('issuer');
    results.A07={
      passed:hasVerification&&behavior.A07,
      evidence:hasVerification
        ? 'Se encontró código de verificación. La aplicación '+(behavior.A07?'cumplió el control.':'no cumplió el control.')
        : 'El código no acredita la verificación de JWT exigida por la kata.'
    };
  }
  if(selected.has('A03')){
    const {dependencies}=readScenario('A03');
    const pinned=typeof dependencies?.['training-widget']==='string'&&
      Object.values(dependencies).every(version=>typeof version==='string'&&/^\d+\.\d+\.\d+$/.test(version));
    const pkg=JSON.parse(fs.readFileSync(path.join(repoRoot,'package.json'),'utf8'));
    const workflow=path.resolve(repoRoot,'../../.github/workflows/session-2-lab.yml');
    const workflowText=fs.existsSync(workflow)?fs.readFileSync(workflow,'utf8'):'';
    const actions=[...workflowText.matchAll(/uses:\s*[^@\s]+@([a-f0-9]+)/g)];
    const passed=Boolean(pkg.dependencies?.express&&pkg.dependencies?.jsonwebtoken)&&!pkg.dependencies?.lodash&&fs.existsSync(path.join(repoRoot,'package-lock.json'))&&workflowText.includes('npm ci')&&workflowText.includes('npm test')&&actions.length>=2&&actions.every(x=>x[1].length===40)&&!(/curl[^\n]*\|\s*(ba)?sh/i).test(workflowText);
    results.A03={
      passed:pinned&&passed,
      evidence:`Dependencia de práctica: ${pinned?'versión exacta':'falta una versión exacta'}. Configuración activa: ${passed?'supera el control':'control pendiente'}.`
    };
  }
  if(selected.has('A08')){
    const {revisions}=readScenario('A08');
    const historyValid=Array.isArray(revisions)&&revisions.length>=2&&revisions.every(revision=>
      revision?.files&&typeof revision.files==='object'&&!Array.isArray(revision.files)&&
      Object.values(revision.files).every(contents=>typeof contents==='string'));
    const found=historyValid?revisions.filter(revision=>
      Object.values(revision.files).some(contents=>contents.includes('TRAINING_FAKE_'))).length:0;
    const replacements=fs.readFileSync(path.join(repoRoot,'fixtures','reemplazos.txt'),'utf8');
    const entries=replacements.split(/\r?\n/).filter(x=>x.trim()&&!x.trim().startsWith('#'));
    const fakeOnly=entries.length>0&&entries.every(x=>/^TRAINING_FAKE_[A-Z0-9_]+==>TRAINING_FAKE_REDACTED$/.test(x));
    const hardened=fs.existsSync(path.join(repoRoot,'fixtures','deploy-hardened.yml'));
    results.A08={
      passed:historyValid&&found===0&&fakeOnly&&hardened,
      evidence:`${historyValid?`Revisiones con marcadores ficticios: ${found}/${revisions.length}.`:'El historial de ejemplo no es válido.'} Material de apoyo: ${fakeOnly&&hardened?'disponible':'control pendiente'}.`
    };
  }
  if(selected.has('A09')){
    results.A09={
      passed:behavior.A09&&main.includes('Internal server error'),
      evidence:hasSensitiveLogFields(probe)
        ? 'El logger capturó campos o valores sensibles. Se omitieron sus contenidos.'
        : 'El logger no capturó campos ni valores sensibles de las muestras.'
    };
  }
  return results;
}

async function runKatas(options) {
  const results=await evaluateKatas(options);
  return Object.fromEntries(Object.entries(results).map(([id,result])=>[id,result.passed]));
}

async function main(){
  const verify=process.argv.includes('--verify');
  const selected=process.argv.slice(2).find(x=>!x.startsWith('--'))?.toUpperCase();
  if(selected&&!KATAS[selected]){console.error(`Kata desconocida: ${selected}. Opciones: ${Object.keys(KATAS).join(', ')}`);process.exitCode=2;return;}
  const ids=selected?[selected]:Object.keys(KATAS);
  const results=await evaluateKatas({ids});
  let passed=0;
  for(const id of ids){
    const kata=KATAS[id];
    const result=results[id];
    console.log(`\n[${id}] ${kata.name}`);
    console.log(`Riesgo evaluado: ${kata.risk}`);
    console.log(`Cómo se comprobó: ${kata.method}`);
    console.log(`Evidencia: ${result.evidence}`);
    console.log(`Estado: ${result.passed?'CONTROL SUPERADO':'CONTROL PENDIENTE'}`);
    if(result.passed)passed++;
  }
  if(verify)console.log(`\nResumen de katas remediadas: ${passed}/${ids.length}`);
  if(passed<ids.length)process.exitCode=1;
}
if(require.main===module)main().catch(()=>{console.error('Verificación fallida; revisa la configuración local del laboratorio.');process.exitCode=1;});
module.exports={runKatas,runVerifyAll:async(options)=>{const results=await runKatas(options),failures=Object.keys(results).filter(id=>!results[id]).map(name=>({name}));return {passed:6-failures.length,total:6,failures};},classifyMeProbe,probeApp,classifyBehavior,KATAS};
