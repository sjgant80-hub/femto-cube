// fetch-npm-r9.mjs — ROUND 9: fresh public npm manifests for the config lane's TEST, none of them in rounds 1-8's raw sets (any split), from search words no earlier round used.
import fs from 'node:fs';
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const old = new Set(['npm_manifests.json', 'npm_manifests_r2.json', 'npm_manifests_r3.json', 'npm_manifests_r4.json', 'npm_manifests_r5.json', 'npm_manifests_r6.json', 'npm_manifests_r8.json'].flatMap((f) => J('data/raw/' + f)).map((m) => m.name));
const qs = ['keywords:markdown','keywords:parser','keywords:lexer','keywords:ast','keywords:babel-plugin','keywords:postcss-plugin','keywords:eslint-plugin','keywords:vite-plugin','keywords:rollup-plugin','keywords:webpack-plugin','keywords:testing','keywords:mock','keywords:logger','keywords:cli','keywords:prompt','keywords:terminal','keywords:ansi','keywords:http','keywords:fetch','keywords:proxy','keywords:cache','keywords:validation','keywords:schema','keywords:orm','keywords:mongodb','keywords:postgres','keywords:email','keywords:template','keywords:emoji','keywords:uuid'];
const names = new Set();
for (const q of qs) for (const from of [0, 250]) {
  try { const r = await fetch(`https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent(q)}&size=250&from=${from}&popularity=1.0`); const j = await r.json(); for (const o of j.objects) if (!old.has(o.package.name)) names.add(o.package.name); } catch (e) { console.error(q, e.message); }
}
console.log('new names', names.size);
const list = [...names].slice(0, 700); const out = []; let i = 0;
async function worker() { while (i < list.length) { const n = list[i++]; try { const r = await fetch(`https://registry.npmjs.org/${n.replace('/', '%2F')}/latest`); if (!r.ok) continue; const j = await r.json(); const keep = {}; for (const k of ['name', 'version', 'description', 'main', 'type', 'scripts', 'dependencies', 'devDependencies', 'license', 'keywords', 'bin', 'files', 'engines']) if (j[k] !== undefined) keep[k] = j[k]; out.push(keep); } catch (e) {} } }
await Promise.all(Array.from({ length: 6 }, worker));
fs.writeFileSync('data/raw/npm_manifests_r9.json', JSON.stringify(out)); console.log('manifests', out.length);
