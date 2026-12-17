// open-lib.mjs — ROUND 9. Training and packing of FMT7 OPEN cubes (src/femto.mjs) on the laptop CPU, plain JS, no library. Round 8's joint JEPA-style recipe (cube-lib.mjs), one fold deeper:
//   a vertex is a LEAF (one node reading one view) or a SUB-CUBE of leaves. A sub-cube's latent = the mean of its leaves' latents; the root latent = the mean of the vertices'.
//   loss = CE(shared head of the root latent, target)
//        + lamV * sum over vertices  CE(shared head of that vertex's latent alone, target)          every vertex must land in the head's space on its own
//        + lamV * sum over sub-cube leaves CE(shared head of that leaf's latent alone, target)        ... and so must every leaf of a sub-cube (the fold, one level down)
//        + lamA * JEPA predictors on the 12 edges of the top cube (between vertex latents) and of every 8-leaf sub-cube (between leaf latents), stop-gradient targets
// At run time the kernel combines by the GEP rule at both levels (FMT7 mode 1). Nothing here is chosen on test items.
import { quantize, pack, unpack, predict, CUBE_MEAN, CUBE_GEP } from '../src/femto.mjs';
import { viewFeatures } from '../src/featurize.mjs';
import { rng, CUBE_EDGES, ALL_EDGES } from './cube-lib.mjs';

/** leavesOf(spec) → flat list of { view, D, vertex, sub } (sub = index inside its sub-cube, -1 for a leaf vertex) */
export const leavesOf = (spec) => spec.flatMap((v, j) => (v.leaves ? v.leaves.map((l, q) => ({ ...l, vertex: j, sub: q })) : [{ view: v.view, D: v.D, vertex: j, sub: -1 }]));
export const prepOpen = (texts, spec) => leavesOf(spec).map((l) => texts.map((t) => Int32Array.from(viewFeatures(l.view, t, l.D))));

