// build-data-r11.mjs — ROUND 11 data. The commit records are round 10's, byte for byte, plus ONE segment: "dshape: a=14 d=9 mv=3 ..." (src/dshape.mjs, mined by tools/mine-r11.mjs from the full
// old and new text of the files each commit touched): the shape of the change, what it DID. Training, pool and validation are round 10's records in round 10's order (so every id, and vertex 7's logits
// keyed by id, stay valid); the FRESH SEALED TEST is 16 repositories in no earlier round (data/raw/r11/split.json). Round 10's own test is kept as a frozen secondary check (data/r10-commit-test.json).
//   data/commit-train.json, commit-pool.json, commit-val.json, commit-val-natural.json   round 10's, with the shape segment appended
//   data/commit-test.json     the FRESH test: 30 per class round-robin over the 16 new repositories; no subject seen in any training / pool / validation / round-10-test record
//   data/commit-streams.json  { test, val, r10test }: every mined record of each repository in time order (no labels); the sealed items carry their id
//   data/r10-commit-test.json round 10's test with the shape segment (the frozen secondary check)
// Config and scaffold TEST are fresh again (new npm packages, 96 new briefs).
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { validate } from '../src/validate.mjs';
import { record, SEP } from './mine-r9.mjs';
function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
const r = rng(20261218); // the same seed as round 10: validation is drawn first, so it is the same validation
const pick = (xs) => xs[Math.floor(r() * xs.length)];
const shuffle = (xs) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const CLS = ['feat', 'fix', 'docs', 'refactor', 'test', 'chore', 'ci-build', 'perf'];
const split = J('data/raw/r10/split.json'), split11 = J('data/raw/r11/split.json');
const rowsOf = (repo, rd = 'r10') => { const f = `data/raw/${rd}/rows/${repo.replace('/', '_')}.jsonl`; return fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []; };
const forgeOf = (repo, rd = 'r10') => { const f = `data/raw/${rd}/forge/${repo.replace('/', '_')}.json`; return fs.existsSync(f) ? J(f) : null; };
const dsOf = (repo) => { const f = `data/raw/r11/ds/${repo.replace('/', '_')}.json`; return fs.existsSync(f) ? J(f) : {}; };
const withText = (repo, rd = 'r10') => { const fg = forgeOf(repo, rd) || {}, ds = dsOf(repo); return rowsOf(repo, rd).map((x) => { const g = fg[x.sha]; return { ...x, text: record(x.c, x.subject, x.diff, g && { labels: g.labels.slice(0, 8).join(', '), issue: g.issues.join(' / ').slice(0, 160) }) + SEP + 'dshape: ' + (ds[x.sha] || '(none)') }; }); };
const ordered = (rows) => rows.map((x, i) => ({ x, i })).sort((a, b) => a.x.ct - b.x.ct || b.i - a.i).map((o) => o.x);
const cover = (xs) => ({ n: xs.length, diff: xs.filter((c) => !c.text.includes('diff: (none)' + SEP)).length, dshape: xs.filter((c) => !c.text.endsWith('dshape: (none)')).length, labels: xs.filter((c) => !c.text.includes('labels: (none)')).length, issue: xs.filter((c) => !c.text.includes('issue: (none)')).length, classes: Object.fromEntries(CLS.map((k) => [k, xs.filter((c) => (c.label || c.type) === k).length])) });
const mined = (repos, rd = 'r10') => repos.filter((x) => rowsOf(x, rd).length && forgeOf(x, rd) && (rd === 'r11' ? fs.existsSync(`data/raw/r11/ds/${x.replace('/', '_')}.json`) : fs.existsSync(`data/raw/r11/ds/${x.replace('/', '_')}.json`)));
const report = { split: split.rule };

