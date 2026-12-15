// build-data-r2.mjs — ROUND 2 data. Round-1 train/val/pool for commit and config are KEPT unchanged. What is new and FRESH:
//  commit TEST   : 240 subjects from 5 public repos that appear nowhere in round 1 (train, val, pool or test): vitest, svelte, tanstack query, docusaurus, remix
//  config TEST   : 126 manifests of 665 npm packages that appear nowhere in round 1
//  scaffold TEST : 96 briefs written by the frontier model in a fresh authoring session (data/raw/scaffold-test-r2.json)
//  scaffold TRAIN/POOL/VAL : briefs written by an open-weight instruct model on the rented GPU (tools/gen_briefs.py); VAL uses styles + domains TRAIN never sees
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { validate } from '../src/validate.mjs';
function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
const r = rng(20261215);
const pick = (xs) => xs[Math.floor(r() * xs.length)];
const shuffle = (xs) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const lines = (f) => fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const CLS = ['feat', 'fix', 'docs', 'refactor', 'test', 'chore', 'ci-build', 'perf'];

// ---------- commit TEST (fresh repos) ----------
const used = new Set(lines('data/raw/commits_all.jsonl').map((c) => c.text.toLowerCase()));
const fresh = lines('data/raw/r2/commits_all.jsonl').filter((c) => !used.has(c.text.toLowerCase()) && c.text.split(' ').length >= 3);
const seenT = new Set(); const uniq = fresh.filter((c) => { const k = c.text.toLowerCase(); if (seenT.has(k)) return false; seenT.add(k); return true; });
const testC = [];
for (const t of CLS) testC.push(...shuffle(uniq.filter((c) => c.type === t)).slice(0, 30));
fs.writeFileSync('data/commit-test.json', JSON.stringify(shuffle(testC).map((c, i) => ({ id: 'c' + i, text: c.text, label: c.type, repo: c.repo }))));
console.log('commit test', testC.length);

