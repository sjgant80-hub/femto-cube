// sed2-lib.mjs — ROUND 12. Training and packing of FMT8 sedenion femtos (src/sedenion.mjs) on the laptop CPU, plain JS, no library: tools/sed-lib.mjs (round 11, unchanged) generalised in three ways, each a piece of the byte-cheap leaf:
//   h       a leaf holds h <= 16 numbers a bucket (h = 8: an octonion, what a round-10 leaf holds). Its latent is the first h coordinates of the sixteen, the rest zero.
//   lift    every vertex of the top cube takes a golden ROLE (src/sedenion.mjs goldenSlots / roleMap), so eight vertices' h-dimensional latents land in different places of the sixteen and the reader a . X mixes them.
//   qat     weights are trained on a COARSE GRID: from epoch `from` the forward pass reads every leaf weight snapped to L levels a side (a per-leaf step, set once from the 99.5th percentile of the leaf's weights), the
//           gradient goes to the float weight (straight-through), and what is exported is exactly what the forward pass read. A grid of a few levels is what LIGHT (vendor/light) stores in a fraction of the bytes of an int8 array.
//   Hs = 8  the round-10 CONTROL: a plain 8-dimensional state (no reader, no roles, no seam), round 10's recipe (tools/open-lib.mjs) in this trainer, so that "round 10's leaf at the same packing and the same bytes" is fitted by the
//           same code as the sedenion arms and the comparison at equal bytes is one the trainer cannot tilt.
// The recipe is round 10's / round 11's: joint JEPA-style training of the leaves of a cube into one shared latent, every vertex decoding on its own, predictors on the 12 cube edges, per-example Adagrad, the seam's
// selective-classification loss (tools/sed-lib.mjs). With h = 16, Hs = 16, no lift, no qat it computes what sed-lib.mjs's trainSed computes, bit for bit (test/sed2.test.mjs). Nothing here is chosen on test items.
import { quantize, pack, unpack, predict } from '../src/femto.mjs';
import { viewFeatures } from '../src/featurize.mjs';
import { readerOf, goldenSlots, roleMap, inspect8, pack8, unpack8, DEFAULT_A, H8 } from '../src/sedenion.mjs';
import { rng, CUBE_EDGES } from './cube-lib.mjs';
export { auc, records, at, chooseTol, BUDGET, leavesOf, prepSed } from './sed-lib.mjs';
import { leavesOf } from './sed-lib.mjs';

