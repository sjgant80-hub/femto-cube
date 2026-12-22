// build-data-r13.mjs — ROUND 13 data. Training, pool and validation are round 11's (and round 12's), BYTE FOR BYTE (data/commit-train.json, commit-pool.json, commit-val.json, commit-val-natural.json are not rewritten: the same ids, the same
// records, vertex 7's logits keyed by id stay valid, and round 11's and 12's validation numbers stay comparable). What this script writes is the FRESH SEALED TEST and the files that depend on it:
//   data/commit-test.json     the FRESH test: 30 per class round-robin over the 16 new repositories (data/raw/r13/split.json); no subject seen in any training / pool / validation record or in any earlier round's test
//   data/commit-test-nat.json the NATURAL-MIX commit set: up to 25 further commits of each of the same 16 repositories at their own class mix (none in the balanced test, none seen in any earlier record), for the class-mix claim
//   data/commit-streams.json  { test, val, r10test, r11test, r12test }: every mined record of each repository in time order (no labels); the sealed items carry their id. `val`, `r10test`, `r11test` are earlier rounds', unchanged; round 12's `test` is kept as `r12test`
//   data/r12-commit-test.json round 12's fresh test, kept as a frozen secondary check (never the design); data/r11-commit-test.json and data/r10-commit-test.json are earlier rounds', unchanged
//   data/config-test.json     126 fresh npm manifests (none in rounds 1-12), 14 per defect label
//   data/scaffold-test.json, scaffold-test-flat.json   96 fresh briefs written for round 13 by a separate agent
// usage: node tools/build-data-r13.mjs
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { validate } from '../src/validate.mjs';
import { record, SEP } from './mine-r9.mjs';
function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
const r = rng(20261223);
const pick = (xs) => xs[Math.floor(r() * xs.length)];
const shuffle = (xs) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const CLS = ['feat', 'fix', 'docs', 'refactor', 'test', 'chore', 'ci-build', 'perf'];
const split = J('data/raw/r10/split.json'), split13 = J('data/raw/r13/split.json');
const rowsOf = (repo, rd) => { const f = `data/raw/${rd}/rows/${repo.replace('/', '_')}.jsonl`; return fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []; };
const forgeOf = (repo, rd) => { const f = `data/raw/${rd}/forge/${repo.replace('/', '_')}.json`; return fs.existsSync(f) ? J(f) : null; };
const dsOf = (repo, rd) => { const f = `data/raw/${rd}/ds/${repo.replace('/', '_')}.json`; return fs.existsSync(f) ? J(f) : {}; };
const withText = (repo, rd) => { const fg = forgeOf(repo, rd) || {}, ds = dsOf(repo, rd); return rowsOf(repo, rd).map((x) => { const g = fg[x.sha]; return { ...x, text: record(x.c, x.subject, x.diff, g && { labels: g.labels.slice(0, 8).join(', '), issue: g.issues.join(' / ').slice(0, 160) }) + SEP + 'dshape: ' + (ds[x.sha] || '(none)') }; }); };
const ordered = (rows) => rows.map((x, i) => ({ x, i })).sort((a, b) => a.x.ct - b.x.ct || b.i - a.i).map((o) => o.x);
const cover = (xs) => ({ n: xs.length, diff: xs.filter((c) => !c.text.includes('diff: (none)' + SEP)).length, dshape: xs.filter((c) => !c.text.endsWith('dshape: (none)')).length, labels: xs.filter((c) => !c.text.includes('labels: (none)')).length, issue: xs.filter((c) => !c.text.includes('issue: (none)')).length, classes: Object.fromEntries(CLS.map((k) => [k, xs.filter((c) => (c.label || c.type) === k).length])) });
const roundRobin = (xs, per) => { const out = []; for (const t of CLS) { const by = {}; for (const c of xs.filter((x) => x.type === t)) (by[c.repo] ||= []).push(c); const repos = Object.keys(by).sort(); const got = []; for (let k = 0; got.length < per && repos.some((rp) => by[rp][k]); k++) for (const rp of repos) if (by[rp][k] && got.length < per) got.push(by[rp][k]); out.push(...got); } return out; };
const report = { round: 13, split: split13.rule };
if (!fs.existsSync('data/r12-commit-test.json')) fs.copyFileSync('rounds/r12/data/commit-test.json', 'data/r12-commit-test.json'); // round 12's fresh test, a frozen secondary check from here on

// ---------- the subjects every earlier record carries (a fresh test item must be none of them) ----------
const known = new Set();
for (const repo of [...split.train, ...split.val]) for (const x of rowsOf(repo, 'r10')) known.add(x.subject.toLowerCase());
for (const f of ['data/raw/r9/train-raw.jsonl', 'data/raw/r9/test-raw.jsonl']) for (const l of fs.readFileSync(f, 'utf8').split('\n')) { const m = /"subject":"((?:[^"\\]|\\.)*)"/.exec(l); if (m) known.add(JSON.parse('"' + m[1] + '"').toLowerCase()); }
for (const f of ['rounds/r10/data/commit-test.json', 'rounds/r11/data/commit-test.json', 'rounds/r12/data/commit-test.json']) for (const x of J(f)) known.add(x.text.split(SEP)[0].toLowerCase());

