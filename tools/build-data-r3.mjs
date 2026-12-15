// build-data-r3.mjs — ROUND 3 data. New in round 3:
//  scaffold POOL : a NATURAL pool — real PyPI summaries, npm descriptions and GitHub repo descriptions (tools/fetch-natural.mjs) + round 2's model-written briefs.
//                  Each natural item carries the ecosystem it came from; the teacher labels it, restricted to the classes that ecosystem can have.
//  scaffold VAL  : round 2's held-out-style briefs + a NATURAL weakly-labelled set held out of the pool (label from PyPI classifier / npm bin+keywords / GitHub topic)
//  scaffold TEST : 96 fresh briefs written by the frontier model (data/raw/scaffold-test-r3.json)
//  commit TEST   : fresh subjects from 8 public repos that appear nowhere before (deno, nitro, unocss, vueuse, trpc, pinia, tanstack router, prisma); round 2's test repos become TRAIN
//  config TEST   : fresh npm packages, none in rounds 1-2
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { validate } from '../src/validate.mjs';
function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
const r = rng(20261216);
const pick = (xs) => xs[Math.floor(r() * xs.length)];
const shuffle = (xs) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const lines = (f) => fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const h = (s) => parseInt(createHash('sha256').update(s).digest('hex').slice(0, 8), 16);
const CLS = ['feat', 'fix', 'docs', 'refactor', 'test', 'chore', 'ci-build', 'perf'];

// ---------- commit ----------
const r1 = lines('data/raw/commits_all.jsonl'), r2 = lines('data/raw/r2/commits_all.jsonl'), r3 = lines('data/raw/r3/commits_all.jsonl');
const known = new Set([...r1, ...r2].map((c) => c.text.toLowerCase()));
const seenT = new Set();
const fresh = r3.filter((c) => !known.has(c.text.toLowerCase()) && c.text.split(' ').length >= 3 && !seenT.has(c.text.toLowerCase()) && seenT.add(c.text.toLowerCase()));
const testC = [];
for (const t of CLS) { // round-robin over repos so no one repo dominates a class
  const byRepo = {}; for (const c of shuffle(fresh.filter((x) => x.type === t))) (byRepo[c.repo] ||= []).push(c);
  const repos = Object.keys(byRepo).sort(); const got = [];
  for (let k = 0; got.length < 30 && repos.some((rp) => byRepo[rp][k]); k++) for (const rp of repos) if (byRepo[rp][k] && got.length < 30) got.push(byRepo[rp][k]);
  testC.push(...got);
}
fs.writeFileSync('data/commit-test.json', JSON.stringify(shuffle(testC).map((c, i) => ({ id: 'c' + i, text: c.text, label: c.type, repo: c.repo }))));
// train: round 2's five test repos join the natural train set (class-capped like before)
const trainPrev = J('data/commit-train.json'); const prevTexts = new Set(trainPrev.map((x) => x.text.toLowerCase()));
const valTexts = new Set(J('data/commit-val.json').map((x) => x.text.toLowerCase()));
const extra = []; const seenE = new Set();
for (const c of shuffle(r2)) { const k = c.text.toLowerCase(); if (prevTexts.has(k) || valTexts.has(k) || seenE.has(k) || c.text.split(' ').length < 3) continue; seenE.add(k); extra.push({ text: c.text, label: c.type }); }
fs.writeFileSync('data/commit-train.json', JSON.stringify(shuffle([...trainPrev, ...extra])));
console.log('commit test', testC.length, 'train', trainPrev.length, '+', extra.length);

// ---------- config TEST ----------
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
const oldNames = new Set([...J('data/raw/npm_manifests.json'), ...J('data/raw/npm_manifests_r2.json')].map((m) => m.name));
const bases = J('data/raw/npm_manifests_r3.json').filter((m) => !oldNames.has(m.name) && validate(JSON.stringify(m)) === 'ok').map(slim).filter((m) => validate(JSON.stringify(m)) === 'ok');
const poolG = []; for (const m of bases) for (const lab of LABELS) { const text = MUT[lab](m); if (validate(text) === lab) poolG.push({ text, label: lab }); }
const testG = []; for (const lab of LABELS) testG.push(...shuffle(poolG.filter((x) => x.label === lab)).slice(0, 14));
fs.writeFileSync('data/config-test.json', JSON.stringify(shuffle(testG).map((x, i) => ({ id: 'g' + i, ...x }))));
console.log('config bases', bases.length, 'test', testG.length);

