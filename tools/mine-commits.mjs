import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const repos = fs.readdirSync('.').filter(x=>x.endsWith('.git'));
const MAP = {feat:'feat',feature:'feat',fix:'fix',bugfix:'fix',hotfix:'fix',docs:'docs',doc:'docs',refactor:'refactor',test:'test',tests:'test',chore:'chore',style:'chore',deps:'chore',release:'chore',revert:'chore',wip:'chore',types:'chore',workflow:'ci-build',ci:'ci-build',build:'ci-build',perf:'perf'};
const out=[]; const re=/^(\w+)(?:\(([^)]*)\))?(!)?:\s+(.+)$/;
const stat={};
for (const r of repos){
  const raw = execFileSync('git',['-C',r,'log','--no-merges','--format=%s','-n','60000'],{maxBuffer:1<<28,encoding:'utf8'});
  let n=0;
  for (const l of raw.split('\n')){
    const m=re.exec(l.trim()); if(!m) continue;
    const t=MAP[m[1].toLowerCase()]; if(!t) continue;
    let body=m[4].replace(/\s*\(#\d+\)\s*$/,'').trim();
    if (body.length<8||body.length>160) continue;
    out.push({repo:r.replace('.git','').replace('_','/'),type:t,text:body,breaking:!!m[3]}); n++;
  }
  stat[r]=n;
}
console.log(stat);
fs.writeFileSync('commits_all.jsonl',out.map(o=>JSON.stringify(o)).join('\n'));
const c={};for(const o of out){c[o.type]=(c[o.type]||0)+1};console.log(c, out.length);
