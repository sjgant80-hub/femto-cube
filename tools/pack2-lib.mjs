// pack2-lib.mjs — ROUND 13. THE DENSE PACK: how a trained femto's leaf weights are put on a grid so that the same bytes hold the same model with less distortion. Round 12's grid (tools/pack-lib.mjs) is ONE global step for every leaf,
// rounding to the nearest level, the same distortion weight on every weight. The dense pack is fitted by rate and distortion:
//   a step for every leaf          the leaf's own spread times a global factor rho (the leaf's weights decide how fine its grid is; the bytes decide rho)
//   a dead zone for every weight   rate-distortion optimised quantisation: each weight takes the level (zero included) that minimises F * (w - level)^2 + lambda * bits(level), where F is the weight's own importance, the Adagrad sum of
//                                  squared gradients it received in training (a diagonal Fisher estimate: the weights the training leaned on most keep their precision, the ones it barely touched go to zero), and bits(level) is
//                                  the code length of that level in the leaf's own histogram (iterated); lambda is kappa times the leaf's mean importance times its step squared
//   centroid levels                every level is written at the (importance-weighted) mean of the weights that took it, not at the grid point: the int8 values are arbitrary integers, the file format is round 12's (one LIGHT stream,
//                                  per-leaf scale, int8 levels)
//   the bias                       each leaf's bias absorbs the mean shift the quantisation caused over a sample of TRAINING records (round 12's correction, taken against the float weights)
// Nothing here reads a validation or a test item. The factor rho is found by bisection so that the LIGHT-coded file is as close to the byte target as the 95 to 105 % of equal bytes allows (accuracy-blind, as round 12's rule was); kappa is chosen by
// the mean KL divergence of the packed model's probabilities from the unpacked model's on the training sample (the same sample as the bias correction): fidelity, not accuracy, and no label.
import { viewFeatures } from '../src/featurize.mjs';
export const clamp127 = (v) => (v > 127 ? 127 : v < -127 ? -127 : v);
export const leavesOf = (m) => m.nodes.flatMap((v) => (v.nodes === undefined ? [v] : v.nodes));
const mean = (a) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return a.length ? s / a.length : 0; };

/** rdoqLeaf(W, F, s1, snap, kappa, passes) → { level: Int16Array (signed level index of every weight), recon: Float64Array (the int8 value of level k at index k), bits } for one leaf. W is float, s1 is the leaf's int8 scale, snap an integer number of int8 units. */
export function rdoqLeaf(W, F, s1, snap, kappa, passes = 3) {
  const n = W.length, kmax = Math.max(1, Math.floor(127 / snap)), lvl = new Int16Array(n), sgn = new Int8Array(n), mag = new Float64Array(n); // mag: |w| in int8 units
  for (let i = 0; i < n; i++) { const a = W[i] / s1; sgn[i] = a < 0 ? -1 : 1; mag[i] = Math.abs(a); }
  let Fbar = 0; for (let i = 0; i < n; i++) Fbar += F ? F[i] : 1; Fbar = Fbar / n || 1;
  const lam = kappa * Fbar * snap * snap; // in (int8 units)^2 times importance, per bit
  let hist = new Float64Array(kmax + 1).fill(0.5); for (let i = 0; i < n; i++) hist[Math.min(kmax, Math.round(mag[i] / snap))]++; // start from plain rounding
  for (let p = 0; p < passes; p++) {
    const tot = hist.reduce((s, v) => s + v, 0), bits = Float64Array.from(hist, (v, k) => -Math.log2(v / tot) + (k > 0 ? 1 : 0));
    const next = new Float64Array(kmax + 1).fill(0.5);
    for (let i = 0; i < n; i++) {
      const a = mag[i], k0 = Math.min(kmax, Math.floor(a / snap)), fi = F ? F[i] : 1;
      let bk = 0, bc = fi * a * a + lam * bits[0];
      for (const k of (k0 === 0 ? [1] : [k0, Math.min(kmax, k0 + 1)])) { const d = a - k * snap, c = fi * d * d + lam * bits[k]; if (c < bc) { bc = c; bk = k; } }
      lvl[i] = bk; next[bk]++;
    }
    hist = next;
  }
  // centroid reconstruction: the importance-weighted mean magnitude of the weights that took each level
  const num = new Float64Array(kmax + 1), den = new Float64Array(kmax + 1);
  for (let i = 0; i < n; i++) { const k = lvl[i]; if (k > 0) { const f = F ? F[i] : 1; num[k] += f * mag[i]; den[k] += f; } }
  const recon = new Float64Array(kmax + 1); for (let k = 1; k <= kmax; k++) recon[k] = den[k] > 0 ? Math.max(1, Math.min(127, Math.round(num[k] / den[k]))) : Math.min(127, k * snap);
  const tot = hist.reduce((s, v) => s + v, 0), bits = hist.reduce((s, v, k) => s - (v - 0.5) * Math.log2(v / tot), 0);
  return { level: lvl, sign: sgn, recon, bits };
}

