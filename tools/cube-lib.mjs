// cube-lib.mjs — ROUND 8. Training and packing of FMT6 cubes (src/femto.mjs) on the laptop CPU, in plain JS, no library.
//   trainCube      JOINT, JEPA-style training of M nodes that read independent views of one item into ONE shared latent:
//                  loss = CE(shared head of the MEAN latent, target)                               the combined answer
//                       + lamV * sum over nodes CE(shared head of that node's latent alone, target)   every view must land in the head's space on its own
//                       + lamA * sum over edges (m, n) of 0.5 * |a_m - a_n|^2                       latents of the SAME item, seen through two views, are pulled together
//                  (edges = all pairs, or the 12 edges of the cube; the task terms keep the alignment from collapsing)
//   trainSeparate  one node alone with its OWN head (the separately trained members of rounds 6-7)
//   alignRotations generalised orthogonal Procrustes (round 7's mechanism) over the nodes' latents
// Nothing here is chosen on test items.
import { quantize, pack, unpack, predict, CUBE_MEAN, CUBE_GEP, CUBE_VOTE } from '../src/femto.mjs';
import { viewFeatures } from '../src/featurize.mjs';

export function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
export const CUBE_EDGES = (() => { const e = []; for (let v = 0; v < 8; v++) for (const b of [1, 2, 4]) if (v < (v ^ b)) e.push([v, v ^ b]); return e; })();
export const ALL_EDGES = (M) => { const e = []; for (let i = 0; i < M; i++) for (let j = i + 1; j < M; j++) e.push([i, j]); return e; };
export function softmax(z, T = 1) { const m = Math.max(...z); const e = z.map((v) => Math.exp((v - m) / T)); const s = e.reduce((a, b) => a + b, 0); return e.map((v) => v / s); }

/** prep(texts, nodes) → per node, per example, the active buckets of that node's view */
export const prep = (texts, nodes) => nodes.map((n) => texts.map((t) => Int32Array.from(viewFeatures(n.view, t, n.D))));

/** trainCube({ nodes, H, K, idx, targets, edges, lamV, lamA, epochs, lr, seed }) → { W1, b1, W2, b2 } (float)
 *  idx[m][i] = active buckets of example i for node m; targets[i] = a distribution over K */
