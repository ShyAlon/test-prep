import { mkdirSync, writeFileSync } from 'node:fs';
import { generateStageBPractice } from '../src/stage-b-generator.js';
import { seededRandom as seeded } from '../src/random.js';
import { stageBDomainIds as domains } from '../src/training-phases.js';
const questions=domains.flatMap((domain,i)=>generateStageBPractice(seeded(20261202+i),100,{domain}));
mkdirSync('public/practice',{recursive:true});
writeFileSync('public/practice/stage-b-bank.json',JSON.stringify({version:1,phase:'b',grade:2,questions},null,2)+'\n');
const tests=Array.from({length:5},(_,i)=>({id:`stage-b-fixed-${i+1}`,phase:'b',title:`שלב ב׳ · אימון ${i+1}`,seed:8200+i,count:30,questions:generateStageBPractice(seeded(8200+i),30).sort((a,b)=>domains.indexOf(a.category)-domains.indexOf(b.category))}));
writeFileSync('src/stage-b-fixed-tests.json',JSON.stringify(tests,null,2)+'\n');
