// build-data-r9.mjs — ROUND 9 data. The commit lane's records gain the observations round 8 could not have: the DIFF CONTENT (tools/mine-r9.mjs fetched the blobs of the files each
// commit touched) and what the FORGE knows (tools/forge-r9.mjs: the pull request's labels, the titles of the issues it closes). Train / val / pool come from the same 38 local clones as
// round 8 (rounds 2-6's repositories; validation = the same five held-out repositories); the TEST is FRESH: 12 public repositories in no earlier round. Each repository's records are
// also written in TIME ORDER as a STREAM (data/commit-streams.json), so the coordinator's rolling entropy baseline can run over each repository's own unlabeled records, as it would
// on a user's machine. Config and scaffold TEST are fresh again (new npm packages, 96 new briefs).
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { validate } from '../src/validate.mjs';
import { record } from './mine-r9.mjs';
function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
const r = rng(20261217);
const pick = (xs) => xs[Math.floor(r() * xs.length)];
const shuffle = (xs) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const lines = (f) => fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const CLS = ['feat', 'fix', 'docs', 'refactor', 'test', 'chore', 'ci-build', 'perf'];
const forgeCache = {};
const forgeOf = (repo) => (forgeCache[repo] ||= (() => { const f = `data/raw/r9/forge/${repo.replace('/', '_')}.json`; return fs.existsSync(f) ? J(f) : {}; })());
const textOf = (x) => { const fg = forgeOf(x.repo)[x.sha]; return record(x.c, x.subject, x.diff, fg && { labels: fg.labels.slice(0, 8).join(', '), issue: fg.issues.join(' / ').slice(0, 160) }); };
const ordered = (rows) => rows.map((x, i) => ({ x, i })).sort((a, b) => a.x.ct - b.x.ct || b.i - a.i).map((o) => o.x); // oldest first (git log is newest first: ties keep git's order reversed)

// ---------- commit: train / val / pool ----------
const VALREPOS = new Set(['vitest-dev/vitest', 'vueuse/vueuse', 'honojs/hono', 'vuejs/devtools', 'nuxt/image']);
const all = lines('data/raw/r9/train-raw.jsonl').map((x) => ({ ...x, text: textOf(x) }));
const seenS = new Set(), uniq = [];
for (const c of shuffle(all)) { const k = c.subject.toLowerCase(); if (seenS.has(k)) continue; seenS.add(k); uniq.push(c); }
const valC = uniq.filter((c) => VALREPOS.has(c.repo)).slice(0, 2000), rest = uniq.filter((c) => !VALREPOS.has(c.repo));
const trainC = rest.slice(0, 70000), poolC = rest.slice(70000, 102000);
fs.writeFileSync('data/commit-train.json', JSON.stringify(trainC.map((c) => ({ text: c.text, label: c.type }))));
fs.writeFileSync('data/commit-val.json', JSON.stringify(valC.map((c, i) => ({ id: 'v' + i, text: c.text, label: c.type, repo: c.repo, sha: c.sha }))));
fs.writeFileSync('data/commit-pool.json', JSON.stringify(poolC.map((c) => ({ text: c.text }))));
const cover = (xs) => ({ n: xs.length, diff: xs.filter((c) => !c.text.endsWith('diff: (none)')).length, labels: xs.filter((c) => !c.text.includes('labels: (none)')).length, issue: xs.filter((c) => !c.text.includes('issue: (none)')).length });
console.log('commit train', cover(trainC), 'val', cover(valC), 'pool', poolC.length);

// ---------- commit TEST: fresh repositories; 30 per class, round-robin over repositories ----------
const trainSubj = new Set(all.map((c) => c.subject.toLowerCase()));
const testRaw = lines('data/raw/r9/test-raw.jsonl').map((x) => ({ ...x, text: textOf(x) }));
const seenT = new Set(), freshC = shuffle(testRaw).filter((c) => !trainSubj.has(c.subject.toLowerCase()) && !seenT.has(c.subject.toLowerCase()) && seenT.add(c.subject.toLowerCase()));
const testC = [];
for (const t of CLS) {
  const byRepo = {}; for (const c of freshC.filter((x) => x.type === t)) (byRepo[c.repo] ||= []).push(c);
  const repos = Object.keys(byRepo).sort(); const got = [];
  for (let k = 0; got.length < 30 && repos.some((rp) => byRepo[rp][k]); k++) for (const rp of repos) if (byRepo[rp][k] && got.length < 30) got.push(byRepo[rp][k]);
  if (got.length < 30) throw new Error('not enough fresh ' + t + ': ' + got.length);
  testC.push(...got);
}
const testRows = shuffle(testC).map((c, i) => ({ id: 'c' + i, text: c.text, label: c.type, repo: c.repo, sha: c.sha }));
fs.writeFileSync('data/commit-test.json', JSON.stringify(testRows));
console.log('commit test', cover(testC), 'repos', [...new Set(testC.map((c) => c.repo))].sort().join(' '));