export function trainCube({ nodes, H, K, idx, targets, edges = [], lamV = 0, lamA = 0, predictor = false, epochs = 10, lr = 0.04, seed = 41, clip1 = 3, clip2 = 4 }) {
  const M = nodes.length, N = targets.length, r = rng(seed), u = () => r() * 2 - 1;
  const W1 = nodes.map((n) => Float64Array.from({ length: n.D * H }, () => u() * 0.05)), b1 = nodes.map(() => new Float64Array(H));
  const G1 = nodes.map((n) => new Float64Array(n.D * H).fill(1e-8)), Gb1 = nodes.map(() => new Float64Array(H).fill(1e-8));
  const W2 = Float64Array.from({ length: K * H }, () => u() / Math.sqrt(H)), b2 = new Float64Array(K), G2 = new Float64Array(K * H).fill(1e-8), Gb2 = new Float64Array(K).fill(1e-8);
  const a = nodes.map(() => new Float64Array(H)), da = nodes.map(() => new Float64Array(H)), um = new Float64Array(H), h = new Float64Array(H), z = new Float64Array(K), p = new Float64Array(K), gW2 = new Float64Array(K * H), gb2 = new Float64Array(K), dh = new Float64Array(H);
  // JEPA predictor: for every edge and direction a small H x H map P (starts at the identity) predicts the other node's latent; the target is held constant (stop-gradient)
  const dirs = predictor ? edges.flatMap(([m, n]) => [[m, n], [n, m]]) : [], P = dirs.map(() => Float64Array.from({ length: H * H }, (_, q) => (q % (H + 1) === 0 ? 1 : 0))), GP = dirs.map(() => new Float64Array(H * H).fill(1e-8)), pr = new Float64Array(H);
  const order = Array.from({ length: N }, (_, i) => i), clip = (v, c) => (v > c ? c : v < -c ? -c : v);
  const decode = (hv, tgt, scale) => { // softmax CE of the shared head on hv; adds scale * grad to gW2, gb2 and returns d(hv) in dh
    let mx = -Infinity;
    for (let k = 0; k < K; k++) { let s = b2[k]; for (let j = 0; j < H; j++) s += W2[k * H + j] * hv[j]; z[k] = s; if (s > mx) mx = s; }
    let tot = 0; for (let k = 0; k < K; k++) { p[k] = Math.exp(z[k] - mx); tot += p[k]; }
    dh.fill(0);
    for (let k = 0; k < K; k++) { const g = (p[k] / tot - tgt[k]) * scale; gb2[k] += g; for (let j = 0; j < H; j++) { gW2[k * H + j] += g * hv[j]; dh[j] += g * W2[k * H + j]; } }
  };
  for (let ep = 0; ep < epochs; ep++) {
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    for (const oi of order) {
      const t = targets[oi];
      um.fill(0);
      for (let m = 0; m < M; m++) { const am = a[m]; for (let j = 0; j < H; j++) am[j] = b1[m][j]; for (const f of idx[m][oi]) { const o = f * H; for (let j = 0; j < H; j++) am[j] += W1[m][o + j]; } for (let j = 0; j < H; j++) um[j] += am[j] / M; da[m].fill(0); }
      gW2.fill(0); gb2.fill(0);
      for (let j = 0; j < H; j++) h[j] = um[j] > 0 ? um[j] : 0;
      decode(h, t, 1);
      for (let m = 0; m < M; m++) for (let j = 0; j < H; j++) if (um[j] > 0) da[m][j] += dh[j] / M;
      if (lamV > 0) for (let m = 0; m < M; m++) { for (let j = 0; j < H; j++) h[j] = a[m][j] > 0 ? a[m][j] : 0; decode(h, t, lamV); for (let j = 0; j < H; j++) if (a[m][j] > 0) da[m][j] += dh[j]; }
      if (lamA > 0 && !predictor) for (const [m, n] of edges) for (let j = 0; j < H; j++) { const d = lamA * (a[m][j] - a[n][j]); da[m][j] += d; da[n][j] -= d; }
      if (lamA > 0 && predictor) dirs.forEach(([m, n], e) => { const Pe = P[e]; for (let j = 0; j < H; j++) { let s = 0; for (let q = 0; q < H; q++) s += Pe[j * H + q] * a[m][q]; pr[j] = s - a[n][j]; } for (let q = 0; q < H; q++) { let s = 0; for (let j = 0; j < H; j++) s += Pe[j * H + q] * pr[j]; da[m][q] += lamA * s; } for (let j = 0; j < H; j++) for (let q = 0; q < H; q++) { const g = lamA * pr[j] * a[m][q], i = j * H + q; GP[e][i] += g * g; Pe[i] -= (lr * g) / Math.sqrt(GP[e][i]); } });
      for (let q = 0; q < K * H; q++) { const g = gW2[q] + 2e-6 * W2[q]; G2[q] += g * g; W2[q] = clip(W2[q] - (lr * g) / Math.sqrt(G2[q]), clip2); }
      for (let k = 0; k < K; k++) { Gb2[k] += gb2[k] * gb2[k]; b2[k] = clip(b2[k] - (lr * gb2[k]) / Math.sqrt(Gb2[k]), clip2); }
      for (let m = 0; m < M; m++) {
        const d = da[m];
        for (const f of idx[m][oi]) { const o = f * H; for (let j = 0; j < H; j++) { const g = d[j] + 2e-6 * W1[m][o + j], q = o + j; G1[m][q] += g * g; W1[m][q] = clip(W1[m][q] - (lr * g) / Math.sqrt(G1[m][q]), clip1); } }
        for (let j = 0; j < H; j++) { Gb1[m][j] += d[j] * d[j]; b1[m][j] = clip(b1[m][j] - (lr * d[j]) / Math.sqrt(Gb1[m][j]), clip1); }
      }
    }
  }
  return { W1, b1, W2, b2 };
}

const q8 = (arrs) => { let mx = 0; for (const a of arrs) for (const v of a) mx = Math.max(mx, Math.abs(v)); const s = mx === 0 ? 1 : mx / 127; return { s: Math.fround(s), q: arrs.map((a) => Int8Array.from(a, (v) => Math.round(v / s))) }; };
/** nodeOf(node, W1, b1) → a packed node { view, D, s1, b1, w1 } (one scale for the node's weights and bias) */
export function nodeOf(n, W1, b1) { const { s, q } = q8([W1, b1]); return { view: n.view, D: n.D, s1: s, b1: q[1], w1: q[0] }; }
/** headOf(W2, b2, K, H) → { K, D: H, scale, bias, w } (an FMT1 head over the H shared units) */
export function headOf(W2, b2, K, H) { return quantize(W2, b2, K, H); }
/** ownOf(W2, b2) → { s2, b2, w2 } a node's own head (VOTE mode) */
export function ownOf(W2, b2) { const { s, q } = q8([W2, b2]); return { s2: s, b2: q[1], w2: q[0] }; }

/** the cube model of a joint training */
export function cubeModel({ nodes, H, K, params, mode = CUBE_MEAN, topo = 0, beta = 0, gamma = 0, coast = 0, rots }) {
  const m = { mode, K, H, topo, beta, gamma, coast, nodes: nodes.map((n, j) => nodeOf(n, params.W1[j], params.b1[j])), head: headOf(params.W2, params.b2, K, H) };
  if (rots) m.rots = rots;
  return m;
}

/** latents of texts under a packed cube model's nodes (float, the same arithmetic as the kernel) */
export function latentsOf(m, texts) {
  const H = m.H;
  return texts.map((tx) => m.nodes.map((n) => { const idx = viewFeatures(n.view, tx, n.D); return Array.from(n.b1, (b, j) => idx.reduce((s, i) => s + n.w1[i * H + j], b) * n.s1); }));
}