// ---------- config TEST (fresh npm packages) — same mutation recipe as round 1 ----------
const slim = (m) => { const o = {}; for (const k of Object.keys(m)) o[k] = m[k]; if (o.keywords) o.keywords = o.keywords.slice(0, 4); for (const k of ['dependencies', 'devDependencies']) if (o[k]) o[k] = Object.fromEntries(Object.entries(o[k]).slice(0, 6)); if (o.scripts) o.scripts = Object.fromEntries(Object.entries(o.scripts).slice(0, 5)); if (o.description && o.description.length > 80) o.description = o.description.slice(0, 80); delete o.files; delete o.bin; if (o.engines) o.engines = { node: String(o.engines.node || '>=14') }; return o; };
const ser = (o) => { const k = r(); return k < 0.5 ? JSON.stringify(o, null, 2) : k < 0.8 ? JSON.stringify(o) : JSON.stringify(o, null, 4); };
const MUT = {
  'ok': (o) => ser(o),
  'no-name': (o) => { const x = { ...o }; delete x.name; return ser(x); },
  'bad-name': (o) => ser({ ...o, name: pick([String(o.name).toUpperCase().replace(/[^A-Z]/g, 'X') || 'BAD', String(o.name) + ' tool', '.' + o.name, '_' + o.name, 'My Package', o.name + '!', 42, null, String(o.name).replace(/[a-z]/, 'Q'), 'a'.repeat(220)]) }),
  'no-version': (o) => { const x = { ...o }; delete x.version; return ser(x); },
  'bad-version': (o) => ser({ ...o, version: pick(['1.0', 'v' + o.version, 'latest', '1.x', 2, null, o.version + '.0', '01.2.3', 'beta', '^' + o.version, '1.0.0.0', '']) }),
  'bad-scripts': (o) => ser({ ...o, scripts: pick(['node index.js', ['build', 'test'], null, { build: 1 }, { test: null }, { a: { b: 'c' } }, 7]) }),
  'bad-deps': (o) => ser({ ...o, [pick(['dependencies', 'devDependencies'])]: pick(['lodash', ['a', 'b'], null, { a: 1 }, { a: ['b'] }, { a: null }, 3, { a: true }]) }),
  'bad-type': (o) => ser({ ...o, type: pick(['esm', 'Module', 'es', 1, null, 'cjs', '', true]) }),
  'bad-json': (o) => { const s = ser(o); const m = pick([0, 1, 2, 3, 4]); const idx = (re) => { const a = [...s.matchAll(re)]; return a.length ? pick(a).index : -1; };
    if (m === 0) return s.slice(0, s.lastIndexOf('}')); if (m === 1) { const i = idx(/,/g); return i < 0 ? s + '}' : s.slice(0, i) + s.slice(i + 1); }
    if (m === 2) { const i = idx(/"/g); return i < 0 ? s + '"' : s.slice(0, i) + s.slice(i + 1); } if (m === 3) return s.replace(/"/g, "'"); return s.replace(/\}\s*$/, ',}'); },
};
const LABELS = Object.keys(MUT);
const oldNames = new Set(JSON.parse(fs.readFileSync('data/raw/npm_manifests.json', 'utf8')).map((m) => m.name));
const bases = JSON.parse(fs.readFileSync('data/raw/npm_manifests_r2.json', 'utf8')).filter((m) => !oldNames.has(m.name) && validate(JSON.stringify(m)) === 'ok').map(slim).filter((m) => validate(JSON.stringify(m)) === 'ok');
const pool = []; for (const m of bases) for (const lab of LABELS) { const text = MUT[lab](m); if (validate(text) === lab) pool.push({ text, label: lab }); }
const testG = []; for (const lab of LABELS) testG.push(...shuffle(pool.filter((x) => x.label === lab)).slice(0, 14));
fs.writeFileSync('data/config-test.json', JSON.stringify(shuffle(testG).map((x, i) => ({ id: 'g' + i, ...x }))));
console.log('config bases', bases.length, 'test', testG.length);

// ---------- scaffold TEST (frontier-authored, fresh) + TRAIN/POOL/VAL (GPU-generated) ----------
const raw = JSON.parse(fs.readFileSync('data/raw/scaffold-test-r2.json', 'utf8'));
fs.writeFileSync('data/scaffold-test.json', JSON.stringify({ _note: 'ROUND 2. Independently authored by the frontier model in a fresh session for the scaffold lane\'s HELD-OUT test (not produced by any training generator). One label per brief = the scaffold the author intended.', ...raw }));
const sT = []; for (const [label, xs] of Object.entries(raw)) for (const text of xs) sT.push({ text, label });
fs.writeFileSync('data/scaffold-test-flat.json', JSON.stringify(shuffle(sT).map((x, i) => ({ id: 's' + i, ...x }))));
const shuf2 = (name) => JSON.parse(fs.readFileSync(`data/raw/${name}-r2.json`, 'utf8'));
const strain = shuffle(shuf2('scaffold-train')), spool = shuffle(shuf2('scaffold-pool')), sval = shuffle(shuf2('scaffold-val'));
const seenS = new Set(); const dedup = (xs) => xs.filter((x) => { const k = x.text.toLowerCase(); if (k.includes('\ufffd') || seenS.has(k)) return false; seenS.add(k); return true; });
const testTexts = new Set(sT.map((x) => x.text.toLowerCase())); for (const t of testTexts) seenS.add(t); // nothing in train/pool/val may equal a test brief
fs.writeFileSync('data/scaffold-train.json', JSON.stringify(dedup(strain)));
fs.writeFileSync('data/scaffold-pool.json', JSON.stringify(dedup(spool).map((x) => x.text)));
fs.writeFileSync('data/scaffold-val.json', JSON.stringify(dedup(sval)));
console.log('scaffold test', sT.length, 'train', JSON.parse(fs.readFileSync('data/scaffold-train.json')).length, 'val', JSON.parse(fs.readFileSync('data/scaffold-val.json')).length);

const sha = (f) => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const files = ['data/commit-test.json', 'data/config-test.json', 'data/scaffold-test-flat.json'];
fs.writeFileSync('data/TEST-HASHES.json', JSON.stringify(Object.fromEntries(files.map((f) => [f, sha(f)])), null, 2));