/** trainOpen({ spec, H, K, idx, targets, lamV, lamA, epochs, lr, seed }) → { W1[], b1[], W2, b2 } (float), leaves in leavesOf order */
export function trainOpen({ spec, H, K, idx, targets, lamV = 0.5, lamA = 0.03, lamL = lamV, subPred = true, epochs = 8, lr = 0.04, seed = 41, clip1 = 3, clip2 = 4 }) {
  const L = leavesOf(spec), NL = L.length, V = spec.length, N = targets.length, r = rng(seed), u = () => r() * 2 - 1;
  const W1 = L.map((l) => Float64Array.from({ length: l.D * H }, () => u() * 0.05)), b1 = L.map(() => new Float64Array(H));
  const G1 = L.map((l) => new Float64Array(l.D * H).fill(1e-8)), Gb1 = L.map(() => new Float64Array(H).fill(1e-8));
  const W2 = Float64Array.from({ length: K * H }, () => u() / Math.sqrt(H)), b2 = new Float64Array(K), G2 = new Float64Array(K * H).fill(1e-8), Gb2 = new Float64Array(K).fill(1e-8);
  const a = L.map(() => new Float64Array(H)), da = L.map(() => new Float64Array(H)), va = Array.from({ length: V }, () => new Float64Array(H)), dva = Array.from({ length: V }, () => new Float64Array(H));
  const um = new Float64Array(H), h = new Float64Array(H), z = new Float64Array(K), p = new Float64Array(K), gW2 = new Float64Array(K * H), gb2 = new Float64Array(K), dh = new Float64Array(H), pr = new Float64Array(H);
  const members = spec.map((_, j) => L.map((l, i) => (l.vertex === j ? i : -1)).filter((i) => i >= 0));
  // JEPA predictor edges: top cube (vertex latents) when there are 8 vertices; each 8-leaf sub-cube (leaf latents)
  const pairs = []; // [kind 'v'|'l', from, to]
  if (lamA > 0 && V === 8) for (const [m, n] of CUBE_EDGES) pairs.push(['v', m, n], ['v', n, m]);
  if (lamA > 0 && subPred) spec.forEach((v, j) => { if (v.leaves && v.leaves.length === 8) for (const [m, n] of CUBE_EDGES) pairs.push(['l', members[j][m], members[j][n]], ['l', members[j][n], members[j][m]]); });
  const P = pairs.map(() => Float64Array.from({ length: H * H }, (_, q) => (q % (H + 1) === 0 ? 1 : 0))), GP = pairs.map(() => new Float64Array(H * H).fill(1e-8));
  const order = Array.from({ length: N }, (_, i) => i), clip = (v, c) => (v > c ? c : v < -c ? -c : v);
  const decode = (hv, tgt, scale) => {
    let mx = -Infinity;
    for (let k = 0; k < K; k++) { let s = b2[k]; for (let j = 0; j < H; j++) s += W2[k * H + j] * hv[j]; z[k] = s; if (s > mx) mx = s; }
    let tot = 0; for (let k = 0; k < K; k++) { p[k] = Math.exp(z[k] - mx); tot += p[k]; }
    dh.fill(0);
    for (let k = 0; k < K; k++) { const g = (p[k] / tot - tgt[k]) * scale; gb2[k] += g; for (let j = 0; j < H; j++) { gW2[k * H + j] += g * hv[j]; dh[j] += g * W2[k * H + j]; } }
  };
  const decodeInto = (lat, d, tgt, scale) => { for (let j = 0; j < H; j++) h[j] = lat[j] > 0 ? lat[j] : 0; decode(h, tgt, scale); for (let j = 0; j < H; j++) if (lat[j] > 0) d[j] += dh[j]; };
  for (let ep = 0; ep < epochs; ep++) {
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    for (const oi of order) {
      const t = targets[oi];
      for (let l = 0; l < NL; l++) { const al = a[l]; for (let j = 0; j < H; j++) al[j] = b1[l][j]; for (const f of idx[l][oi]) { const o = f * H; for (let j = 0; j < H; j++) al[j] += W1[l][o + j]; } da[l].fill(0); }
      um.fill(0);
      for (let v = 0; v < V; v++) { const vv = va[v], ms = members[v]; vv.fill(0); for (const l of ms) for (let j = 0; j < H; j++) vv[j] += a[l][j] / ms.length; for (let j = 0; j < H; j++) um[j] += vv[j] / V; dva[v].fill(0); }
      gW2.fill(0); gb2.fill(0);
      const dum = new Float64Array(H); decodeInto(um, dum, t, 1);
      for (let v = 0; v < V; v++) for (let j = 0; j < H; j++) dva[v][j] += dum[j] / V;
      if (lamV > 0) {
        for (let v = 0; v < V; v++) decodeInto(va[v], dva[v], t, lamV);
        if (lamL > 0) for (let l = 0; l < NL; l++) if (L[l].sub >= 0) decodeInto(a[l], da[l], t, lamL);
      }
      pairs.forEach(([kind, m, n], e) => {
        const X = kind === 'v' ? va : a, dX = kind === 'v' ? dva : da, Pe = P[e];
        for (let j = 0; j < H; j++) { let s = 0; for (let q = 0; q < H; q++) s += Pe[j * H + q] * X[m][q]; pr[j] = s - X[n][j]; }
        for (let q = 0; q < H; q++) { let s = 0; for (let j = 0; j < H; j++) s += Pe[j * H + q] * pr[j]; dX[m][q] += lamA * s; }
        for (let j = 0; j < H; j++) for (let q = 0; q < H; q++) { const g = lamA * pr[j] * X[m][q], i = j * H + q; GP[e][i] += g * g; Pe[i] -= (lr * g) / Math.sqrt(GP[e][i]); }
      });
      for (let v = 0; v < V; v++) { const ms = members[v]; for (const l of ms) for (let j = 0; j < H; j++) da[l][j] += dva[v][j] / ms.length; }
      for (let q = 0; q < K * H; q++) { const g = gW2[q] + 2e-6 * W2[q]; G2[q] += g * g; W2[q] = clip(W2[q] - (lr * g) / Math.sqrt(G2[q]), clip2); }
      for (let k = 0; k < K; k++) { Gb2[k] += gb2[k] * gb2[k]; b2[k] = clip(b2[k] - (lr * gb2[k]) / Math.sqrt(Gb2[k]), clip2); }
      for (let l = 0; l < NL; l++) {
        const d = da[l];
        for (const f of idx[l][oi]) { const o = f * H; for (let j = 0; j < H; j++) { const g = d[j] + 2e-6 * W1[l][o + j], q = o + j; G1[l][q] += g * g; W1[l][q] = clip(W1[l][q] - (lr * g) / Math.sqrt(G1[l][q]), clip1); } }
        for (let j = 0; j < H; j++) { Gb1[l][j] += d[j] * d[j]; b1[l][j] = clip(b1[l][j] - (lr * d[j]) / Math.sqrt(Gb1[l][j]), clip1); }
      }
    }
  }
  return { W1, b1, W2, b2 };
}

const q8 = (arrs) => { let mx = 0; for (const x of arrs) for (const v of x) mx = Math.max(mx, Math.abs(v)); const s = mx === 0 ? 1 : mx / 127; return { s: Math.fround(s), q: arrs.map((x) => Int8Array.from(x, (v) => Math.round(v / s))) }; };
/** openModel({ spec, H, K, params, mode, topo, beta, gamma, coast }) → an FMT7 model */
export function openModel({ spec, H, K, params, mode = CUBE_GEP, topo = 1, beta = 4, gamma = 2, coast = 0.05 }) {
  const L = leavesOf(spec);
  const leaf = (i) => { const { s, q } = q8([params.W1[i], params.b1[i]]); return { view: L[i].view, D: L[i].D, s1: s, b1: q[1], w1: q[0] }; };
  let i = 0;
  const nodes = spec.map((v) => (v.leaves ? { nodes: v.leaves.map(() => leaf(i++)) } : leaf(i++)));
  return { open: 1, mode, K, H, topo, beta, gamma, coast, nodes, head: quantize(params.W2, params.b2, K, H) };
}
export { pack, unpack, predict, CUBE_MEAN, CUBE_GEP, ALL_EDGES };
