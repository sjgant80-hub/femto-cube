// fit-all.mjs — trains the femtos ON THE LAPTOP CPU. Two recipes per lane, same everything else:
//   hard    : softmax regression on the hard labels of the training set
//   distill : the same, but the target is a mix of the hard label and the GPU teacher's soft answer, and the teacher also labels
//             an unlabeled POOL of extra texts (this is where the teacher's knowledge enters the kilobytes)
// Model choice (recipe, D) is made on VAL ONLY. Test accuracy of every candidate is recorded for the C6 ablation but never used to choose.
// Output: out/femtos/<lane>.fmt (the shipped femto), out/fit-report.json, out/taus.json (gate floors, calibrated on VAL).
import fs from 'node:fs';
import { textFeatures, configFeatures } from '../src/featurize.mjs';
import { quantize, pack, unpack, predict } from '../src/femto.mjs';
import { LANE_LABELS } from '../src/gate.mjs';

const T_SOFT = 2, ALPHA = 0.5, EPOCHS = 14, LR = 0.25, CLIP = 8, L2 = 2e-6;
const feat = (lane, text, D) => (lane === 'config' ? configFeatures(text, D) : textFeatures(text, D));
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }

function softmax(z, T = 1) { const m = Math.max(...z); const e = z.map((v) => Math.exp((v - m) / T)); const s = e.reduce((a, b) => a + b, 0); return e.map((v) => v / s); }

function fit(rows, K, D, seed) {
  const W = new Float64Array(K * D), G = new Float64Array(K * D).fill(1e-8), b = new Float64Array(K), Gb = new Float64Array(K).fill(1e-8);
  const r = rng(seed), order = Array.from({ length: rows.length }, (_, i) => i);
  const z = new Float64Array(K), p = new Float64Array(K);
  for (let ep = 0; ep < EPOCHS; ep++) {
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    for (const oi of order) {
      const { idx, t } = rows[oi];
      let mx = -Infinity;
      for (let k = 0; k < K; k++) { let s = b[k]; for (const i of idx) s += W[k * D + i]; z[k] = s; if (s > mx) mx = s; }
      let tot = 0; for (let k = 0; k < K; k++) { p[k] = Math.exp(z[k] - mx); tot += p[k]; }
      for (let k = 0; k < K; k++) {
        const g = p[k] / tot - t[k];
        if (g === 0) continue;
        for (const i of idx) { const q = k * D + i, gg = g + L2 * W[q]; G[q] += gg * gg; W[q] -= (LR * gg) / Math.sqrt(G[q]); if (W[q] > CLIP) W[q] = CLIP; else if (W[q] < -CLIP) W[q] = -CLIP; }
        Gb[k] += g * g; b[k] -= (LR * g) / Math.sqrt(Gb[k]);
      }
    }
  }
  return { W, b };
}

function evalModel(model, lane, rows, labels) {
  let ok = 0; const margins = [];
  for (const r of rows) {
    const o = predict(model, feat(lane, r.text, model.D));
    const hit = labels[o.top] === r.label; if (hit) ok++;
    margins.push({ margin: o.margin, hit });
  }
  return { acc: ok / rows.length, margins };
}

// the gate's confidence floor (ROUND 2 rule): a deferral scores zero in v0 (vertex 7 is not loaded), so refusing a guess can only ever lower the
// number of right decisions. A floor is therefore set only where the guess is almost surely wrong: the largest tau (0..0.5, step 0.02) whose
// REJECTED set on VAL is at most 10% right. Round 1 used 35% and measurably threw away right answers on the commit lane.
function calibrateTau(margins) {
  let best = 0;
  for (let t = 0.02; t <= 0.5001; t += 0.02) {
    const rej = margins.filter((m) => m.margin < t);
    if (rej.length >= 10 && rej.filter((m) => m.hit).length / rej.length <= 0.10) best = Math.round(t * 100) / 100;
  }
  return best;
}