// ---------- the STREAMS: every mined record of each test / val repository in time order; the sealed items carry their id. No label is written into a stream. ----------
const streams = { test: {}, val: {} };
const idOf = new Map([...testRows.map((x) => [x.sha, x.id]), ...valC.map((c, i) => [c.sha, 'v' + i])]);
for (const [kind, rows, repos] of [['test', testRaw, new Set(testRows.map((x) => x.repo))], ['val', all, VALREPOS]])
  for (const repo of [...repos].sort()) streams[kind][repo] = ordered(rows.filter((x) => x.repo === repo)).map((x) => ({ sha: x.sha, ct: x.ct, text: x.text, id: idOf.get(x.sha) || null }));
fs.writeFileSync('data/commit-streams.json', JSON.stringify(streams));
for (const k of ['test', 'val']) { const s = streams[k]; console.log('streams', k, Object.keys(s).length, 'records', Object.values(s).reduce((a, x) => a + x.length, 0), 'items', Object.values(s).reduce((a, x) => a + x.filter((y) => y.id).length, 0)); }

// ---------- config TEST: fresh npm packages, none in rounds 1-8 ----------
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
const oldNames = new Set(['', '_r2', '_r3', '_r4', '_r5', '_r6', '_r8'].flatMap((s) => J(`data/raw/npm_manifests${s}.json`)).map((m) => m.name));
const bases = J('data/raw/npm_manifests_r9.json').filter((m) => !oldNames.has(m.name) && validate(JSON.stringify(m)) === 'ok').map(slim).filter((m) => validate(JSON.stringify(m)) === 'ok');
const poolG = []; for (const m of bases) for (const lab of LABELS) { const text = MUT[lab](m); if (validate(text) === lab) poolG.push({ text, label: lab }); }
const testG = []; for (const lab of LABELS) testG.push(...shuffle(poolG.filter((x) => x.label === lab)).slice(0, 14));
fs.writeFileSync('data/config-test.json', JSON.stringify(shuffle(testG).map((x, i) => ({ id: 'g' + i, ...x }))));
console.log('config bases', bases.length, 'test', testG.length);

// ---------- scaffold TEST: 96 fresh briefs written for round 9 (data/raw/scaffold-test-r9.json), checked against every earlier training and test text ----------
const raw = J('data/raw/scaffold-test-r9.json');
const trainTexts = new Set([...J('data/scaffold-train.json'), ...J('data/scaffold-val.json'), ...J('data/scaffold-pool.json')].map((x) => x.text.toLowerCase()));
for (const f of ['r3', 'r4', 'r5', 'r6', 'r8'].map((x) => `data/raw/scaffold-test-${x}.json`)) for (const x of Object.values(J(f)).flat()) trainTexts.add(x.toLowerCase());
const sT = []; for (const [label, xs] of Object.entries(raw)) for (const text of xs) { if (trainTexts.has(text.toLowerCase())) throw new Error('a test brief is in earlier data: ' + text); sT.push({ text, label }); }
if (sT.length !== 96) throw new Error('want 96 briefs, have ' + sT.length);
fs.writeFileSync('data/scaffold-test.json', JSON.stringify({ _note: 'ROUND 9. Written by the frontier model in a separate session for the scaffold lane\'s HELD-OUT test (not produced by any training generator; half name the language or framework, half do not). One label per brief = the scaffold the author intended.', ...raw }));
fs.writeFileSync('data/scaffold-test-flat.json', JSON.stringify(shuffle(sT).map((x, i) => ({ id: 's' + i, ...x }))));
console.log('scaffold test', sT.length);

const sha = (f) => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const files = ['data/commit-test.json', 'data/config-test.json', 'data/scaffold-test-flat.json', 'data/commit-streams.json'];
fs.writeFileSync('data/TEST-HASHES.json', JSON.stringify(Object.fromEntries(files.map((f) => [f, sha(f)])), null, 2));
