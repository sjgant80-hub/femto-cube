// build-data.mjs — assemble every lane's train / val / test from PUBLIC data only.
//  commit lane : real Conventional-Commit subjects mined from 11 public repos (tools/mine-commits.mjs). Prefix stripped, label = its type.
//                TEST repos are held out entirely (vuejs/router, withastro/astro, sveltejs/kit): the femto never sees their style.
//  config lane : real package manifests from the public npm registry (tools/fetch-npm.mjs) + single defect mutations; labels by validate.mjs.
//                Split by package NAME hash, so a test package never appears in train in any mutated form.
//  scaffold    : synthetic pool (gen-scaffold.mjs) for train/val; TEST = data/scaffold-test.json, hand-written, independent.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { validate } from '../src/validate.mjs';
import { generate } from './gen-scaffold.mjs';

function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
const r = rng(20261214);
const pick = (xs) => xs[Math.floor(r() * xs.length)];
const shuffle = (xs) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const h = (s) => parseInt(createHash('sha256').update(s).digest('hex').slice(0, 8), 16);

// ---------- commits ----------
const TEST_REPOS = new Set(['vuejs/router', 'withastro/astro', 'sveltejs/kit']);
const commits = fs.readFileSync('data/raw/commits_all.jsonl', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const seen = new Map();
for (const c of commits) { const k = c.text.toLowerCase(); if (!seen.has(k)) seen.set(k, c); else if (seen.get(k).type !== c.type) seen.set(k, { ...c, dup: true }); }
const uniq = [...seen.values()].filter((c) => !c.dup);
const trainAll = uniq.filter((c) => !TEST_REPOS.has(c.repo));
const testAll = uniq.filter((c) => TEST_REPOS.has(c.repo));
const trainTexts = new Set(trainAll.map((c) => c.text.toLowerCase()));
const testClean = testAll.filter((c) => !trainTexts.has(c.text.toLowerCase()) && c.text.split(' ').length >= 3);
const CLS = ['feat', 'fix', 'docs', 'refactor', 'test', 'chore', 'ci-build', 'perf'];
const testSet = [];
for (const t of CLS) testSet.push(...shuffle(testClean.filter((c) => c.type === t)).slice(0, 30));
const byT = {}; for (const t of CLS) byT[t] = shuffle(trainAll.filter((c) => c.type === t));
const valC = [], trainC = [];
for (const t of CLS) { valC.push(...byT[t].slice(0, 200)); trainC.push(...byT[t].slice(200)); }
// teacher + femto training pool: natural data capped at 6000 per class (keeps the rare classes in view, bounds the GPU hour)
const CAP = 6000; const trainCap = []; for (const t of CLS) trainCap.push(...trainC.filter((c) => c.type === t).slice(0, CAP));
fs.writeFileSync('data/commit-test.json', JSON.stringify(shuffle(testSet).map((c, i) => ({ id: 'c' + i, text: c.text, label: c.type, repo: c.repo }))));
fs.writeFileSync('data/commit-val.json', JSON.stringify(shuffle(valC).map((c) => ({ text: c.text, label: c.type }))));
fs.writeFileSync('data/commit-train.json', JSON.stringify(shuffle(trainCap).map((c) => ({ text: c.text, label: c.type }))));
console.log('commit test', testSet.length, 'val', valC.length, 'train', trainCap.length, 'of', trainC.length);

// ---------- config ----------
const raw = JSON.parse(fs.readFileSync('data/raw/npm_manifests.json', 'utf8')).filter((m) => validate(JSON.stringify(m)) === 'ok');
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
const partOf = (m) => { const x = h(m.name) % 10; return x < 7 ? 'train' : x < 8 ? 'val' : 'test'; };
const bases = raw.map(slim).filter((m) => validate(JSON.stringify(m)) === 'ok');
const split = { train: [], val: [], test: [] };
for (const m of bases) split[partOf(m)].push(m);
function mk(bs, perBase) {
  const out = [];
  for (const m of bs) for (let k = 0; k < perBase; k++) for (const lab of LABELS) { const text = MUT[lab](m); if (validate(text) === lab) out.push({ text, label: lab }); }
  return out;
}
const cTrain = shuffle(mk(split.train, 3)), cVal = shuffle(mk(split.val, 1));
const cTestPool = mk(split.test, 1); const cTest = [];
for (const lab of LABELS) cTest.push(...shuffle(cTestPool.filter((x) => x.label === lab)).slice(0, 14));
fs.writeFileSync('data/config-train.json', JSON.stringify(cTrain));
fs.writeFileSync('data/config-val.json', JSON.stringify(cVal));
fs.writeFileSync('data/config-test.json', JSON.stringify(shuffle(cTest).map((x, i) => ({ id: 'g' + i, ...x }))));
console.log('config bases', bases.length, split.train.length, split.val.length, split.test.length, '→ train', cTrain.length, 'val', cVal.length, 'test', cTest.length);

// ---------- scaffold ----------
const sTestRaw = JSON.parse(fs.readFileSync('data/scaffold-test.json', 'utf8'));
const sTest = []; for (const [label, xs] of Object.entries(sTestRaw)) if (!label.startsWith('_')) for (const text of xs) sTest.push({ text, label });
fs.writeFileSync('data/scaffold-test-flat.json', JSON.stringify(shuffle(sTest).map((x, i) => ({ id: 's' + i, ...x }))));
fs.writeFileSync('data/scaffold-train.json', JSON.stringify(generate(6400, 11)));
fs.writeFileSync('data/scaffold-val.json', JSON.stringify(generate(640, 97)));
console.log('scaffold test', sTest.length);

// ---------- unlabeled POOLS: extra text the teacher labels and the femto distills from (labels are never read from these) ----------
const usedC = new Set(trainCap.map((c) => c.text));
fs.writeFileSync('data/commit-pool.json', JSON.stringify(shuffle(trainC.filter((c) => !usedC.has(c.text))).slice(0, 30000).map((c) => c.text)));
fs.writeFileSync('data/config-pool.json', JSON.stringify(mk(split.train, 3).map((x) => x.text)));
fs.writeFileSync('data/scaffold-pool.json', JSON.stringify(generate(6400, 555).map((x) => x.text)));

// ---------- hashes of every test file (the seal binds these) ----------
const sha = (f) => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const files = ['data/commit-test.json', 'data/config-test.json', 'data/scaffold-test-flat.json'];
fs.writeFileSync('data/TEST-HASHES.json', JSON.stringify(Object.fromEntries(files.map((f) => [f, sha(f)])), null, 2));
console.log(fs.readFileSync('data/TEST-HASHES.json', 'utf8'));
