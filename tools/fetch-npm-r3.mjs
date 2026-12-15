// fetch-npm-r2.mjs — ROUND 3: fresh public npm manifests for the config lane's TEST, none of them in rounds 1-2's raw sets (any split).
import fs from 'node:fs';
const old = new Set([...JSON.parse(fs.readFileSync('data/raw/npm_manifests.json', 'utf8')), ...JSON.parse(fs.readFileSync('data/raw/npm_manifests_r2.json', 'utf8'))].map((m) => m.name));
const qs = ['keywords:kubernetes','keywords:aws','keywords:firebase','keywords:redis','keywords:mongodb','keywords:postgres','keywords:sass','keywords:babel','keywords:rollup','keywords:vite','keywords:electron','keywords:mobile','keywords:ui','keywords:component','keywords:form','keywords:table','keywords:chart','keywords:pdf','keywords:excel','keywords:zip','keywords:glob','keywords:watch','keywords:env','keywords:config','keywords:i18n','keywords:accessibility','keywords:seo','keywords:analytics','keywords:payment','keywords:bot'];
const names = new Set();
for (const q of qs) for (const from of [0, 250]) {
  try { const r = await fetch(`https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent(q)}&size=250&from=${from}&popularity=1.0`); const j = await r.json(); for (const o of j.objects) if (!old.has(o.package.name)) names.add(o.package.name); } catch (e) { console.error(q, e.message); }
}
console.log('new names', names.size);
const list = [...names].slice(0, 700); const out = []; let i = 0;
async function worker() { while (i < list.length) { const n = list[i++]; try { const r = await fetch(`https://registry.npmjs.org/${n.replace('/', '%2F')}/latest`); if (!r.ok) continue; const j = await r.json(); const keep = {}; for (const k of ['name', 'version', 'description', 'main', 'type', 'scripts', 'dependencies', 'devDependencies', 'license', 'keywords', 'bin', 'files', 'engines']) if (j[k] !== undefined) keep[k] = j[k]; out.push(keep); } catch (e) {} } }
await Promise.all(Array.from({ length: 12 }, worker));
fs.writeFileSync('data/raw/npm_manifests_r3.json', JSON.stringify(out)); console.log('manifests', out.length);
