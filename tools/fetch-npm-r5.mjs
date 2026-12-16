// fetch-npm-r4.mjs — ROUND 5: fresh public npm manifests for the config lane's TEST, none of them in rounds 1-4's raw sets (any split).
import fs from 'node:fs';
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const old = new Set([...J('data/raw/npm_manifests.json'), ...J('data/raw/npm_manifests_r2.json'), ...J('data/raw/npm_manifests_r3.json'), ...JSON.parse(fs.readFileSync('data/raw/npm_manifests_r4.json', 'utf8'))].map((m) => m.name));
const qs = ['keywords:sqlite','keywords:orm','keywords:cron','keywords:scheduler','keywords:email','keywords:sms','keywords:geo','keywords:map','keywords:3d','keywords:game','keywords:ai','keywords:llm','keywords:openai','keywords:vector','keywords:search','keywords:diff','keywords:yaml','keywords:toml','keywords:csv','keywords:xml','keywords:regex','keywords:semver','keywords:git','keywords:monorepo','keywords:bundler','keywords:minify','keywords:lint','keywords:formatter','keywords:storybook','keywords:devtools'];
const names = new Set();
for (const q of qs) for (const from of [0, 250]) {
  try { const r = await fetch(`https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent(q)}&size=250&from=${from}&popularity=1.0`); const j = await r.json(); for (const o of j.objects) if (!old.has(o.package.name)) names.add(o.package.name); } catch (e) { console.error(q, e.message); }
}
console.log('new names', names.size);
const list = [...names].slice(0, 700); const out = []; let i = 0;
async function worker() { while (i < list.length) { const n = list[i++]; try { const r = await fetch(`https://registry.npmjs.org/${n.replace('/', '%2F')}/latest`); if (!r.ok) continue; const j = await r.json(); const keep = {}; for (const k of ['name', 'version', 'description', 'main', 'type', 'scripts', 'dependencies', 'devDependencies', 'license', 'keywords', 'bin', 'files', 'engines']) if (j[k] !== undefined) keep[k] = j[k]; out.push(keep); } catch (e) {} } }
await Promise.all(Array.from({ length: 6 }, worker));
fs.writeFileSync('data/raw/npm_manifests_r5.json', JSON.stringify(out)); console.log('manifests', out.length);