const lanes = process.argv.slice(2).length ? process.argv.slice(2) : ['commit', 'scaffold', 'config'];
fs.mkdirSync('out/femtos', { recursive: true });
const report = {}, taus = {};
for (const lane of lanes) {
  const labels = LANE_LABELS[lane];
  const K = labels.length;
  const train = J(`data/${lane}-train.json`), val = J(`data/${lane}-val.json`);
  const test = J(lane === 'scaffold' ? 'data/scaffold-test-flat.json' : `data/${lane}-test.json`);
  const pool = J(`data/${lane}-pool.json`);
  const T = fs.existsSync(`out/teacher/teacher-${lane}.json`) ? J(`out/teacher/teacher-${lane}.json`) : null;
  report[lane] = { candidates: [], teacher: T ? { base: T.base, val_acc: T.val_acc, test_acc: T.test_acc, seconds: T.seconds } : null };
  const Ds = lane === 'config' ? [256, 512, 1024] : [512, 1024, 2048];
  let best = null;
  for (const mode of T ? ['hard', 'distill'] : ['hard']) {
    for (const D of Ds) {
      const rows = train.map((r, i) => {
        const hard = new Array(K).fill(0); hard[labels.indexOf(r.label)] = 1;
        const t = mode === 'hard' ? hard : softmax(T.train_logits[i], T_SOFT).map((v, k) => ALPHA * v + (1 - ALPHA) * hard[k]);
        return { idx: feat(lane, r.text, D), t };
      });
      // ROUND 3: a pool item may carry the ecosystem it came from (`allow`): the teacher's logits are restricted to the classes that ecosystem can have
      if (mode === 'distill') pool.forEach((p, i) => { const text = typeof p === 'string' ? p : p.text; const lg = p.allow ? T.pool_logits[i].map((v, k) => (p.allow.includes(labels[k]) ? v : -1e9)) : T.pool_logits[i]; rows.push({ idx: feat(lane, text, D), t: softmax(lg, T_SOFT) }); });
      const { W, b } = fit(rows, K, D, 41);
      const q = quantize(W, b, K, D);
      const bytes = pack(q), model = unpack(bytes);
      const v = evalModel(model, lane, val, labels), te = process.env.FC_NOTEST ? { acc: NaN } : evalModel(model, lane, test, labels); // FC_NOTEST=1: dry runs before the seal never read the test sets
      const cand = { mode, D, bytes: bytes.length, val: +v.acc.toFixed(4), test: Number.isNaN(te.acc) ? null : +te.acc.toFixed(4) };
      report[lane].candidates.push(cand);
      console.log(lane, JSON.stringify(cand));
      if (!best || v.acc > best.val) best = { ...cand, valAcc: v.acc, margins: v.margins, bytes_: bytes };
    }
  }
  // C6 ablation uses the best candidate per recipe, each chosen by VAL
  const bestOf = (m) => report[lane].candidates.filter((c) => c.mode === m).sort((a, b) => b.val - a.val)[0];
  report[lane].bestHard = bestOf('hard'); report[lane].bestDistill = T ? bestOf('distill') : null;
  report[lane].shipped = { mode: best.mode, D: best.D, bytes: best.bytes, val: best.val, test: best.test };
  fs.writeFileSync(`out/femtos/${lane}.fmt`, best.bytes_);
  taus[lane] = lane === 'config' ? 0 : calibrateTau(best.margins);
  console.log(lane, 'SHIPPED', JSON.stringify(report[lane].shipped), 'tau', taus[lane]);
}
const prior = fs.existsSync('out/fit-report.json') ? J('out/fit-report.json') : {};
fs.writeFileSync('out/fit-report.json', JSON.stringify({ ...prior, ...report }, null, 1));
const priorT = fs.existsSync('out/taus.json') ? J('out/taus.json') : {};
fs.writeFileSync('out/taus.json', JSON.stringify({ ...priorT, ...taus }));
