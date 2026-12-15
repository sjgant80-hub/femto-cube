import fs from 'node:fs';
const qs=['keywords:cli','keywords:parser','keywords:react','keywords:utility','keywords:http','keywords:build','keywords:testing','keywords:logger','keywords:typescript','keywords:markdown','keywords:database','keywords:validation','keywords:async','keywords:date','keywords:string','keywords:webpack','keywords:server','keywords:framework','keywords:plugin','keywords:file'];
const names=new Set();
for(const q of qs){ for(const from of [0,250]){
  try{ const r=await fetch(`https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent(q)}&size=250&from=${from}&popularity=1.0`); const j=await r.json(); for(const o of j.objects) names.add(o.package.name);}catch(e){console.error(q,e.message)} } }
console.log('names',names.size);
const list=[...names]; const out=[]; let i=0;
async function worker(){ while(i<list.length){ const n=list[i++]; try{ const r=await fetch(`https://registry.npmjs.org/${n.replace('/','%2F')}/latest`); if(!r.ok) continue; const j=await r.json();
  const keep={}; for(const k of ['name','version','description','main','type','scripts','dependencies','devDependencies','license','keywords','bin','files','engines']) if(j[k]!==undefined) keep[k]=j[k];
  out.push(keep);}catch(e){} } }
await Promise.all(Array.from({length:12},worker));
fs.writeFileSync('npm_manifests.json',JSON.stringify(out)); console.log('manifests',out.length);
