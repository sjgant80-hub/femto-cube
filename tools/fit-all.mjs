// fit-all.mjs — trains the femtos ON THE LAPTOP CPU. Two recipes per lane, same everything else:
//   hard    : softmax regression on the hard labels of the training set
//   distill : the same, but the target is a mix of the hard label and the GPU teacher's soft answer, and the teacher also labels
//             an unlabeled POOL of extra texts (this is where the teacher's knowledge enters the kilobytes)
// ROUND 4: the shipped femto is a HIDDEN-LAYER femto (FMT2: D hashed buckets -> H ReLU units -> K labels, int8). The flat round-1..3 femto (FMT1) is still
// fitted, with the same recipes, ONLY so the report carries the like-for-like comparison; it is never shipped.
// Model choice (recipe, D, H) is made on VAL ONLY. Test accuracy of every candidate is recorded for the C6 ablation but never used to choose.
// Output: out/femtos/<lane>.fmt (the shipped femto), out/fit-report.json, out/taus.json (gate floors, calibrated on VAL).
import fs from 'node:fs';
import { textFeatures, configFeatures } from '../src/featurize.mjs';
import { quantize, quantizeHidden, pack, unpack, predict } from '../src/femto.mjs';
import { LANE_LABELS } from '../src/gate.mjs';

const T_SOFT = 2, ALPHA = 0.5, EPOCHS = 14, LR = 0.25, CLIP = 8, L2 = 2e-6;
const H_EPOCHS = +(process.env.FC_HEP || 14), H_LR = +(process.env.FC_HLR || 0.04), H_CLIP1 = +(process.env.FC_C1 || 3), H_CLIP2 = +(process.env.FC_C2 || 4), H_L2 = 2e-6, H_INIT = 0.05;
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

