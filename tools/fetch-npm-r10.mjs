// fetch-npm-r10.mjs — ROUND 10: fresh public npm manifests for the config lane's TEST, none of them in rounds 1-9's raw sets (any split), from search words no earlier round used.
import fs from 'node:fs';
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const old = new Set(['npm_manifests.json', 'npm_manifests_r2.json', 'npm_manifests_r3.json', 'npm_manifests_r4.json', 'npm_manifests_r5.json', 'npm_manifests_r6.json', 'npm_manifests_r8.json', 'npm_manifests_r9.json'].flatMap((f) => J('data/raw/' + f)).map((m) => m.name));
const qs = ['keywords:sitemap','keywords:robots','keywords:favicon','keywords:clipboard','keywords:keyboard','keywords:hotkeys','keywords:gesture','keywords:touch','keywords:notification','keywords:toast','keywords:tooltip','keywords:popover','keywords:carousel','keywords:slider','keywords:datepicker','keywords:calendar','keywords:timezone','keywords:currency','keywords:money','keywords:locale','keywords:pluralize','keywords:inflection','keywords:sanitize','keywords:escape','keywords:base64','keywords:binary','keywords:buffer','keywords:bitset','keywords:bloom-filter','keywords:trie','keywords:graph','keywords:matrix','keywords:statistics','keywords:random','keywords:shuffle','keywords:benchmark','keywords:profiler','keywords:metrics','keywords:tracing','keywords:feature-flags'];
const names = new Set();
for (const q of qs) for (const from of [0, 250]) {
  try { const r = await fetch(`https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent(q)}&size=250&from=${from}&popularity=1.0`); const j = await r.json(); for (const o of j.objects) if (!old.has(o.package.name)) names.add(o.package.name); } catch (e) { console.error(q, e.message); }
}
console.log('new names', names.size);
const list = [...names].slice(0, 700); const out = []; let i = 0;
async function worker() { while (i < list.length) { const n = list[i++]; try { const r = await fetch(`https://registry.npmjs.org/${n.replace('/', '%2F')}/latest`); if (!r.ok) continue; const j = await r.json(); const keep = {}; for (const k of ['name', 'version', 'description', 'main', 'type', 'scripts', 'dependencies', 'devDependencies', 'license', 'keywords', 'bin', 'files', 'engines']) if (j[k] !== undefined) keep[k] = j[k]; out.push(keep); } catch (e) {} } }
await Promise.all(Array.from({ length: 6 }, worker));
fs.writeFileSync('data/raw/npm_manifests_r10.json', JSON.stringify(out)); console.log('manifests', out.length);
