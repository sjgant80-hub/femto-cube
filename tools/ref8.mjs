// ref8.mjs — ROUND 11, extended in ROUND 12 (leaf dimension h, the vertices' roles, the doubt statistics). An INDEPENDENT reference for the sedenion femto (src/sedenion.mjs), written from the maths and sharing only the vendored kernels and the featurizer with it: the product a . X by cd.mul, the left-multiplication
// matrix by seam.mjs leftMatrix, the roles by cd.mul of a basis unit, the lit share by an exact BigInt comparison against the projector's numerator. test/sedenion.test.mjs checks the kernel against it on random models; scripts/run-r11.mjs
// checks the shipped femto against it on every fresh input (C-ABS). Not a kernel: nothing ships it.
import * as cd from '../vendor/fifth-number/src/cd.mjs';
import { leftMatrix, shadowProjector } from '../vendor/fifth-number/src/seam.mjs';
import { goldenSlots } from '../src/sedenion.mjs';
import { viewFeatures } from '../src/featurize.mjs';

const REF_CACHE = new Map(), ROLES = new Map();
const roleOf = (k) => { if (!ROLES.has(k)) { const to = [], sg = []; for (let j = 0; j < 16; j++) { const prod = cd.mul(cd.unit(16, k), cd.unit(16, j)), at = prod.findIndex((q) => q !== 0); to.push(at); sg.push(prod[at]); } ROLES.set(k, { to, sg }); } return ROLES.get(k); }; // e_k . e_j = sg[j] e_to[j], by the product itself, once
export function ref(m, text, opts) {
  const key = Array.from(m.a).join(','); if (!REF_CACHE.has(key)) REF_CACHE.set(key, { L: leftMatrix(Array.from(m.a)), Pr: shadowProjector(Array.from(m.a)) }); // the reader's matrix and exact projector, once per reader (both are BigInt eliminations)
  const { L, Pr } = REF_CACHE.get(key);
  const soft = (z) => { const mx = Math.max(...z), e = z.map((v) => Math.exp(v - mx)), s = e.reduce((p, q) => p + q, 0); return e.map((v) => v / s); };
  const ent = (p) => { let s = 0; for (const x of p) if (x > 0) s -= x * Math.log(x); return s / Math.log(p.length); };
  const h = m.h === undefined ? 16 : m.h; // the leaf holds h numbers a bucket; the sixteen are those h, then zeros
  const leafLat = (n) => { const idx = viewFeatures(n.view, text, n.D), out = []; for (let j = 0; j < 16; j++) { if (j >= h) { out.push(0); continue; } let s = n.b1[j]; for (const i of idx) s += n.w1[i * h + j]; out.push(s * n.s1); } return out; };
  const place = (a, slot) => { const rm = roleOf(slot.k), out = new Array(16).fill(0); for (let j = 0; j < 16; j++) out[rm.to[j]] += rm.sg[j] * slot.s * a[j]; return out; }; // e_k . a, the slot's sign on top
  const decode = (a) => { const y = L.map((row) => row.reduce((s, c, j) => s + c * a[j], 0)), h = y.map((v) => (v > 0 ? v : 0)), z = []; for (let k = 0; k < m.K; k++) { let s = m.head.bias[k]; for (let q = 0; q < 16; q++) s += m.head.w[k * 16 + q] * h[q]; z.push(s * m.head.scale); } return soft(z); };
  const comb = (ls) => {
    let w = ls.map(() => 1 / ls.length);
    if (m.mode === 1) {
      const E = ls.map((a) => ent(decode(a)));
      const gr = E.map((e, j) => { const nb = m.topo === 1 && ls.length === 8 ? [j ^ 1, j ^ 2, j ^ 4] : E.map((_, n) => n).filter((n) => n !== j); let s = 0; for (const n of nb) s += Math.abs(e - E[n]); return s / nb.length; });
      if (Math.max(...gr) >= m.coast) w = soft(E.map((e, j) => -m.beta * e - m.gamma * gr[j]));
    }
    return Array.from({ length: 16 }, (_, k) => ls.reduce((s, a, j) => s + w[j] * a[k], 0));
  };
  const vert = (v) => {
    if (v.nodes === undefined) return leafLat(v);
    const sl = m.packed ? goldenSlots(v.nodes.length) : null;
    return comb(v.nodes.map((n, c) => { const a = leafLat(n); return sl ? place(a, sl[c]) : a; }));
  };
  const vs = m.lift ? goldenSlots(m.nodes.length) : null, vl = m.nodes.map((v, i) => (vs ? place(vert(v), vs[i]) : vert(v)));
  const x = comb(vl), X = x.map((v) => Math.round(v * m.S) + 0), y = cd.mul(Array.from(m.a), X), y2 = y.reduce((s, v) => s + v * v, 0);
  const z = []; for (let k = 0; k < m.K; k++) { let s = m.head.bias[k]; for (let q = 0; q < 16; q++) s += m.head.w[k * 16 + q] * Math.max(0, y[q] / m.S); z.push(s * m.head.scale); }
  const probs = soft(z), top = probs.indexOf(Math.max(...probs)), n2 = X.reduce((s, v) => s + v * v, 0);
  let shSum = 0; for (let i = 0; i < 16; i++) { let r = 0; for (let j = 0; j < 16; j++) r += Pr.num[i][j] * X[j]; shSum += X[i] * r; } // den * |P X|^2: integers below 2^53 for every X the tower holds, so exact
  const shNum = BigInt(shSum), totNum = BigInt(Pr.den) * BigInt(n2), litNum = totNum - shNum, sh = shSum / Pr.den;
  let feats = null;
  if (m.doubt || (opts && opts.feats === true)) { // the nine statistics of the doubt head, from the definitions: mutual information as the mean KL of a vertex's answer from the mean answer
    const pv = vl.map(decode), M = pv.length, pm = probs.map((_, k) => pv.reduce((sum, p) => sum + p[k], 0) / M), klv = (p, q) => p.reduce((sum, v, k) => sum + (v > 0 ? v * Math.log(v / q[k]) : 0), 0);
    const quad = (d) => { let t = 0; for (let i = 0; i < 16; i++) { let r = 0; for (let j = 0; j < 16; j++) r += Pr.num[i][j] * d[j]; t += d[i] * r; } return t / Pr.den; }; // |P d|^2 (d integer)
    let litSp = 0, shSp = 0; for (const a of vl) { const d = a.map((v, j) => Math.round(v * m.S) + 0 - X[j]), sq = quad(d); shSp += sq; litSp += d.reduce((t, v) => t + v * v, 0) - sq; }
    const shadowOfX = shSum / Pr.den, nrm = n2 === 0 ? 1 : n2, mH = pv.reduce((sum, p) => sum + ent(p), 0) / M;
    feats = [n2 === 0 ? 1 : shadowOfX / n2, pv.reduce((sum, p) => sum + klv(p, pm), 0) / M / Math.log(probs.length), pv.reduce((c, p) => c + (p.indexOf(Math.max(...p)) === top ? 0 : 1), 0) / M, mH, pv.reduce((sum, p) => sum + Math.max(...p), 0) / M, litSp / M / nrm, shSp / M / nrm, Math.max(...probs), ent(probs)];
  }
  return { feats, doubt: m.doubt && feats ? m.doubt.b + m.doubt.c[top] + feats.reduce((sum, f, j) => sum + m.doubt.w[j] * f, 0) : null, probs, top, y2, X, abstain: m.seam === 1 && 65536n * litNum <= BigInt(m.tol) * totNum, shadow2: sh / (m.S * m.S), lit2: (n2 - sh) / (m.S * m.S) };
}