// ---- generalised orthogonal Procrustes (round 7), H x H ----
const mat = (n) => Array.from({ length: n }, () => new Array(n).fill(0));
export const ident = (n) => mat(n).map((r, i) => (r[i] = 1, r));
export function polar(A) {
  const n = A.length, S = mat(n), V = ident(n);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) S[i][j] += A[k][i] * A[k][j];
  for (let sweep = 0; sweep < 80; sweep++) {
    let off = 0; for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += S[p][q] ** 2;
    if (off < 1e-26) break;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      if (Math.abs(S[p][q]) < 1e-300) continue;
      const th = (S[q][q] - S[p][p]) / (2 * S[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < n; k++) { const x = S[k][p], y = S[k][q]; S[k][p] = c * x - s * y; S[k][q] = s * x + c * y; }
      for (let k = 0; k < n; k++) { const x = S[p][k], y = S[q][k]; S[p][k] = c * x - s * y; S[q][k] = s * x + c * y; }
      for (let k = 0; k < n; k++) { const x = V[k][p], y = V[k][q]; V[k][p] = c * x - s * y; V[k][q] = s * x + c * y; }
    }
  }
  // Q = sum over k of u_k v_k^T with u_k = A v_k / sigma_k; a direction the latents never use (sigma ~ 0) has no u_k, so it is completed to an orthonormal basis (Gram-Schmidt on the unit vectors)
  const sig = Array.from({ length: n }, (_, k) => Math.sqrt(Math.max(S[k][k], 0))), top = Math.max(...sig, 1e-300), U = Array(n).fill(null);
  for (let k = 0; k < n; k++) if (sig[k] > 1e-9 * top) U[k] = Array.from({ length: n }, (_, i) => A[i].reduce((t, v, q) => t + v * V[q][k], 0) / sig[k]);
  const basis = U.filter(Boolean);
  for (let k = 0; k < n; k++) if (!U[k]) {
    for (let e = 0; e < n; e++) {
      const c = Array.from({ length: n }, (_, i) => (i === e ? 1 : 0));
      for (const b2 of basis) { const d = c.reduce((t, v, i) => t + v * b2[i], 0); for (let i = 0; i < n; i++) c[i] -= d * b2[i]; }
      for (const b2 of basis) { const d = c.reduce((t, v, i) => t + v * b2[i], 0); for (let i = 0; i < n; i++) c[i] -= d * b2[i]; } // twice, for rounding
      const nm = Math.sqrt(c.reduce((t, v) => t + v * v, 0));
      if (nm > 1e-6) { U[k] = c.map((v) => v / nm); basis.push(U[k]); break; }
    }
  }
  const Q = mat(n); for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) Q[i][j] += U[k][i] * V[j][k];
  return Q;
}
export const applyR = (R, a) => R.map((row) => row.reduce((s, v, k) => s + v * a[k], 0));
export function alignRotations(L, M, H, iters = 30) { // L[n][m] = latent of example n under node m
  let Rs = Array.from({ length: M }, () => ident(H));
  for (let it = 0; it < iters; it++) {
    const means = L.map((ls) => { const acc = new Array(H).fill(0); ls.forEach((a, j) => { const b = applyR(Rs[j], a); for (let k = 0; k < H; k++) acc[k] += b[k] / M; }); return acc; });
    Rs = Rs.map((_, j) => { const C = mat(H); for (let n = 0; n < L.length; n++) for (let p = 0; p < H; p++) for (let q = 0; q < H; q++) C[p][q] += means[n][p] * L[n][j][q]; return polar(C); });
  }
  return Rs;
}
/** unshared energy: the share of the nodes' latent energy that is NOT common after carrying each by Rs (0 = the nodes say the same thing, 1 = unrelated) */
export function unshared(L, Rs, M, H) {
  let num = 0, den = 0;
  for (const ls of L) { const bs = ls.map((a, j) => applyR(Rs[j], a)), mean = Array.from({ length: H }, (_, k) => bs.reduce((s, b) => s + b[k], 0) / M); for (const b of bs) for (let k = 0; k < H; k++) num += (b[k] - mean[k]) ** 2; for (const a of ls) for (let k = 0; k < H; k++) den += a[k] ** 2; }
  return den === 0 ? 0 : num / den;
}
export const f32 = (R) => Float32Array.from(R.flat());

/** accuracy of a (packed or not) model on rows [{text,label}] → { acc, margins } */
export function evalRows(model, rows, labels) {
  let ok = 0; const margins = [];
  for (const r of rows) { const o = predict(model, [], r.text), hit = labels[o.top] === r.label; if (hit) ok++; margins.push({ margin: o.margin, hit }); }
  return { acc: ok / rows.length, margins };
}
export function calibrateTau(margins) { // the gate's confidence floor, round 2's rule: the largest tau whose rejected set on VAL is at most 10% right
  let best = 0;
  for (let t = 0.02; t <= 0.5001; t += 0.02) { const rej = margins.filter((m) => m.margin < t); if (rej.length >= 10 && rej.filter((m) => m.hit).length / rej.length <= 0.10) best = Math.round(t * 100) / 100; }
  return best;
}
export { pack, unpack, predict };