// ---------- the FRESH test ----------
const testRepos = split13.test.filter((x) => rowsOf(x, 'r13').length && forgeOf(x, 'r13') && fs.existsSync(`data/raw/r13/ds/${x.replace('/', '_')}.json`));
const testAll = testRepos.flatMap((repo) => withText(repo, 'r13'));
const seenT = new Set(), freshC = shuffle(testAll).filter((c) => { const k = c.subject.toLowerCase(); if (known.has(k) || seenT.has(k)) return false; seenT.add(k); return true; });
const testC = roundRobin(freshC, 30);
for (const t of CLS) if (testC.filter((c) => c.type === t).length < 30 && !process.env.R13_DRY) throw new Error('not enough fresh ' + t);
const testRows = shuffle(testC).map((c, i) => ({ id: 'c' + i, text: c.text, label: c.type, repo: c.repo, sha: c.sha }));
fs.writeFileSync('data/commit-test.json', JSON.stringify(testRows));
report.test = { repos: testRepos.length, items: cover(testRows), byRepo: Object.fromEntries(testRepos.map((x) => [x, testRows.filter((y) => y.repo === x).length])) };

// ---------- the NATURAL-MIX set: up to 25 further commits of every fresh repository, at its own class mix ----------
const taken = new Set(testRows.map((x) => x.sha)), natRows = [];
for (const repo of [...testRepos].sort()) { const rest = shuffle(freshC.filter((c) => c.repo === repo && !taken.has(c.sha))).slice(0, 25); for (const c of rest) { taken.add(c.sha); natRows.push({ id: 'n' + natRows.length, text: c.text, label: c.type, repo: c.repo, sha: c.sha }); } }
fs.writeFileSync('data/commit-test-nat.json', JSON.stringify(natRows));
report.testNat = { items: cover(natRows) };

// ---------- the streams ----------
const old = J('data/commit-streams.json'), streams = { test: {}, val: old.val, r10test: old.r10test, r11test: old.r11test, r12test: old.r12test || old.test };
const idOf = new Map(testRows.map((x) => [x.sha, x.id]));
for (const repo of [...testRepos].sort()) streams.test[repo] = ordered(testAll.filter((x) => x.repo === repo)).map((x) => ({ sha: x.sha, ct: x.ct, text: x.text, id: idOf.get(x.sha) || null }));
fs.writeFileSync('data/commit-streams.json', JSON.stringify(streams));
for (const k of ['test', 'val', 'r10test', 'r11test', 'r12test']) report['streams_' + k] = { repos: Object.keys(streams[k]).length, records: Object.values(streams[k]).reduce((a, x) => a + x.length, 0), items: Object.values(streams[k]).reduce((a, x) => a + x.filter((y) => y.id).length, 0) };

// ---------- config TEST: fresh npm packages, none in rounds 1-12 ----------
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
const oldNames = new Set(['', '_r2', '_r3', '_r4', '_r5', '_r6', '_r8', '_r9', '_r10', '_r11', '_r12'].flatMap((s) => J(`data/raw/npm_manifests${s}.json`)).map((m) => m.name));
const bases = J('data/raw/npm_manifests_r13.json').filter((m) => !oldNames.has(m.name) && validate(JSON.stringify(m)) === 'ok').map(slim).filter((m) => validate(JSON.stringify(m)) === 'ok');
const poolG = []; for (const m of bases) for (const lab of LABELS) { const text = MUT[lab](m); if (validate(text) === lab) poolG.push({ text, label: lab }); }
const testG = []; for (const lab of LABELS) testG.push(...shuffle(poolG.filter((x) => x.label === lab)).slice(0, 14));
fs.writeFileSync('data/config-test.json', JSON.stringify(shuffle(testG).map((x, i) => ({ id: 'g' + i, ...x }))));
report.config = { bases: bases.length, test: testG.length };

// ---------- scaffold TEST: 96 fresh briefs written for round 13 ----------
const raw = J('data/raw/scaffold-test-r13.json');
const trainTexts = new Set([...J('data/scaffold-train.json'), ...J('data/scaffold-val.json'), ...J('data/scaffold-pool.json')].map((x) => x.text.toLowerCase()));
for (const f of ['r3', 'r4', 'r5', 'r6', 'r8', 'r9', 'r10', 'r11', 'r12'].map((x) => `data/raw/scaffold-test-${x}.json`)) for (const x of Object.values(J(f)).flat()) if (typeof x === 'string') trainTexts.add(x.toLowerCase());
const sT = []; for (const [label, xs] of Object.entries(raw)) { if (label.startsWith('_')) continue; for (const text of xs) { if (trainTexts.has(text.toLowerCase())) throw new Error('a test brief is in earlier data: ' + text); sT.push({ text, label }); } }
if (sT.length !== 96) throw new Error('want 96 briefs, have ' + sT.length);
fs.writeFileSync('data/scaffold-test.json', JSON.stringify({ _note: 'ROUND 13. Written by a frontier model in a separate agent for the scaffold lane\'s HELD-OUT test (not produced by any training generator; about half name the language or framework, half do not). One label per brief = the scaffold the author intended.', ...raw }));
fs.writeFileSync('data/scaffold-test-flat.json', JSON.stringify(shuffle(sT).map((x, i) => ({ id: 's' + i, ...x }))));
report.scaffold = { test: sT.length };

const sha = (f) => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const files = ['data/commit-test.json', 'data/commit-test-nat.json', 'data/config-test.json', 'data/scaffold-test-flat.json', 'data/commit-streams.json', 'data/r10-commit-test.json', 'data/r11-commit-test.json', 'data/r12-commit-test.json'];
fs.writeFileSync('data/TEST-HASHES.json', JSON.stringify(Object.fromEntries(files.map((f) => [f, sha(f)])), null, 2));
fs.writeFileSync('data/DATA-R13.json', JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1).slice(0, 4000));