const snapTo = (w, st, qL) => { const k = Math.round(w / st); return (k > qL ? qL : k < -qL ? -qL : k) * st; };
/** trainSed2({ spec, K, idx, targets, a, h, Hs, packed, lift, reader, sel, qat, lamV, lamA, epochs, lr, seed }) → { W1[], b1[], W2, b2, steps, stats } (float), leaves in leavesOf order. W1[l] is D x h, W2 is K x Hs */
export function trainSed2({ spec, K, idx, targets, a = DEFAULT_A, h = H8, Hs = H8, packed = false, lift = false, reader = true, sel = null, qat = null, lamV = 0.5, lamA = 0.03, epochs = 8, lr = 0.04, seed = 41, clip1 = 3, clip2 = 4, log = null }) {
  const H = Hs, L = leavesOf(spec), NL = L.length, V = spec.length, N = targets.length, r = rng(seed), u = () => r() * 2 - 1;
  if (H !== H8 && (reader || lift || packed || sel)) throw new Error('a state of ' + H + ' dimensions has no reader, roles or seam');
  if (h > H) throw new Error('a leaf cannot hold more numbers than the state');
  const R = H === H8 ? readerOf(a) : null, Pf = R ? R.P.num.map((row) => Float64Array.from(row, (v) => v / R.P.den)) : null;
  const rows = R ? R.M.map((row) => { const js = [], cs = []; row.forEach((c, j) => { if (c !== 0) { js.push(j); cs.push(c); } }); return { js, cs }; }) : null;
  const W1 = L.map((l) => Float64Array.from({ length: l.D * h }, () => u() * 0.05)), b1 = L.map(() => new Float64Array(h));
  const G1 = L.map((l) => new Float64Array(l.D * h).fill(1e-8)), Gb1 = L.map(() => new Float64Array(h).fill(1e-8));
  const W2 = Float64Array.from({ length: K * H }, () => u() / Math.sqrt(H)), b2 = new Float64Array(K), G2 = new Float64Array(K * H).fill(1e-8), Gb2 = new Float64Array(K).fill(1e-8);
  const al = L.map(() => new Float64Array(h)), dal = L.map(() => new Float64Array(h)), vp = Array.from({ length: V }, () => new Float64Array(H)), dvp = Array.from({ length: V }, () => new Float64Array(H)), va = Array.from({ length: V }, () => new Float64Array(H)), dva = Array.from({ length: V }, () => new Float64Array(H));
  const um = new Float64Array(H), dum = new Float64Array(H), y = new Float64Array(H), hh = new Float64Array(H), dh = new Float64Array(H), z = new Float64Array(K), p = new Float64Array(K), gW2 = new Float64Array(K * H), gb2 = new Float64Array(K), pr = new Float64Array(H), Px = new Float64Array(H), dxv = new Float64Array(H);
  const members = spec.map((_, j) => L.map((l, i) => (l.vertex === j ? i : -1)).filter((i) => i >= 0));
  const lroles = spec.map((v, j) => (packed && v.leaves ? goldenSlots(members[j].length).map(roleMap) : null)); // the leaves of a sub-cube under their roles
  const vroles = lift ? goldenSlots(V).map(roleMap) : null; // the vertices of the top cube under theirs
  if (lift && !vroles) throw new Error('a lifted cube holds at most fifteen vertices');
  const pairs = []; // JEPA predictor edges between vertex latents of the top cube
  if (lamA > 0 && V === 8) for (const [m, n] of CUBE_EDGES) pairs.push([m, n], [n, m]);
  const P = pairs.map(() => Float64Array.from({ length: H * H }, (_, q) => (q % (H + 1) === 0 ? 1 : 0))), GP = pairs.map(() => new Float64Array(H * H).fill(1e-8));
  const order = Array.from({ length: N }, (_, i) => i), clip = (v, c) => (v > c ? c : v < -c ? -c : v);
  const qs = new Float64Array(NL), qL = qat ? qat.L : 0; // the per-leaf step of the coarse grid (0 = float weights)
  const startQat = () => { for (let l = 0; l < NL; l++) { const ab = Float64Array.from(W1[l], Math.abs).sort(), q = ab[Math.min(ab.length - 1, Math.floor(0.995 * ab.length))]; qs[l] = Math.max(q, 1e-4) / qL; } };
  // decode(hv, tgt, scale): y = M hv, h = relu(y), z = W2 h + b2; adds scale * (the head's gradient) to gW2, gb2 and leaves d(loss)/d(hv) in dxv; returns the cross entropy against tgt
  const decode = (hv, tgt, scale) => {
    for (let q = 0; q < H; q++) { let s = 0; if (!reader) s = hv[q]; else { const { js, cs } = rows[q]; for (let t = 0; t < js.length; t++) s += cs[t] * hv[js[t]]; } y[q] = s; hh[q] = s > 0 ? s : 0; }
    let mx = -Infinity;
    for (let k = 0; k < K; k++) { let s = b2[k]; for (let j = 0; j < H; j++) s += W2[k * H + j] * hh[j]; z[k] = s; if (s > mx) mx = s; }
    let tot = 0; for (let k = 0; k < K; k++) { p[k] = Math.exp(z[k] - mx); tot += p[k]; }
    dh.fill(0); let ce = 0;
    for (let k = 0; k < K; k++) { const pk = p[k] / tot; if (tgt[k] > 0) ce -= tgt[k] * Math.log(pk + 1e-12); const g = (pk - tgt[k]) * scale; gb2[k] += g; for (let j = 0; j < H; j++) { gW2[k * H + j] += g * hh[j]; dh[j] += g * W2[k * H + j]; } }
    dxv.fill(0);
    for (let q = 0; q < H; q++) if (y[q] > 0) { if (!reader) dxv[q] += dh[q]; else { const { js, cs } = rows[q]; for (let t = 0; t < js.length; t++) dxv[js[t]] += cs[t] * dh[q]; } }
    return ce;
  };
  let phi = 0.75, accEma = 0.5, gSum = 0, ceSum = 0, nSeen = 0, numR = 0, denR = 0;
  const S = sel ? { alpha: 0.5, lamC: 32, lamB: 0, lamBV: 0, soft: 0, cLo: 0.4, cHi: 0.9, eps: 1e-3, from: 1, ...sel } : null;
  for (let ep = 0; ep < epochs; ep++) {
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    const selOn = !!S && ep >= S.from;
    if (qat && ep === qat.from) startQat();
    gSum = 0; ceSum = 0; nSeen = 0;
    for (const oi of order) {
      const t = targets[oi];
      for (let l = 0; l < NL; l++) {
        const a_ = al[l], { flat, off } = idx[l], st = qs[l], W = W1[l];
        for (let j = 0; j < h; j++) a_[j] = st === 0 ? b1[l][j] : snapTo(b1[l][j], st, qL);
        for (let kk = off[oi]; kk < off[oi + 1]; kk++) { const o = flat[kk] * h; if (st === 0) for (let j = 0; j < h; j++) a_[j] += W[o + j]; else for (let j = 0; j < h; j++) a_[j] += snapTo(W[o + j], st, qL); }
        dal[l].fill(0);
      }
      um.fill(0);
      for (let v = 0; v < V; v++) {
        const pv = vp[v], vv = va[v], ms = members[v], rl = lroles[v]; pv.fill(0);
        for (let c = 0; c < ms.length; c++) { const src = al[ms[c]]; if (rl) { const { to, sg } = rl[c]; for (let j = 0; j < h; j++) pv[to[j]] += (sg[j] * src[j]) / ms.length; } else for (let j = 0; j < h; j++) pv[j] += src[j] / ms.length; }
        if (vroles) { const { to, sg } = vroles[v]; for (let j = 0; j < H; j++) vv[to[j]] = sg[j] * pv[j]; } else for (let j = 0; j < H; j++) vv[j] = pv[j];
        for (let j = 0; j < H; j++) um[j] += vv[j] / V;
        dva[v].fill(0);
      }
      gW2.fill(0); gb2.fill(0);
      // the seam: the share of the state the reader sees
      let n2 = 0, esh = 0, g = 1;
      if (R) { for (let q = 0; q < H; q++) { let s = 0; for (let j = 0; j < H; j++) s += Pf[q][j] * um[j]; Px[q] = s; n2 += um[q] * um[q]; esh += um[q] * s; } g = 1 - esh / (n2 + (S ? S.eps : 1e-3)); }
      const c0 = S ? Math.min(S.cHi, Math.max(S.cLo, accEma)) : 0;
      const scaleMain = selOn ? 1 - S.alpha + (S.alpha * g) / Math.max(phi, 1e-3) : 1;
      const ce = decode(um, t, scaleMain);
      let top = 0, tt = 0; for (let k = 1; k < K; k++) { if (p[k] > p[top]) top = k; if (t[k] > t[tt]) tt = k; } // the answer and the target's label (p is read before the vertex decodes overwrite it)
      for (let j = 0; j < H; j++) dum[j] = dxv[j];
      if (selOn) { // d(selective terms)/dx through g: coefficient on dg/dx
        const Rhat = denR > 1e-9 ? numR / denR : ce, gc = Math.min(0.98, Math.max(0.02, g)), cT = S.soft ? t[top] : top === tt ? 1 : 0, bce = S.lamB * (-cT / gc + (1 - cT) / (1 - gc));
        const coef = (S.alpha * (ce - Rhat)) / Math.max(phi, 1e-3) - 2 * S.lamC * Math.max(0, c0 - phi) + bce, den = n2 + S.eps;
        for (let j = 0; j < H; j++) dum[j] += coef * (-(2 * Px[j]) / den + (2 * esh * um[j]) / (den * den));
      }
      accEma = 0.999 * accEma + 0.001 * (top === tt ? 1 : 0);
      phi = 0.999 * phi + 0.001 * g; numR = 0.999 * numR + 0.001 * g * ce; denR = 0.999 * denR + 0.001 * g; gSum += g; ceSum += ce; nSeen++;
      for (let v = 0; v < V; v++) for (let j = 0; j < H; j++) dva[v][j] += dum[j] / V;
      if (lamV > 0) for (let v = 0; v < V; v++) {
        decode(va[v], t, lamV); for (let j = 0; j < H; j++) dva[v][j] += dxv[j];
        if (selOn && S.lamBV > 0) { // every vertex carries its own doubt
          let tv = 0; for (let k = 1; k < K; k++) if (p[k] > p[tv]) tv = k;
          let n2v = 0, eshv = 0; const xv = va[v];
          for (let q = 0; q < H; q++) { let sx = 0; for (let j = 0; j < H; j++) sx += Pf[q][j] * xv[j]; Px[q] = sx; n2v += xv[q] * xv[q]; eshv += xv[q] * sx; }
          const gv = Math.min(0.98, Math.max(0.02, 1 - eshv / (n2v + S.eps))), cv = tv === tt ? 1 : 0, cf = S.lamBV * (-cv / gv + (1 - cv) / (1 - gv)), dn = n2v + S.eps;
          for (let j = 0; j < H; j++) dva[v][j] += cf * (-(2 * Px[j]) / dn + (2 * eshv * xv[j]) / (dn * dn));
        }
      }
      pairs.forEach(([m, n], e) => {
        const Pe = P[e];
        for (let j = 0; j < H; j++) { let s = 0; for (let q = 0; q < H; q++) s += Pe[j * H + q] * va[m][q]; pr[j] = s - va[n][j]; }
        for (let q = 0; q < H; q++) { let s = 0; for (let j = 0; j < H; j++) s += Pe[j * H + q] * pr[j]; dva[m][q] += lamA * s; }
        for (let j = 0; j < H; j++) for (let q = 0; q < H; q++) { const gg = lamA * pr[j] * va[m][q], i = j * H + q; GP[e][i] += gg * gg; Pe[i] -= (lr * gg) / Math.sqrt(GP[e][i]); }
      });
      for (let v = 0; v < V; v++) { // back to the leaves (a role is a signed permutation: its transpose carries the gradient back)
        const ms = members[v], rl = lroles[v], d = dvp[v];
        if (vroles) { const { to, sg } = vroles[v]; for (let j = 0; j < H; j++) d[j] = sg[j] * dva[v][to[j]]; } else for (let j = 0; j < H; j++) d[j] = dva[v][j];
        for (let c = 0; c < ms.length; c++) { const dl = dal[ms[c]]; if (rl) { const { to, sg } = rl[c]; for (let j = 0; j < h; j++) dl[j] += (sg[j] * d[to[j]]) / ms.length; } else for (let j = 0; j < h; j++) dl[j] += d[j] / ms.length; }
      }
      for (let q = 0; q < K * H; q++) { const gq = gW2[q] + 2e-6 * W2[q]; G2[q] += gq * gq; W2[q] = clip(W2[q] - (lr * gq) / Math.sqrt(G2[q]), clip2); }
      for (let k = 0; k < K; k++) { Gb2[k] += gb2[k] * gb2[k]; b2[k] = clip(b2[k] - (lr * gb2[k]) / Math.sqrt(Gb2[k]), clip2); }
      for (let l = 0; l < NL; l++) {
        const d = dal[l], W = W1[l], Gm = G1[l];
        for (let kk = idx[l].off[oi]; kk < idx[l].off[oi + 1]; kk++) { const o = idx[l].flat[kk] * h; for (let j = 0; j < h; j++) { const gq = d[j] + 2e-6 * W[o + j], q = o + j; Gm[q] += gq * gq; W[q] = clip(W[q] - (lr * gq) / Math.sqrt(Gm[q]), clip1); } }
        for (let j = 0; j < h; j++) { Gb1[l][j] += d[j] * d[j]; b1[l][j] = clip(b1[l][j] - (lr * d[j]) / Math.sqrt(Gb1[l][j]), clip1); }
      }
    }
    if (log) log({ epoch: ep, selOn, coverage: +(gSum / nSeen).toFixed(4), phi: +phi.toFixed(4), c0: S ? +Math.min(S.cHi, Math.max(S.cLo, accEma)).toFixed(4) : null, acc: +accEma.toFixed(4), ce: +(ceSum / nSeen).toFixed(4), qat: !!qat && ep >= qat.from });
  }
  return { W1, b1, W2, b2, steps: Array.from(qs), qL, stats: { phi, accEma } };
}