/** densePack(model0, params, spec leaf order, { rho, kappa, texts, sampleLimit }) → a copy of model0 (an FMT7 or FMT8 model whose leaves hold int8 w1 / b1 and a scale s1) with every leaf's weights replaced by the dense pack's.
 *  model0's leaves come from the float params at snap 1 (tools/open-lib.mjs openModel / tools/sed2-lib.mjs sedModel2), so s1 is the leaf's int8 scale and the float weights are params.W1[l] / s1 in int8 units. */
export function densePack(model0, params, { rho, kappa, texts, gamma = null }) {
  const h = params.h, leaves0 = leavesOf(model0), out = { ...model0, nodes: model0.nodes.map((v) => (v.nodes === undefined ? { ...v } : { nodes: v.nodes.map((n) => ({ ...n })) })) }, leaves = leavesOf(out);
  const bias = []; let totalBits = 0;
  // gamma null: the step of a leaf is rho times the leaf's own rms (round 13's first form). gamma a number: the step is rho times the median rms, times (leaf importance / median importance) to the power -gamma:
  // gamma 0 is one absolute step for every leaf (reverse water-filling), 0.5 equalises the importance-weighted noise
  const rmsOf = params.W1.map((W) => Math.sqrt(mean(Float64Array.from(W, (v) => v * v))) || 1e-6), fbar = params.W1.map((W, q) => (params.G1 ? mean(params.G1[q]) : 1) || 1);
  const med = (a) => { const b = [...a].sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; }, rms0 = med(rmsOf), f0 = med(fbar);
  leaves.forEach((l, q) => {
    const W = params.W1[q], F = params.G1 ? params.G1[q] : null, s1 = leaves0[q].s1, rms = rmsOf[q];
    const stepF = gamma === null ? rho * rms : rho * rms0 * Math.pow(fbar[q] / f0, -gamma);
    const snap = Math.max(1, Math.round(stepF / s1)), r = rdoqLeaf(W, F, s1, snap, kappa);
    totalBits += r.bits; l.w1 = new Int8Array(W.length); for (let i = 0; i < W.length; i++) { const k = r.level[i]; l.w1[i] = k === 0 ? 0 : r.sign[i] * r.recon[k]; }
    l.b1 = Int8Array.from(leaves0[q].b1); l.snap = snap; bias.push({ W, s1, l });
  });
  if (texts) for (const { W, s1, l } of bias) { // the bias takes the mean shift of the quantisation over the sample
    const delta = new Float64Array(h);
    for (const t of texts) { const idx = viewFeatures(l.view, t, l.D); for (const f of idx) for (let j = 0; j < h; j++) delta[j] += W[f * h + j] / s1 - l.w1[f * h + j]; }
    for (let j = 0; j < h; j++) l.b1[j] = clamp127(Math.round(l.b1[j] + delta[j] / texts.length));
  }
  out.bits = totalBits; return out;
}

/** chooseDense(model0, params, bytesOf, texts, target, kappa) → { rho, model, bytes } with the LIGHT-coded file closest to target among those in 95 to 105 %, by bisection on rho (the bytes fall as rho grows). */
export function chooseDense(model0, params, bytesOf, texts, target, kappa, gamma = null) {
  let lo = 0.05, hi = 6, best = null;
  for (let it = 0; it < 18; it++) {
    const rho = Math.sqrt(lo * hi), m = densePack(model0, params, { rho, kappa, texts: null, gamma }), b = bytesOf(m);
    if (best === null || Math.abs(b - target) < Math.abs(best.bytes - target)) best = { rho, model: m, bytes: b };
    if (b > target) lo = rho; else hi = rho;
    if (Math.abs(b - target) < 25) break;
  }
  const model = densePack(model0, params, { rho: best.rho, kappa, texts, gamma });
  return { rho: best.rho, model, bytes: bytesOf(model) };
}