// ---------- scaffold ----------
const raw = J('data/raw/scaffold-test-r3.json');
fs.writeFileSync('data/scaffold-test.json', JSON.stringify({ _note: 'ROUND 3. Independently authored by the frontier model in a fresh session for the scaffold lane\'s HELD-OUT test (not produced by any training generator). One label per brief = the scaffold the author intended.', ...raw }));
const sT = []; for (const [label, xs] of Object.entries(raw)) for (const text of xs) sT.push({ text, label });
fs.writeFileSync('data/scaffold-test-flat.json', JSON.stringify(shuffle(sT).map((x, i) => ({ id: 's' + i, ...x }))));
const testTexts = new Set(sT.map((x) => x.text.toLowerCase()));
// natural items: from the fetch + the npm manifests already on disk (rounds 1-2)
const nat = J('data/raw/r3/natural.json'); const have = new Set(nat.map((x) => x.text.toLowerCase()));
for (const m of [...J('data/raw/npm_manifests.json'), ...J('data/raw/npm_manifests_r2.json')]) {
  const t = (m.description || '').replace(/\s+/g, ' ').trim(); if (t.length < 24 || t.length > 260 || have.has(t.toLowerCase()) || (t.match(/[\x20-\x7e]/g) || []).length / t.length < 0.97) continue; have.add(t.toLowerCase());
  const kw = (m.keywords || []).map((x) => String(x).toLowerCase()); const api = kw.some((k) => ['express', 'fastify', 'koa', 'hapi', 'nestjs', 'restify', 'rest-api', 'api-server', 'http-server'].includes(k));
  nat.push({ text: t, src: 'npm', allow: ['node-cli', 'node-lib', 'node-api'], weak: m.bin ? 'node-cli' : api ? 'node-api' : 'node-lib' });
}
const natClean = nat.filter((x) => !testTexts.has(x.text.toLowerCase()));
// 12% of natural items (by hash) are held out as the natural VAL, balanced to at most 100 per weak class; the rest are the POOL
const isVal = (x) => h(x.text) % 100 < 12;
const natValAll = natClean.filter(isVal), natPool = natClean.filter((x) => !isVal(x));
const natVal = []; for (const c of ['python-cli', 'python-lib', 'python-api', 'node-cli', 'node-lib', 'node-api', 'react-spa', 'static-site']) natVal.push(...shuffle(natValAll.filter((x) => x.weak === c)).slice(0, 100));
const llmTrain = J('data/raw/scaffold-train-r2.json'), llmVal = J('data/raw/scaffold-val-r2.json'), llmPool = J('data/raw/scaffold-pool-r2.json');
const seenS = new Set(testTexts); const dd = (xs, f = (x) => x.text) => xs.filter((x) => { const k = f(x).toLowerCase(); if (k.includes('�') || seenS.has(k)) return false; seenS.add(k); return true; });
const tr = dd(shuffle(llmTrain)), lv = dd(shuffle(llmVal)), nv = dd(natVal);
const pool = dd(shuffle([...natPool.map((x) => ({ text: x.text, allow: x.allow, src: x.src })), ...llmPool.map((x) => ({ text: x.text, allow: null, src: 'llm' }))]));
fs.writeFileSync('data/scaffold-train.json', JSON.stringify(tr));
fs.writeFileSync('data/scaffold-val.json', JSON.stringify([...lv, ...nv.map((x) => ({ text: x.text, label: x.weak, src: 'natural' }))]));
fs.writeFileSync('data/scaffold-pool.json', JSON.stringify(pool));
const cnt = {}; for (const x of pool) cnt[x.src] = (cnt[x.src] || 0) + 1;
console.log('scaffold test', sT.length, 'train', tr.length, 'val llm', lv.length, 'val natural', nv.length, 'pool', pool.length, cnt);

const sha = (f) => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const files = ['data/commit-test.json', 'data/config-test.json', 'data/scaffold-test-flat.json'];
fs.writeFileSync('data/TEST-HASHES.json', JSON.stringify(Object.fromEntries(files.map((f) => [f, sha(f)])), null, 2));
