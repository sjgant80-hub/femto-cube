// diag-r11.mjs — ROUND 11, POST-RUN DIAGNOSIS on VALIDATION ONLY (it names the next cause; it changes nothing that shipped). dev-r11.mjs plus scale=<k>: every leaf of the spec holds k times the buckets, so the byte cost is k times too. Not a claim, not a bar.
// (dev-r11.mjs, unchanged:) PRE-SEAL DEVELOPMENT on VALIDATION ONLY (data/commit-val.json: 40 held-out repositories, 100 per class, scored like the test). Hard labels or the teacher's soft targets; nothing here reads a test item.
// usage: node tools/dev-r11.mjs <name> [spec=SED] [reader=1] [sel=0] [packed=0] [ep=8] [reps=0 (0 = every repository)] [hard=1] [alpha=.5] [lamC=1] [cLo=.4] [cHi=.9] [from=1] [seed=41]
import fs from 'node:fs';
import { LANE_LABELS } from '../src/gate.mjs';
import { unpack8, inspect8 } from '../src/sedenion.mjs';
import { prepSed, trainSed, sedModel, records, at, pack8 } from './sed-lib.mjs';
import { SPECS } from './specs-r11.mjs';
import { softmax } from './cube-lib.mjs';
import { T_SOFT, ALPHA } from './fit-lib.mjs';
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const [name, ...kv] = process.argv.slice(2), A = Object.fromEntries(kv.map((x) => x.split('=')));
const num = (k, d) => (A[k] === undefined ? d : +A[k]);
const CLS = LANE_LABELS.commit, K = CLS.length;
function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
const shuffleSeed = (xs, seed) => { const r = rng(seed), a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const scaleSpec = (sp, k) => sp.map((v) => (v.leaves ? { leaves: v.leaves.map((l) => ({ ...l, D: Math.max(4, Math.round(l.D * k)) })) } : { ...v, D: Math.max(4, Math.round(v.D * k)) }));
const spec = scaleSpec(SPECS[A.spec || 'SED'], +(A.scale || 1)), hard = num('hard', 1) === 1, reps = num('reps', 0);
let train = J('data/commit-train.json').filter((x) => x.bal);
if (reps) { const repos = [...new Set(train.map((x) => x.repo))].sort(), keep = new Set(shuffleSeed(repos, 20261210).slice(0, reps)); train = train.filter((x) => keep.has(x.repo)); }
const T = hard ? null : J('out/teacher/vertex7.json').commit_logits_by_id, pool = hard ? [] : J('data/commit-pool.json');
const hardT = (r) => { const h = new Array(K).fill(0); h[CLS.indexOf(r.label)] = 1; return h; };
const targets = hard ? train.map(hardT) : [...train.map((r) => softmax(T[r.id], T_SOFT).map((v, k) => ALPHA * v + (1 - ALPHA) * hardT(r)[k])), ...pool.map((p) => softmax(T[p.id], T_SOFT))];
const texts = [...train.map((r) => r.text), ...pool.map((p) => p.text)];
console.log('rows', train.length, 'pool', pool.length, 'repos', new Set(train.map((x) => x.repo)).size, 'spec', A.spec || 'SED', JSON.stringify(A));
const t0 = Date.now(), idx = prepSed(texts, spec);
const sel = num('sel', 0) ? { alpha: num('alpha', 0.5), lamC: num('lamC', 32), lamB: num('lamB', 0), lamBV: num('lamBV', 0), soft: num('soft', 0), cLo: num('cLo', 0.4), cHi: num('cHi', 0.9), from: num('from', 1) } : null;
const params = trainSed({ spec, K, idx, targets, packed: num('packed', 0) === 1, reader: num('reader', 1) === 1, sel, epochs: num('ep', 8), seed: num('seed', 41), log: (s) => console.log(JSON.stringify(s)) });
const model = sedModel({ spec, K, params, seam: 0, packed: num('packed', 0), S: num('S', 32), tol: 0 });
const bytes = pack8(model); if (!bytes) throw new Error('could not pack');
const m = unpack8(bytes), val = J('data/commit-val.json'), recs = records(m, val, CLS);
fs.mkdirSync('out/diag11', { recursive: true }); fs.writeFileSync(`out/diag11/${name}.fmt`, bytes); fs.writeFileSync(`out/diag11/${name}.recs.json`, JSON.stringify(recs));
const rows_ = [0, 0.02, 0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6].map((rho) => at(recs, rho, CLS)), cc = (r, k) => r.perClass[k], rr = (r) => ({ rho: r.rho, refused: r.refusedShare, accAns: r.accAnswered, entAns: r.entropyAccAnswered, accGuess: r.accGuess, aucShadow: r.aucShadow, aucDoubt: r.aucDoubt, aucEntropy: r.aucEntropy, perfRoR: (cc(r, 'perf')[0] + cc(r, 'perf')[1]) / cc(r, 'perf')[3], refactorRoR: (cc(r, 'refactor')[0] + cc(r, 'refactor')[1]) / cc(r, 'refactor')[3] });
const rep = { name, bytes: bytes.length, seconds: Math.round((Date.now() - t0) / 1000), args: A, accGuess: rows_[0].accGuess, perClassGuess: Object.fromEntries(CLS.map((k) => [k, +(recs.filter((r) => r.label === k && r.hit).length / recs.filter((r) => r.label === k).length).toFixed(2)])), table: rows_.map(rr) };
console.log(JSON.stringify(rep)); fs.writeFileSync(`out/diag11/${name}.json`, JSON.stringify(rep));