// ---------- train / pool: every training repository that was mined and forged ----------
const trainRepos = mined(split.train), valRepos = mined(split.val), testRepos = mined(split11.test, 'r11'), r10TestRepos = mined(split.test);
const trainRows = [], poolRows = [];
for (const repo of trainRepos) for (const x of withText(repo)) (x.part === 'train' ? trainRows : poolRows).push(x);
const train = trainRows.map((x, i) => ({ id: 't' + i, text: x.text, label: x.type, repo: x.repo, bal: x.bal, nat: x.nat }));
const pool = poolRows.map((x, i) => ({ id: 'p' + i, text: x.text, repo: x.repo }));
fs.writeFileSync('data/commit-train.json', JSON.stringify(train));
fs.writeFileSync('data/commit-pool.json', JSON.stringify(pool));
report.train = { repos: trainRepos.length, bal: cover(train.filter((x) => x.bal)), nat: cover(train.filter((x) => x.nat)), pool: pool.length };

// ---------- validation, scored like the test ----------
const valAll = valRepos.flatMap((repo) => withText(repo));
const seenV = new Set(), valU = shuffle(valAll).filter((c) => { const k = c.subject.toLowerCase(); if (seenV.has(k)) return false; seenV.add(k); return true; });
const roundRobin = (xs, per) => { const out = []; for (const t of CLS) { const by = {}; for (const c of xs.filter((x) => x.type === t)) (by[c.repo] ||= []).push(c); const repos = Object.keys(by).sort(); const got = []; for (let k = 0; got.length < per && repos.some((rp) => by[rp][k]); k++) for (const rp of repos) if (by[rp][k] && got.length < per) got.push(by[rp][k]); out.push(...got); } return out; };
const valC = roundRobin(valU, 100), idV = new Map();
const valRows = shuffle(valC).map((c, i) => { idV.set(c.sha, 'v' + i); return { id: 'v' + i, text: c.text, label: c.type, repo: c.repo, sha: c.sha }; });
fs.writeFileSync('data/commit-val.json', JSON.stringify(valRows));
fs.writeFileSync('data/commit-val-natural.json', JSON.stringify(valU.slice(0, 2000).map((c, i) => ({ id: 'n' + i, text: c.text, label: c.type, repo: c.repo }))));
report.val = { repos: valRepos.length, items: cover(valRows), perClass: Object.fromEntries(CLS.map((k) => [k, valRows.filter((x) => x.label === k).length])) };

// ---------- the FRESH test ----------
const r9 = J('data/raw/r9/data-r9/commit-train.json');
const known = new Set([...trainRows, ...poolRows, ...valAll].map((c) => c.subject.toLowerCase()));
for (const f of ['data/raw/r9/train-raw.jsonl', 'data/raw/r9/test-raw.jsonl']) for (const l of fs.readFileSync(f, 'utf8').split('\n')) { const m = /"subject":"((?:[^"\\]|\\.)*)"/.exec(l); if (m) known.add(JSON.parse('"' + m[1] + '"').toLowerCase()); }
const r10Items = J('rounds/r10/data/commit-test.json'); for (const x of r10Items) known.add(x.text.split(SEP)[0].toLowerCase());
const testAll = testRepos.flatMap((repo) => withText(repo, 'r11'));
const seenT = new Set(), freshC = shuffle(testAll).filter((c) => { const k = c.subject.toLowerCase(); if (known.has(k) || seenT.has(k)) return false; seenT.add(k); return true; });
const testC = roundRobin(freshC, 30);
for (const t of CLS) if (testC.filter((c) => c.type === t).length < 30 && !process.env.R11_DRY) throw new Error('not enough fresh ' + t); // R11_DRY: a pipeline check on partly mined data, never sealed
const testRows = shuffle(testC).map((c, i) => ({ id: 'c' + i, text: c.text, label: c.type, repo: c.repo, sha: c.sha }));
fs.writeFileSync('data/commit-test.json', JSON.stringify(testRows));
report.test = { repos: testRepos.length, items: cover(testRows), byRepo: Object.fromEntries(testRepos.map((x) => [x, testRows.filter((y) => y.repo === x).length])) };

// ---------- the streams ----------
const r10All = r10TestRepos.flatMap((repo) => withText(repo)), idR10 = new Map(r10Items.map((x) => [x.sha, x.id]));
const streams = { test: {}, val: {}, r10test: {} }, idOf = new Map([...testRows.map((x) => [x.sha, x.id]), ...idV]);
for (const [kind, rows, repos, ids] of [['test', testAll, testRepos, idOf], ['val', valAll, valRepos, idOf], ['r10test', r10All, r10TestRepos, idR10]])
  for (const repo of [...repos].sort()) streams[kind][repo] = ordered(rows.filter((x) => x.repo === repo)).map((x) => ({ sha: x.sha, ct: x.ct, text: x.text, id: ids.get(x.sha) || null }));
