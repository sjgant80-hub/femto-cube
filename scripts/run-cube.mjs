// run-cube.mjs — ROUND 8, THE SEALED CUBE RUN. After scripts/run.mjs (which scores the shipped swarm, C1-C7, exactly as in rounds 1-7), this scores EVERY ARM of the round on the very same
// 400 sealed decisions with the very same build path and scorer, adds the unshrunk GPU teachers' ceiling, lets src/claims-cube.mjs (bars sealed before any femto was fitted) say pass / FAIL for
// C14-C18, and measures how independent the views are. Writes out/CUBE.json. It computes numbers; it moves no bar.
import fs from 'node:fs';
import { unpack } from '../src/femto.mjs';
import { LANE_LABELS } from '../src/gate.mjs';
import { runBuild, classify, score } from '../src/build.mjs';
import { evaluateCube } from '../src/claims-cube.mjs';
import { buildSheet, loadTests } from './sheet.mjs';
import { latentsOf, alignRotations, unshared, ident, applyR } from '../tools/cube-lib.mjs';

const R = (f) => new URL('../' + f, import.meta.url);
const J = (f) => JSON.parse(fs.readFileSync(R(f), 'utf8'));
const lanes = ['commit', 'scaffold', 'config'];
const sheet = buildSheet(), tests = loadTests();

// a swarm = per lane a file; a lane an arm does not define is the shipped one (the config lane is one single femto in every swarm)
function swarm(spec) {
  const file = (l) => { const f = spec.files[l]; return f && fs.existsSync(R(f)) ? f : `out/femtos/${l}.fmt`; };
  const files = Object.fromEntries(lanes.map((l) => [l, new Uint8Array(fs.readFileSync(R(file(l))))]));
  const models = Object.fromEntries(lanes.map((l) => [l, unpack(files[l])]));
  if (lanes.some((l) => !models[l])) throw new Error('a femto of ' + spec.name + ' does not unpack');
  const taus = spec.commitOnly ? { ...J('out/taus.json'), commit: J(spec.tausArm).commit } : J(spec.taus), per = { commit: 0, scaffold: 0, config: 0 };
  let correct = 0, strict = 0;
  for (const b of sheet) {
    const r = runBuild(b.task, models, taus), s = score(r.answers, b.truth);
    per.commit += s.commit.filter(Boolean).length; per.scaffold += s.scaffold ? 1 : 0; per.config += s.config ? 1 : 0;
    correct += s.correct; if (r.complete && s.strict) strict++;
  }
  // raw (ungated) lane accuracy and the per-item hits, for the paired comparisons below
  const raw = {}, hits = {};
  for (const l of ['commit', 'scaffold']) { hits[l] = tests[l].map((x) => classify(l, models[l], x.text).label === x.label); raw[l] = hits[l].filter(Boolean).length; }
  return { name: spec.name, correct, total: sheet.length * 5, strict, perLane: per, raw, hits, bytes: lanes.reduce((a, l) => a + files[l].length, 0), laneBytes: Object.fromEntries(lanes.map((l) => [l, files[l].length])), models };
}
// every arm swarm differs from the shipped one in the COMMIT lane only: the scaffold lane (structure selected on validation, see fit-cube.mjs) and the config lane are the shipped ones in every swarm, so a difference between two arms is the commit lane's
// (the scaffold lane's own arms are reported separately, from the fit report)
const arm = (name) => ({ name, files: { commit: `out/arms/${name}/commit.fmt` }, taus: 'out/taus.json', tausArm: `out/arms/${name}-taus.json`, commitOnly: true });
const res = J('out/RESULT.json');
const full = swarm({ name: 'FULL', files: { commit: 'out/femtos/commit.fmt', scaffold: 'out/femtos/scaffold.fmt' }, taus: 'out/taus.json' });
if (res.metrics.swarm.correct !== full.correct) throw new Error('run.mjs and run-cube.mjs disagree on the shipped swarm: ' + res.metrics.swarm.correct + ' vs ' + full.correct);
const A = { FULL: full };
for (const n of ['S0', 'S1', 'A2', 'A3', 'J0', 'J1', 'J2', 'J4', 'J5', 'B0', 'BFULL']) A[n] = swarm(arm(n));
A.r7 = swarm({ name: 'r7', files: { commit: 'rounds/r7/out/femtos/commit.fmt', scaffold: 'rounds/r7/out/femtos/scaffold.fmt' }, taus: 'rounds/r7/out/taus.json' });

