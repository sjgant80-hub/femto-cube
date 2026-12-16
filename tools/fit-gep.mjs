// fit-gep.mjs — ROUND 6. Trains, on the laptop CPU, per lane:
//   SHIPPED   commit + scaffold: an entropy-gated ROUTER (FMT4) over three members that read DIFFERENT views of the text
//             (commit: words / order / surface; scaffold: words / order / characters), each a hidden-layer femto of D=1024, H=4 distilled from the GPU teacher;
//             config: the same single femto as rounds 4 and 5 (hard labels, D=1024, H=15; its lane is decided by an exact validator).
//             Nothing about the shipped structure is chosen after seeing a result: it is the thing under test.
//   BASELINES (not shipped) a VOTE of three seeds of the plain words femto at the same size (FMT3 vote), written to out/vote/ ;
//             the monolith recipes (hard / distill, D=2048 H=7; config D=1024 H=15) only so the C6 distillation ablation has its two numbers.
// Test accuracy of everything is recorded and used for nothing. Output: out/femtos/<lane>.fmt, out/vote/<lane>.fmt, out/fit-report.json, out/taus.json, out/vote-taus.json.
import fs from 'node:fs';
import { quantizeHidden, pack, predict } from '../src/femto.mjs';
import { viewFeatures } from '../src/featurize.mjs';
import { LANE_LABELS } from '../src/gate.mjs';
import { feat, J, softmax, fitHidden, T_SOFT, ALPHA } from './fit-lib.mjs';

