// ref8.mjs — ROUND 11. An INDEPENDENT reference for the sedenion femto (src/sedenion.mjs), written from the maths and sharing only the vendored kernels and the featurizer with it: the product a . X by cd.mul, the left-multiplication
// matrix by seam.mjs leftMatrix, the roles by cd.mul of a basis unit, the lit share by an exact BigInt comparison against the projector's numerator. test/sedenion.test.mjs checks the kernel against it on random models; scripts/run-r11.mjs
// checks the shipped femto against it on every fresh input (C-ABS). Not a kernel: nothing ships it.
import * as cd from '../vendor/fifth-number/src/cd.mjs';
import { leftMatrix, shadowProjector } from '../vendor/fifth-number/src/seam.mjs';
import { goldenSlots } from '../src/sedenion.mjs';
import { viewFeatures } from '../src/featurize.mjs';

const REF_CACHE = new Map(), ROLES = new Map();
const roleOf = (k) => { if (!ROLES.has(k)) { const to = [], sg = []; for (let j = 0; j < 16; j++) { const prod = cd.mul(cd.unit(16, k), cd.unit(16, j)), at = prod.findIndex((q) => q !== 0); to.push(at); sg.push(prod[at]); } ROLES.set(k, { to, sg }); } return ROLES.get(k); }; // e_k . e_j = sg[j] e_to[j], by the product itself, once
export function ref(m, text) {
  const key = Array.from(m.a).join(','); if (!REF_CACHE.has(key)) REF_CACHE.set(key, { L: leftMatrix(Array.from(m.a)), Pr: shadowProjector(Array.from(m.a)) }); // the reader's matrix and exact projector, once per reader (both are BigInt eliminations)
  const { L, Pr } = REF_CACHE.get(key);
  const soft = (z) => { const mx = Math.max(...z), e = z.map((v) => Math.exp(v - mx)), s = e.reduce((p, q) => p + q, 0); return e.map((v) => v / s); };
  const ent = (p) => { let s = 0; for (const x of p) if (x > 0) s -= x * Math.log(x); return s / Math.log(p.length); };
  const leafLat = (n) => { const idx = viewFeatures(n.view, text, n.D), out = []; for (let j = 0; j < 16; j++) { let s = n.b1[j]; for (const i of idx) s += n.w1[i * 16 + j]; out.push(s * n.s1); } return out; };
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
    return comb(v.nodes.map((n, c) => { const a = leafLat(n); if (!sl) return a; const rm = roleOf(sl[c].k), out = new Array(16).fill(0); for (let j = 0; j < 16; j++) out[rm.to[j]] += rm.sg[j] * sl[c].s * a[j]; return out; }));
  };
  const x = comb(m.nodes.map(vert)), X = x.map((v) => Math.round(v * m.S) + 0), y = cd.mul(Array.from(m.a), X), y2 = y.reduce((s, v) => s + v * v, 0);
  const z = []; for (let k = 0; k < m.K; k++) { let s = m.head.bias[k]; for (let q = 0; q < 16; q++) s += m.head.w[k * 16 + q] * Math.max(0, y[q] / m.S); z.push(s * m.head.scale); }
  const probs = soft(z), top = probs.indexOf(Math.max(...probs)), n2 = X.reduce((s, v) => s + v * v, 0);
  let shSum = 0; for (let i = 0; i < 16; i++) { let r = 0; for (let j = 0; j < 16; j++) r += Pr.num[i][j] * X[j]; shSum += X[i] * r; } // den * |P X|^2: integers below 2^53 for every X the tower holds, so exact
  const shNum = BigInt(shSum), totNum = BigInt(Pr.den) * BigInt(n2), litNum = totNum - shNum, sh = shSum / Pr.den;
  return { probs, top, y2, X, abstain: m.seam === 1 && 65536n * litNum <= BigInt(m.tol) * totNum, shadow2: sh / (m.S * m.S), lit2: (n2 - sh) / (m.S * m.S) };
}

