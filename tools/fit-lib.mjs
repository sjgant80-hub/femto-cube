// fit-lib.mjs — the fitting functions of tools/fit-all.mjs, verbatim, exported so the round-5 fold fit (tools/fit-fold.mjs) trains its members the same way.
import fs from 'node:fs';
import { textFeatures, configFeatures } from '../src/featurize.mjs';
import { quantize, quantizeHidden, pack, unpack, predict } from '../src/femto.mjs';
import { LANE_LABELS } from '../src/gate.mjs';

export const T_SOFT = 2, ALPHA = 0.5, EPOCHS = 14, LR = 0.25, CLIP = 8, L2 = 2e-6;
const H_EPOCHS = +(process.env.FC_HEP || 14), H_LR = +(process.env.FC_HLR || 0.04), H_CLIP1 = +(process.env.FC_C1 || 3), H_CLIP2 = +(process.env.FC_C2 || 4), H_L2 = 2e-6, H_INIT = 0.05;
export const feat = (lane, text, D) => (lane === 'config' ? configFeatures(text, D) : textFeatures(text, D));
export const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
export function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }

export function softmax(z, T = 1) { const m = Math.max(...z); const e = z.map((v) => Math.exp((v - m) / T)); const s = e.reduce((a, b) => a + b, 0); return e.map((v) => v / s); }

export function fit(rows, K, D, seed) {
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
export function fitHidden(rows, K, D, H, seed) {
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

export function evalModel(model, lane, rows, labels) {
  let ok = 0; const margins = [];
  for (const r of rows) {
    const o = predict(model, feat(lane, r.text, model.D));
    const hit = labels[o.top] === r.label; if (hit) ok++;
    margins.push({ margin: o.margin, hit });
  }
  return { acc: ok / rows.length, margins };
}

