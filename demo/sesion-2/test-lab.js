'use strict';
const { labDb, loggerSpy } = require('./test/helpers/lab-db');
const { createApp } = require('./main');
function classifyMeProbe({status,body}) { if (status === 401) return 'protected'; if (status === 200 && body && typeof body === 'object') return 'vulnerable'; return 'unexpected'; }
async function demonstrate() {
 const db=labDb(), logger=loggerSpy(), app=createApp({db,jwtSecret:'training-only-demo-secret-32-bytes-minimum',logger}), server=app.listen(0);
 await new Promise(r=>server.once('listening',r));
 try {
  const base=`http://127.0.0.1:${server.address().port}`;
  const login=await fetch(base+'/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'ana@example.test',password:'Training-Only-2026!'})});
  const {token}=await login.json(); const forged=token.slice(0,-1)+(token.endsWith('a')?'b':'a');
  const response=await fetch(base+'/me',{headers:{authorization:`Bearer ${forged}`}}); const body=await response.json();
  console.log(`Forged JWT probe: ${classifyMeProbe({status:response.status,body})}`);
  console.log('Teaching note: inspect why jwt.decode accepts claims without authenticating their signature.');
 } finally {await new Promise(r=>server.close(r));db.close();}
}
if(require.main===module) demonstrate().catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={classifyMeProbe,demonstrate};