const clamp127 = (v) => (v > 127 ? 127 : v < -127 ? -127 : v);
/** q8(arrs, snap, steps) → one scale for the arrays (max / 127) and each as int8; snap > 1 snaps the int8 values to multiples of snap (a post-training grid) */
const q8 = (arrs, snap = 1) => { let mx = 0; for (const x of arrs) for (const v of x) mx = Math.max(mx, Math.abs(v)); const s = mx === 0 ? 1 : mx / 127; return { s: Math.fround(s), q: arrs.map((x) => Int8Array.from(x, (v) => clamp127(Math.round(Math.round(v / s) / snap) * snap))) }; };
/** sedModel2({ spec, K, h, params, mode, topo, beta, gamma, coast, a, S, seam, packed, lift, coded, tol, doubt, snap }) → an FMT8 model */
export function sedModel2({ spec, K, h = H8, params, mode = 1, topo = 1, beta = 4, gamma = 2, coast = 0.05, a = DEFAULT_A, S = 32, seam = 0, packed = 0, lift = 0, coded = 0, tol = 0, doubt = null, snap = 1 }) {
  const L = leavesOf(spec);
  const grid = params.steps && params.qL ? Math.floor(127 / params.qL) : 0; // a model trained on a grid of qL levels a side is exported as exactly those levels: int8 = k * grid, s1 = step / grid
  const leaf = (i) => {
    const st = grid ? params.steps[i] : 0;
    if (st > 0) { const sn = (w) => Math.max(-params.qL, Math.min(params.qL, Math.round(w / st))) * grid; return { view: L[i].view, D: L[i].D, s1: Math.fround(st / grid), b1: Int8Array.from(params.b1[i], sn), w1: Int8Array.from(params.W1[i], sn) }; }
    const { s, q } = q8([params.W1[i], params.b1[i]], snap); return { view: L[i].view, D: L[i].D, s1: s, b1: q[1], w1: q[0] };
  };
  let i = 0;
  const nodes = spec.map((v) => (v.leaves ? { nodes: v.leaves.map(() => leaf(i++)) } : leaf(i++)));
  return { sed: 1, mode, K, H: H8, h, topo, beta, gamma, coast, S, seam, packed, lift, coded, tol, a: Int8Array.from(a), nodes, head: quantize(params.W2, params.b2, K, H8), doubt };
}
export { q8, pack, unpack, predict, pack8, unpack8, inspect8 };