// the unshrunk GPU teachers answering directly (ungated), per lane, on the same sheet — the commit teacher reads the same record the cube reads
const T = Object.fromEntries(lanes.map((l) => [l, J(`out/teacher/teacher-${l}.json`)]));
const pick = (lane, id) => LANE_LABELS[lane][T[lane].test_logits[Number(id.slice(1))].reduce((b, v, i, a) => (v > a[b] ? i : b), 0)];
const tper = { commit: 0, scaffold: 0, config: 0 };
for (const b of sheet) {
  b.truth.types.forEach((t, k) => { if (pick('commit', b.ids.commit[k]) === t) tper.commit++; });
  if (pick('scaffold', b.ids.scaffold) === b.truth.scaffold) tper.scaffold++;
  if (pick('config', b.ids.config) === b.truth.defect) tper.config++;
}
const teachers = { correct: tper.commit + tper.scaffold + tper.config, perLane: tper };
const best = A.S0.correct >= A.S1.correct ? A.S0 : A.S1; // the best single femto: the more demanding of the two, picked on the test itself (conservative: it can only make the bar harder)
const pub = (x) => { const { hits, models, ...r } = x; return r; };
const verdicts = evaluateCube({ full: pub(full), single: pub(best), vote: pub(A.A2), rotavg: pub(A.A3), teachers });

// paired comparisons on the raw lane answers: right where X is right and Y wrong, and the reverse; exact two-sided sign test (post-hoc, descriptive)
function signP(a, b) { const n = a + b, k = Math.min(a, b); if (n === 0) return 1; let c = 1, lo = 0; for (let i = 0; i <= k; i++) { lo += c; c = (c * (n - i)) / (i + 1); } return Math.min(1, (2 * lo) / 2 ** n); }
const pair = (x, y) => Object.fromEntries(['commit', 'scaffold'].map((l) => { let a = 0, b = 0; A[x].hits[l].forEach((h, i) => { if (h && !A[y].hits[l][i]) a++; if (!h && A[y].hits[l][i]) b++; }); return [l, { xOnly: a, yOnly: b, p: +signP(a, b).toFixed(4) }]; }));
const pairs = Object.fromEntries([['FULL', 'A2'], ['FULL', 'A3'], ['FULL', 'S1'], ['FULL', 'S0'], ['FULL', 'J2'], ['FULL', 'J0'], ['J2', 'J0'], ['J1', 'J0'], ['J2', 'J1'], ['FULL', 'J4'], ['FULL', 'J5'], ['J5', 'J0'], ['FULL', 'BFULL'], ['J0', 'B0'], ['J0', 'A2'], ['FULL', 'r7'], ['A3', 'A2']].map(([x, y]) => [x + ' vs ' + y, pair(x, y)]));

// how independent are the views? on the fresh commit test texts (no labels): the share of the nodes' latent energy that is NOT common after the best orthogonal maps (0 = the nodes say the same thing, 1 = unrelated),
// and the mean absolute correlation between the carried latents of nodes that share a cube edge
function independence(model, texts) {
  const M = model.nodes.length, H = model.H, L = latentsOf(model, texts), Rs = alignRotations(L, M, H, 30);
  const car = L.map((ls) => ls.map((a, j) => applyR(Rs[j], a)));
  const corr = (m, n) => { const xs = [], ys = []; car.forEach((c) => { for (let k = 0; k < H; k++) { xs.push(c[m][k]); ys.push(c[n][k]); } }); const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length; let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < xs.length; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; } return sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0; };
  const edges = []; for (let v = 0; v < 8; v++) for (const b of [1, 2, 4]) if (v < (v ^ b)) edges.push([v, v ^ b]);
  return { unsharedAfterRotation: +unshared(L, Rs, M, H).toFixed(4), unsharedUnrotated: +unshared(L, Rs.map(() => ident(H)), M, H).toFixed(4), meanAbsEdgeCorrelation: +(edges.reduce((a, [m, n]) => a + Math.abs(corr(m, n)), 0) / edges.length).toFixed(4) };
}
const texts = tests.commit.map((x) => x.text);
const indep = {
  'good views, trained jointly (FULL)': independence(A.FULL.models.commit, texts),
  'good views, trained separately (A2 nodes)': independence({ H: A.A2.models.commit.H, nodes: A.A2.models.commit.nodes }, texts),
  'same-string views, trained jointly (BFULL)': independence(A.BFULL.models.commit, texts),
};
const out = { at: new Date().toISOString(), seal: J('SEAL.json').at, arms: Object.fromEntries(Object.entries(A).map(([k, v]) => [k, pub(v)])), bestSingle: best.name, teachers, verdicts, pairs, independence: indep, fit: J('out/cube-report.json'), frontier: res.metrics.frontier };
fs.writeFileSync(R('out/CUBE.json'), JSON.stringify(out, null, 1));
for (const v of verdicts) console.log(v.pass ? 'PASS' : 'FAIL', v.id, v.value, 'bar', v.bar, '-', v.claim);
console.log(JSON.stringify(Object.fromEntries(Object.entries(A).map(([k, v]) => [k, [v.correct, v.perLane, v.raw, v.bytes]])), null, 0));
console.log(JSON.stringify({ teachers, frontier: res.metrics.frontier, indep }, null, 1));
