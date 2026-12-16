// fit-fold.mjs — ROUND 5. Trains, on the laptop CPU, per lane: (a) the round-4 style MONOLITH femtos, (b) FOLDED femtos (small specialists composed by
// product through the FMT3 kernel: scaffold = stack x shape, commit = group -> type), and (c) a VOTE baseline (three seeds of one monolith, averaged,
// at about the same bytes as the shipped lane). Choice of what ships is made on VAL ONLY, among candidates of at most 16,000 bytes (so three lanes stay
// under the 48,000-byte bar). Test accuracy of every candidate is recorded and never used to choose.
// Output: out/femtos/<lane>.fmt (shipped), out/vote/<lane>.fmt (baseline, not shipped), out/fit-report.json, out/taus.json, out/vote-taus.json.
import fs from 'node:fs';
import { quantizeHidden, pack, unpack, predict } from '../src/femto.mjs';
import { LANE_LABELS } from '../src/gate.mjs';
import { feat, J, softmax, fitHidden, T_SOFT, ALPHA } from './fit-lib.mjs';

const CAP = 16000, NOTEST = !!process.env.FC_NOTEST;
const GROUPS = [['feat', 'fix', 'perf', 'refactor'], ['docs', 'test', 'chore', 'ci-build']];
const stackOf = (l) => (l.startsWith('python') ? 0 : l.startsWith('node') ? 1 : l === 'react-spa' ? 2 : 3);
const shapeOf = (l) => (l.endsWith('cli') ? 0 : l.endsWith('lib') ? 1 : l.endsWith('api') ? 2 : -1);
const groupOf = (l) => (GROUPS[0].includes(l) ? 0 : 1);

// a fold structure: members = [{ K, target(t8, labels) -> a K-vector or null (row skipped) }], terms(labels) = per label the factors [member, class]
const FOLDS = {
  scaffold: {
    name: 'stack x shape',
    members: [
      { K: 4, target: (t8, L) => { const t = [0, 0, 0, 0]; t8.forEach((v, k) => (t[stackOf(L[k])] += v)); return t; } },
      { K: 3, target: (t8, L) => { const t = [0, 0, 0]; let m = 0; t8.forEach((v, k) => { const s = shapeOf(L[k]); if (s >= 0) { t[s] += v; m += v; } }); return m > 0.5 ? t.map((v) => v / m) : null; } },
    ],
    terms: (L) => L.map((l) => (shapeOf(l) >= 0 ? [[0, stackOf(l)], [1, shapeOf(l)]] : [[0, stackOf(l)]])),
    grid: [[1024, 4], [1024, 6], [2048, 3]],
  },
  commit: {
    name: 'group -> type',
    members: [
      { K: 2, target: (t8, L) => { const t = [0, 0]; t8.forEach((v, k) => (t[groupOf(L[k])] += v)); return t; } },
      ...[0, 1].map((g) => ({ K: 4, target: (t8, L) => { const t = GROUPS[g].map((l) => t8[L.indexOf(l)]); const m = t.reduce((a, b) => a + b, 0); return m > 0.5 ? t.map((v) => v / m) : null; } })),
    ],
    terms: (L) => L.map((l) => [[0, groupOf(l)], [1 + groupOf(l), GROUPS[groupOf(l)].indexOf(l)]]),
    grid: [[1024, 4], [1024, 5], [2048, 2]],
  },
};
const MONO_GRID = { commit: [[1024, 15], [2048, 7]], scaffold: [[1024, 15], [2048, 7]], config: [[512, 30], [1024, 15]] };

// the gate's confidence floor: round 2's rule (the largest tau whose rejected set on VAL is at most 10% right)
function calibrateTau(margins) {
  let best = 0;
  for (let t = 0.02; t <= 0.5001; t += 0.02) {
    const rej = margins.filter((m) => m.margin < t);
    if (rej.length >= 10 && rej.filter((m) => m.hit).length / rej.length <= 0.10) best = Math.round(t * 100) / 100;
  }
  return best;
}
function evalOn(model, lane, rows, labels) {
  let ok = 0; const margins = [];
  for (const r of rows) { const o = predict(model, feat(lane, r.text, model.D)); const hit = labels[o.top] === r.label; if (hit) ok++; margins.push({ margin: o.margin, hit }); }
  return { acc: ok / rows.length, margins };
}
const sizeOf = (m) => pack(m).length;