// the hidden-layer fit: D buckets -> H ReLU units -> K labels, per-example Adagrad. w1 is feature-major (bucket i, unit j at i*H+j) to match the packed format.
function fitHidden(rows, K, D, H, seed) {
  const r = rng(seed), u = () => (r() * 2 - 1);
  const W1 = Float64Array.from({ length: D * H }, () => u() * H_INIT), b1 = new Float64Array(H);
  const W2 = Float64Array.from({ length: K * H }, () => u() / Math.sqrt(H)), b2 = new Float64Array(K);
  const G1 = new Float64Array(D * H).fill(1e-8), Gb1 = new Float64Array(H).fill(1e-8), G2 = new Float64Array(K * H).fill(1e-8), Gb2 = new Float64Array(K).fill(1e-8);
  const order = Array.from({ length: rows.length }, (_, i) => i);
  const a = new Float64Array(H), h = new Float64Array(H), z = new Float64Array(K), p = new Float64Array(K), dh = new Float64Array(H);
  const clip = (v, c) => (v > c ? c : v < -c ? -c : v);
  for (let ep = 0; ep < H_EPOCHS; ep++) {
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    for (const oi of order) {
      const { idx, t } = rows[oi];
      for (let j = 0; j < H; j++) a[j] = b1[j];
      for (const i of idx) { const o = i * H; for (let j = 0; j < H; j++) a[j] += W1[o + j]; }
      for (let j = 0; j < H; j++) h[j] = a[j] > 0 ? a[j] : 0;
      let mx = -Infinity;
      for (let k = 0; k < K; k++) { let s = b2[k]; const o = k * H; for (let j = 0; j < H; j++) s += W2[o + j] * h[j]; z[k] = s; if (s > mx) mx = s; }
      let tot = 0; for (let k = 0; k < K; k++) { p[k] = Math.exp(z[k] - mx); tot += p[k]; }
      dh.fill(0);
      for (let k = 0; k < K; k++) {
        const g = p[k] / tot - t[k];
        if (g === 0) continue;
        const o = k * H;
        for (let j = 0; j < H; j++) {
          dh[j] += g * W2[o + j];
          const gg = g * h[j] + H_L2 * W2[o + j], q = o + j; G2[q] += gg * gg; W2[q] = clip(W2[q] - (H_LR * gg) / Math.sqrt(G2[q]), H_CLIP2);
        }
        Gb2[k] += g * g; b2[k] = clip(b2[k] - (H_LR * g) / Math.sqrt(Gb2[k]), H_CLIP2);
      }
      for (let j = 0; j < H; j++) {
        if (!(a[j] > 0)) continue;
        const g = dh[j];
        for (const i of idx) { const q = i * H + j, gg = g + H_L2 * W1[q]; G1[q] += gg * gg; W1[q] = clip(W1[q] - (H_LR * gg) / Math.sqrt(G1[q]), H_CLIP1); }
        Gb1[j] += g * g; b1[j] = clip(b1[j] - (H_LR * g) / Math.sqrt(Gb1[j]), H_CLIP1);
      }
    }
  }
  return { w1: W1, b1, w2: W2, b2 };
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
  // ROUND 4 grid: every hidden candidate holds D*H <= 15360 weights, so the three shipped femtos stay under the 48 KB total (each is ~15.5 KB at most)
  const Ds = lane === 'config' ? [256, 512, 1024] : [512, 1024, 2048];
  const DH = (lane === 'config' ? [[256, 60], [512, 30], [1024, 15]] : [[256, 60], [512, 30], [1024, 15], [2048, 7]]);
  const cands = [];
  for (const arch of process.env.FC_NOFLAT ? ['hidden'] : ['hidden', 'flat']) for (const mode of T ? ['hard', 'distill'] : ['hard']) for (const [D, H] of arch === 'hidden' ? DH : Ds.map((d) => [d, 0])) cands.push({ arch, mode, D, H });
  let best = null;
  for (const c of cands) {
    const { arch, mode, D, H } = c;
    const rows = train.map((r, i) => {
      const hard = new Array(K).fill(0); hard[labels.indexOf(r.label)] = 1;
      const t = mode === 'hard' ? hard : softmax(T.train_logits[i], T_SOFT).map((v, k) => ALPHA * v + (1 - ALPHA) * hard[k]);
      return { idx: feat(lane, r.text, D), t };
    });
    // ROUND 3: a pool item may carry the ecosystem it came from (`allow`): the teacher's logits are restricted to the classes that ecosystem can have
    if (mode === 'distill') pool.forEach((p, i) => { const text = typeof p === 'string' ? p : p.text; const lg = p.allow ? T.pool_logits[i].map((v, k) => (p.allow.includes(labels[k]) ? v : -1e9)) : T.pool_logits[i]; rows.push({ idx: feat(lane, text, D), t: softmax(lg, T_SOFT) }); });
    let q;
    if (arch === 'hidden') q = quantizeHidden(fitHidden(rows, K, D, H, 41), K, D, H);
    else { const { W, b } = fit(rows, K, D, 41); q = quantize(W, b, K, D); }
    const bytes = pack(q), model = unpack(bytes);
    const v = evalModel(model, lane, val, labels), te = process.env.FC_NOTEST ? { acc: NaN } : evalModel(model, lane, test, labels); // FC_NOTEST=1: dry runs before the seal never read the test sets
    const cand = { arch, mode, D, ...(arch === 'hidden' ? { H } : {}), bytes: bytes.length, val: +v.acc.toFixed(4), test: Number.isNaN(te.acc) ? null : +te.acc.toFixed(4) };
    report[lane].candidates.push(cand);
    console.log(lane, JSON.stringify(cand));
    if (arch === 'hidden' && (!best || v.acc > best.val)) best = { ...cand, valAcc: v.acc, margins: v.margins, bytes_: bytes }; // only a hidden-layer femto is ever shipped
  }
  // C6 ablation uses the best candidate per recipe, each chosen by VAL
  const bestOf = (a, m) => report[lane].candidates.filter((c) => c.arch === a && c.mode === m).sort((x, y) => y.val - x.val)[0];
  report[lane].bestHard = bestOf('hidden', 'hard'); report[lane].bestDistill = T ? bestOf('hidden', 'distill') : null;
  // the like-for-like comparison: the flat femto of rounds 1-3, same data, same recipes, chosen the same way (on val); never shipped
  report[lane].flat = process.env.FC_NOFLAT ? null : { bestHard: bestOf('flat', 'hard'), bestDistill: T ? bestOf('flat', 'distill') : null };
  report[lane].shipped = { arch: 'hidden', mode: best.mode, D: best.D, H: best.H, bytes: best.bytes, val: best.val, test: best.test };
  fs.writeFileSync(`out/femtos/${lane}.fmt`, best.bytes_);
  taus[lane] = lane === 'config' ? 0 : calibrateTau(best.margins);
  console.log(lane, 'SHIPPED', JSON.stringify(report[lane].shipped), 'tau', taus[lane]);
}
const prior = fs.existsSync('out/fit-report.json') ? J('out/fit-report.json') : {};
fs.writeFileSync('out/fit-report.json', JSON.stringify({ ...prior, ...report }, null, 1));
const priorT = fs.existsSync('out/taus.json') ? J('out/taus.json') : {};
fs.writeFileSync('out/taus.json', JSON.stringify({ ...priorT, ...taus }));
