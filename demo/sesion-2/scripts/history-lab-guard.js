'use strict';
const fs=require('node:fs');
const path=require('node:path');
function isSafeDisposableRepo({practicePath,tempRoot,origin,seed}) {
  const repo=path.resolve(practicePath),tmp=path.resolve(tempRoot),seedPath=path.resolve(seed||'');
  const inside=(base,target)=>{const rel=path.relative(base,target);return rel!==''&&!rel.startsWith(`..${path.sep}`)&&rel!=='..'&&!path.isAbsolute(rel);};
  try {
    return inside(tmp,repo)&&inside(tmp,seedPath)&&path.basename(repo).startsWith('owasp-s2-history-')&&
      fs.readFileSync(path.join(repo,'.owasp-session-2-lab-marker'),'utf8').trim()==='OWASP_SESSION_2_DISPOSABLE_HISTORY_LAB'&&
      fs.readFileSync(path.join(seedPath,'owasp-session-2-seed-marker'),'utf8').trim()==='OWASP_SESSION_2_DISPOSABLE_HISTORY_SEED'&&
      path.resolve(origin)===seedPath;
  } catch { return false; }
}
if(require.main===module){const [practicePath,tempRoot,seed]=process.argv.slice(2);if(!isSafeDisposableRepo({practicePath,tempRoot,seed,origin:seed})){console.error('Refusing: repository or seed does not match the marked disposable lab boundaries.');process.exitCode=1;}}
module.exports={isSafeDisposableRepo};