fs.writeFileSync('data/commit-streams.json', JSON.stringify(streams));
for (const k of ['test', 'val', 'r10test']) report['streams_' + k] = { repos: Object.keys(streams[k]).length, records: Object.values(streams[k]).reduce((a, x) => a + x.length, 0), items: Object.values(streams[k]).reduce((a, x) => a + x.filter((y) => y.id).length, 0) };

// ---------- the frozen round-10 test (secondary check): its items byte for byte, plus the shape segment ----------
const byShaText = new Map(r10All.map((x) => [x.sha, x.text]));
fs.writeFileSync('data/r10-commit-test.json', JSON.stringify(r10Items.map((x) => ({ ...x, text: byShaText.get(x.sha) || x.text + SEP + 'dshape: (none)' }))));
report.r10test = { items: r10Items.length, shaped: r10Items.filter((x) => byShaText.has(x.sha) && !byShaText.get(x.sha).endsWith('dshape: (none)')).length };

// ---------- config TEST: fresh npm packages, none in rounds 1-9 ----------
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
const oldNames = new Set(['', '_r2', '_r3', '_r4', '_r5', '_r6', '_r8', '_r9', '_r10'].flatMap((s) => J(`data/raw/npm_manifests${s}.json`)).map((m) => m.name));
const bases = J('data/raw/npm_manifests_r11.json').filter((m) => !oldNames.has(m.name) && validate(JSON.stringify(m)) === 'ok').map(slim).filter((m) => validate(JSON.stringify(m)) === 'ok');
const poolG = []; for (const m of bases) for (const lab of LABELS) { const text = MUT[lab](m); if (validate(text) === lab) poolG.push({ text, label: lab }); }
const testG = []; for (const lab of LABELS) testG.push(...shuffle(poolG.filter((x) => x.label === lab)).slice(0, 14));
fs.writeFileSync('data/config-test.json', JSON.stringify(shuffle(testG).map((x, i) => ({ id: 'g' + i, ...x }))));
report.config = { bases: bases.length, test: testG.length };

// ---------- scaffold TEST: 96 fresh briefs written for round 11 ----------
const raw = J('data/raw/scaffold-test-r11.json');
const trainTexts = new Set([...J('data/scaffold-train.json'), ...J('data/scaffold-val.json'), ...J('data/scaffold-pool.json')].map((x) => x.text.toLowerCase()));
for (const f of ['r3', 'r4', 'r5', 'r6', 'r8', 'r9', 'r10'].map((x) => `data/raw/scaffold-test-${x}.json`)) for (const x of Object.values(J(f)).flat()) trainTexts.add(x.toLowerCase());
const sT = []; for (const [label, xs] of Object.entries(raw)) for (const text of xs) { if (trainTexts.has(text.toLowerCase())) throw new Error('a test brief is in earlier data: ' + text); sT.push({ text, label }); }
if (sT.length !== 96) throw new Error('want 96 briefs, have ' + sT.length);
fs.writeFileSync('data/scaffold-test.json', JSON.stringify({ _note: 'ROUND 11. Written by a frontier model in a separate agent for the scaffold lane\'s HELD-OUT test (not produced by any training generator; about half name the language or framework, half do not). One label per brief = the scaffold the author intended.', ...raw }));
fs.writeFileSync('data/scaffold-test-flat.json', JSON.stringify(shuffle(sT).map((x, i) => ({ id: 's' + i, ...x }))));
report.scaffold = { test: sT.length };

const sha = (f) => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const files = ['data/commit-test.json', 'data/config-test.json', 'data/scaffold-test-flat.json', 'data/commit-streams.json', 'data/r10-commit-test.json'];
fs.writeFileSync('data/TEST-HASHES.json', JSON.stringify(Object.fromEntries(files.map((f) => [f, sha(f)])), null, 2));
fs.writeFileSync('data/DATA-R11.json', JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1).slice(0, 4000));