fs.mkdirSync('out/femtos', { recursive: true }); fs.mkdirSync('out/vote', { recursive: true });
const lanes = process.argv.slice(2).length ? process.argv.slice(2) : ['commit', 'scaffold', 'config'];
const report = {}, taus = {}, voteTaus = {};
for (const lane of lanes) {
  const labels = LANE_LABELS[lane], K = labels.length;
  const train = J(`data/${lane}-train.json`), val = J(`data/${lane}-val.json`), pool = J(`data/${lane}-pool.json`);
  const test = J(lane === 'scaffold' ? 'data/scaffold-test-flat.json' : `data/${lane}-test.json`);
  const T = J(`out/teacher/teacher-${lane}.json`);
  report[lane] = { candidates: [], teacher: { base: T.base, val_acc: T.val_acc, test_acc: T.test_acc, seconds: T.seconds } };
  // soft targets over the K labels, hard and distilled
  const texts = [...train.map((r) => r.text), ...pool.map((p) => (typeof p === 'string' ? p : p.text))];
  const t8 = { hard: [], distill: [] };
  train.forEach((r, i) => { const h = new Array(K).fill(0); h[labels.indexOf(r.label)] = 1; t8.hard.push(h); t8.distill.push(softmax(T.train_logits[i], T_SOFT).map((v, k) => ALPHA * v + (1 - ALPHA) * h[k])); });
  pool.forEach((p, i) => { const lg = p.allow ? T.pool_logits[i].map((v, k) => (p.allow.includes(labels[k]) ? v : -1e9)) : T.pool_logits[i]; t8.distill.push(softmax(lg, T_SOFT)); });
  const nTrain = train.length;
  const rowsOf = (D, mode) => { const out = []; texts.forEach((tx, i) => { if (mode === 'hard' && i >= nTrain) return; out.push({ idx: feat(lane, tx, D), t: t8[mode][i], i }); }); return out; };
  const cands = [];
  const add = (c) => { const v = evalOn(c.model, lane, val, labels), te = NOTEST ? { acc: NaN } : evalOn(c.model, lane, test, labels); const bytes = sizeOf(c.model);
    const rec = { structure: c.structure, mode: c.mode, D: c.D, H: c.H, bytes, val: +v.acc.toFixed(4), test: Number.isNaN(te.acc) ? null : +te.acc.toFixed(4) };
    report[lane].candidates.push(rec); console.log(lane, JSON.stringify(rec)); if (bytes <= CAP) cands.push({ ...c, bytes, v, rec }); };
  // (a) monoliths: one hidden-layer femto over all K labels (round 4's)
  for (const mode of ['hard', 'distill']) for (const [D, H] of MONO_GRID[lane]) {
    const rows = rowsOf(D, mode);
    add({ structure: 'monolith', mode, D, H, model: quantizeHidden(fitHidden(rows, K, D, H, 41), K, D, H) });
  }
  // (b) folds: small specialists composed by product (distilled targets)
  const F = FOLDS[lane];
  if (F) for (const [D, H] of F.grid) {
    const rows = rowsOf(D, 'distill');
    const members = F.members.map((m) => { const sub = []; for (const r of rows) { const t = m.target(r.t, labels); if (t) sub.push({ idx: r.idx, t }); } return quantizeHidden(fitHidden(sub, m.K, D, H, 41), m.K, D, H); });
    add({ structure: 'fold: ' + F.name, mode: 'distill', D, H, model: { K, D, mode: 0, members, terms: F.terms(labels) } });
  }
  // the pick: best VAL among everything that fits the cap
  const best = cands.reduce((a, c) => (!a || c.v.acc > a.v.acc ? c : a), null);
  const bestOf = (s, m) => report[lane].candidates.filter((c) => c.structure === s && c.mode === m).sort((a, b) => b.val - a.val)[0];
  report[lane].bestHard = bestOf('monolith', 'hard'); report[lane].bestDistill = bestOf('monolith', 'distill'); // the C6 ablation: the monolith recipes, as in rounds 1-4
  report[lane].shipped = { ...best.rec };
  fs.writeFileSync(`out/femtos/${lane}.fmt`, pack(best.model));
  taus[lane] = lane === 'config' ? 0 : calibrateTau(best.v.margins);
  console.log(lane, 'SHIPPED', JSON.stringify(report[lane].shipped), 'tau', taus[lane]);
  // (c) the vote baseline: three seeds of one hidden-layer monolith, probabilities averaged, at most ~10% more bytes than the shipped lane
  const mode = lane === 'config' ? 'hard' : 'distill', Dv = best.D === 2048 ? 1024 : best.D, rows = rowsOf(Dv, mode);
  const perMember = (b) => { let H = 2; while (3 * (17 + (H + 1) + Dv * (H + 1) + K + K * (H + 1)) <= 1.1 * b + 3 * 8) H++; return H; };
  const Hv = perMember(best.bytes);
  const members = [41, 42, 43].map((seed) => quantizeHidden(fitHidden(rows, K, Dv, Hv, seed), K, Dv, Hv));
  const vote = { K, D: Dv, mode: 1, members, terms: [] };
  const vv = evalOn(vote, lane, val, labels), vt = NOTEST ? { acc: NaN } : evalOn(vote, lane, test, labels);
  fs.writeFileSync(`out/vote/${lane}.fmt`, pack(vote));
  voteTaus[lane] = lane === 'config' ? 0 : calibrateTau(vv.margins);
  report[lane].vote = { D: Dv, H: Hv, members: 3, bytes: sizeOf(vote), val: +vv.acc.toFixed(4), test: Number.isNaN(vt.acc) ? null : +vt.acc.toFixed(4) };
  console.log(lane, 'VOTE', JSON.stringify(report[lane].vote), 'tau', voteTaus[lane]);
}
const prior = fs.existsSync('out/fit-report.json') ? J('out/fit-report.json') : {};
fs.writeFileSync('out/fit-report.json', JSON.stringify({ ...prior, ...report }, null, 1));
const priorT = fs.existsSync('out/taus.json') ? J('out/taus.json') : {};
fs.writeFileSync('out/taus.json', JSON.stringify({ ...priorT, ...taus }));
const priorV = fs.existsSync('out/vote-taus.json') ? J('out/vote-taus.json') : {};
fs.writeFileSync('out/vote-taus.json', JSON.stringify({ ...priorV, ...voteTaus }));
