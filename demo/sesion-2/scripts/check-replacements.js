'use strict';
const fs=require('node:fs');
const file=process.argv[2];
if(!file){console.error('Usage: node scripts/check-replacements.js <path>');process.exit(2);}
const lines=fs.readFileSync(file,'utf8').split(/\r?\n/);let invalid=false;
for(const [i,line] of lines.entries()){
 const s=line.trim();if(!s||s.startsWith('#'))continue;
 if(!/^TRAINING_FAKE_[A-Z0-9_]+==>TRAINING_FAKE_REDACTED$/.test(s)){console.error(`Invalid replacement expression at line ${i+1}: only TRAINING_FAKE_ canaries are allowed.`);invalid=true;}
}
if(invalid)process.exit(1);console.log('Replacement expressions are synthetic and valid.');
