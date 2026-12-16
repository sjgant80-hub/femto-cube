// fetch-npm-r6.mjs — ROUND 8: fresh public npm manifests for the config lane's TEST, none of them in rounds 1-6's raw sets (any split).
import fs from 'node:fs';
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const old = new Set(['npm_manifests.json', 'npm_manifests_r2.json', 'npm_manifests_r3.json', 'npm_manifests_r4.json', 'npm_manifests_r5.json', 'npm_manifests_r6.json'].flatMap((f) => J('data/raw/' + f)).map((m) => m.name));
const qs = ['keywords:graphql','keywords:websocket','keywords:sqlite','keywords:redis','keywords:oauth','keywords:jwt','keywords:yaml','keywords:toml','keywords:ini','keywords:glob','keywords:chokidar','keywords:semver','keywords:tar','keywords:zip','keywords:compress','keywords:image','keywords:canvas','keywords:svg','keywords:pdf','keywords:excel','keywords:i18n','keywords:date','keywords:time','keywords:color','keywords:math','keywords:crypto','keywords:hash','keywords:stream','keywords:queue','keywords:scheduler'];
const names = new Set();
for (const q of qs) for (const from of [0, 250]) {
  try { const r = await fetch(`https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent(q)}&size=250&from=${from}&popularity=1.0`); const j = await r.json(); for (const o of j.objects) if (!old.has(o.package.name)) names.add(o.package.name); } catch (e) { console.error(q, e.message); }
}
console.log('new names', names.size);
const list = [...names].slice(0, 700); const out = []; let i = 0;
async function worker() { while (i < list.length) { const n = list[i++]; try { const r = await fetch(`https://registry.npmjs.org/${n.replace('/', '%2F')}/latest`); if (!r.ok) continue; const j = await r.json(); const keep = {}; for (const k of ['name', 'version', 'description', 'main', 'type', 'scripts', 'dependencies', 'devDependencies', 'license', 'keywords', 'bin', 'files', 'engines']) if (j[k] !== undefined) keep[k] = j[k]; out.push(keep); } catch (e) {} } }
await Promise.all(Array.from({ length: 6 }, worker));
fs.writeFileSync('data/raw/npm_manifests_r8.json', JSON.stringify(out)); console.log('manifests', out.length);