const D = 1024, H = 4, COAST = 0.15, NOTEST = !!process.env.FC_NOTEST;
const VIEWS = { commit: [0, 1, 3], scaffold: [0, 1, 2] };
function calibrateTau(margins) { // the gate's confidence floor, round 2's rule: the largest tau whose rejected set on VAL is at most 10% right
  let best = 0;
  for (let t = 0.02; t <= 0.5001; t += 0.02) {
    const rej = margins.filter((m) => m.margin < t);
    if (rej.length >= 10 && rej.filter((m) => m.hit).length / rej.length <= 0.10) best = Math.round(t * 100) / 100;
  }
  return best;
}
const idxsOf = (lane, model, text) => feat(lane, text, model.D); // the lane's own bucket list (a router ignores it and reads the text)
function evalOn(model, lane, rows, labels) {
  let ok = 0; const margins = [];
  for (const r of rows) { const o = predict(model, idxsOf(lane, model, r.text), r.text); const hit = labels[o.top] === r.label; if (hit) ok++; margins.push({ margin: o.margin, hit }); }
  return { acc: ok / rows.length, margins };
}
fs.mkdirSync('out/femtos', { recursive: true }); fs.mkdirSync('out/vote', { recursive: true });
const lanes = process.argv.slice(2).length ? process.argv.slice(2) : ['commit', 'scaffold', 'config'];
const report = {}, taus = {}, voteTaus = {};
for (const lane of lanes) {
  const labels = LANE_LABELS[lane], K = labels.length;
  const train = J(`data/${lane}-train.json`), val = J(`data/${lane}-val.json`), pool = J(`data/${lane}-pool.json`);
  const test = J(lane === 'scaffold' ? 'data/scaffold-test-flat.json' : `data/${lane}-test.json`);
  const T = J(`out/teacher/teacher-${lane}.json`);
  report[lane] = { candidates: [], teacher: { base: T.base, val_acc: T.val_acc, test_acc: T.test_acc, seconds: T.seconds } };
  const texts = [...train.map((r) => r.text), ...pool.map((p) => (typeof p === 'string' ? p : p.text))], nTrain = train.length;
  const t8 = { hard: [], distill: [] };
  train.forEach((r, i) => { const h = new Array(K).fill(0); h[labels.indexOf(r.label)] = 1; t8.hard.push(h); t8.distill.push(softmax(T.train_logits[i], T_SOFT).map((v, k) => ALPHA * v + (1 - ALPHA) * h[k])); });
  pool.forEach((p, i) => { const lg = p.allow ? T.pool_logits[i].map((v, k) => (p.allow.includes(labels[k]) ? v : -1e9)) : T.pool_logits[i]; t8.distill.push(softmax(lg, T_SOFT)); });
  const rowsOf = (view, Dv, mode) => { const out = []; texts.forEach((tx, i) => { if (mode === 'hard' && i >= nTrain) return; out.push({ idx: lane === 'config' ? feat(lane, tx, Dv) : viewFeatures(view, tx, Dv), t: t8[mode][i] }); }); return out; };
  const member = (view, Dv, Hv, mode, seed) => quantizeHidden(fitHidden(rowsOf(view, Dv, mode), K, Dv, Hv, seed), K, Dv, Hv);
  const record = (name, model, extra = {}) => { const v = evalOn(model, lane, val, labels), te = NOTEST ? { acc: NaN } : evalOn(model, lane, test, labels);
    const rec = { structure: name, bytes: pack(model).length, val: +v.acc.toFixed(4), test: Number.isNaN(te.acc) ? null : +te.acc.toFixed(4), ...extra }; report[lane].candidates.push(rec); console.log(lane, JSON.stringify(rec)); return { rec, v }; };
  // the monolith recipes, for the C6 ablation only
  const mono = lane === 'config' ? [1024, 15] : [2048, 7];
  for (const mode of ['hard', 'distill']) record('monolith', member(0, mono[0], mono[1], mode, 41), { mode, D: mono[0], H: mono[1] });
  const bestOf = (m) => report[lane].candidates.find((c) => c.structure === 'monolith' && c.mode === m);
  report[lane].bestHard = bestOf('hard'); report[lane].bestDistill = bestOf('distill');
  // what ships
  let shipped, shippedRec;
  if (lane === 'config') { shipped = member(0, 1024, 15, 'hard', 41); ({ rec: shippedRec } = record('single femto (as rounds 4-5)', shipped, { mode: 'hard', D: 1024, H: 15 })); }
  else { const views = VIEWS[lane]; shipped = { K, D, coast: COAST, views, members: views.map((v) => member(v, D, H, 'distill', 41)) }; ({ rec: shippedRec } = record('router: entropy-gated, views ' + views.join('/'), shipped, { mode: 'distill', D, H })); }
  const sv = evalOn(shipped, lane, val, labels);
  fs.writeFileSync(`out/femtos/${lane}.fmt`, pack(shipped));
  taus[lane] = lane === 'config' ? 0 : calibrateTau(sv.margins);
  report[lane].shipped = { ...shippedRec };
  // the vote baseline: three seeds of the plain words femto at about the shipped size
  const Dv = D, Hv = lane === 'config' ? 5 : H, mode = lane === 'config' ? 'hard' : 'distill';
  const vote = { K, D: Dv, mode: 1, members: [41, 42, 43].map((seed) => member(0, Dv, Hv, mode, seed)), terms: [] };
  const vr = record('vote: three seeds, plain words', vote, { mode, D: Dv, H: Hv }), vv = vr.v;
  fs.writeFileSync(`out/vote/${lane}.fmt`, pack(vote));
  voteTaus[lane] = lane === 'config' ? 0 : calibrateTau(vv.margins);
  report[lane].vote = { D: Dv, H: Hv, members: 3, bytes: pack(vote).length, val: vr.rec.val, test: vr.rec.test };
  console.log(lane, 'SHIPPED', JSON.stringify(report[lane].shipped), 'tau', taus[lane], '| VOTE', JSON.stringify(report[lane].vote), 'tau', voteTaus[lane]);
}
const prior = fs.existsSync('out/fit-report.json') ? J('out/fit-report.json') : {};
fs.writeFileSync('out/fit-report.json', JSON.stringify({ ...prior, ...report }, null, 1));
const priorT = fs.existsSync('out/taus.json') ? J('out/taus.json') : {};
fs.writeFileSync('out/taus.json', JSON.stringify({ ...priorT, ...taus }));
const priorV = fs.existsSync('out/vote-taus.json') ? J('out/vote-taus.json') : {};
fs.writeFileSync('out/vote-taus.json', JSON.stringify({ ...priorV, ...voteTaus }));
