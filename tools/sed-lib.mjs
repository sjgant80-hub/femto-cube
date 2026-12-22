// sed-lib.mjs — ROUND 11. Training and packing of FMT8 sedenion femtos (src/sedenion.mjs) on the laptop CPU, plain JS, no library. Round 10's recipe (tools/open-lib.mjs: joint JEPA-style training of the
// leaves of a cube into one shared latent, every vertex decoding on its own, predictors on the 12 cube edges, per-example Adagrad) with three things that are new:
//   the READER   the state x (16 numbers) is read through the fixed zero-divisor a: y = a . x (the exact left-multiplication matrix of src/sedenion.mjs readerOf), h = relu(y), z = head(h). What of x lies
//                in the annihilator of a (the shadow, P x) never reaches the head.
//   the SEAM     (sel) a selective-classification loss on the same state (Geifman & El-Yaniv's SelectiveNet, per example): g = |lit|^2 / |x|^2 is the share of the state the reader can see, the answer's weight
//                is g, and loss = (1 - alpha) CE + alpha g CE / phi + lamC' g, with phi the running coverage (mean g) and lamC' = -2 lamC max(0, c0 - phi) the pressure that keeps the femto from refusing
//                everything. c0 is REGULATED, not hardcoded (the estate's reading of Gary W. Floyd's GEP: act on the gradient, otherwise coast): it follows the femto's own running accuracy, clamped
//                to [cLo, cHi], so a femto that is wrong more often refuses more, and it can neither freeze (never refuse) nor blow up (always refuse).
//   the ROLES    (packed) a sub-cube packs its leaves' latents by golden roles (src/sedenion.mjs goldenSlots / roleMap): leaf c is multiplied by the basis unit e_k(c), a signed permutation.
// Nothing here is chosen on test items.
import { quantize, pack, unpack, predict } from '../src/femto.mjs';
import { viewFeatures } from '../src/featurize.mjs';
import { readerOf, goldenSlots, roleMap, inspect8, pack8, DEFAULT_A, H8 } from '../src/sedenion.mjs';
import { rng } from './cube-lib.mjs';
import { CUBE_EDGES } from './cube-lib.mjs';

export const leavesOf = (spec) => spec.flatMap((v, j) => (v.leaves ? v.leaves.map((l, q) => ({ ...l, vertex: j, sub: q })) : [{ view: v.view, D: v.D, vertex: j, sub: -1 }]));
/** prepSed(texts, spec) → per leaf { flat, off }: the active buckets of example i are flat[off[i] .. off[i + 1]) (one typed array per leaf, not one per example: the training set is hundreds of thousands of records) */
export const prepSed = (texts, spec) => leavesOf(spec).map((l) => {
  const off = new Int32Array(texts.length + 1), chunks = []; let total = 0;
  texts.forEach((t, i) => { const f = viewFeatures(l.view, t, l.D); chunks.push(f); off[i] = total; total += f.length; });
  off[texts.length] = total;
  const flat = new Int32Array(total); let p = 0;
  for (const f of chunks) for (const v of f) flat[p++] = v;
  return { flat, off };
});

/** trainSed({ spec, K, idx, targets, a, packed, reader, sel, lamV, lamA, epochs, lr, seed }) → { W1[], b1[], W2, b2, stats } (float), leaves in leavesOf order */
export function trainSed({ spec, K, idx, targets, a = DEFAULT_A, packed = false, reader = true, sel = null, lamV = 0.5, lamA = 0.03, epochs = 8, lr = 0.04, seed = 41, clip1 = 3, clip2 = 4, log = null }) {
  const H = H8, L = leavesOf(spec), NL = L.length, V = spec.length, N = targets.length, r = rng(seed), u = () => r() * 2 - 1;
  const R = readerOf(a), Pf = R.P.num.map((row) => Float64Array.from(row, (v) => v / R.P.den));
  const rows = R.M.map((row) => { const js = [], cs = []; row.forEach((c, j) => { if (c !== 0) { js.push(j); cs.push(c); } }); return { js, cs }; });
  const W1 = L.map((l) => Float64Array.from({ length: l.D * H }, () => u() * 0.05)), b1 = L.map(() => new Float64Array(H));
  const G1 = L.map((l) => new Float64Array(l.D * H).fill(1e-8)), Gb1 = L.map(() => new Float64Array(H).fill(1e-8));
  const W2 = Float64Array.from({ length: K * H }, () => u() / Math.sqrt(H)), b2 = new Float64Array(K), G2 = new Float64Array(K * H).fill(1e-8), Gb2 = new Float64Array(K).fill(1e-8);
  const al = L.map(() => new Float64Array(H)), dal = L.map(() => new Float64Array(H)), va = Array.from({ length: V }, () => new Float64Array(H)), dva = Array.from({ length: V }, () => new Float64Array(H));
  const um = new Float64Array(H), dum = new Float64Array(H), y = new Float64Array(H), hh = new Float64Array(H), dh = new Float64Array(H), z = new Float64Array(K), p = new Float64Array(K), gW2 = new Float64Array(K * H), gb2 = new Float64Array(K), pr = new Float64Array(H), Px = new Float64Array(H), dxv = new Float64Array(H);
  const members = spec.map((_, j) => L.map((l, i) => (l.vertex === j ? i : -1)).filter((i) => i >= 0));
  const roles = spec.map((v, j) => (packed && v.leaves ? goldenSlots(members[j].length).map(roleMap) : null));
  const pairs = []; // JEPA predictor edges between vertex latents of the top cube
  if (lamA > 0 && V === 8) for (const [m, n] of CUBE_EDGES) pairs.push([m, n], [n, m]);
  const P = pairs.map(() => Float64Array.from({ length: H * H }, (_, q) => (q % (H + 1) === 0 ? 1 : 0))), GP = pairs.map(() => new Float64Array(H * H).fill(1e-8));
  const order = Array.from({ length: N }, (_, i) => i), clip = (v, c) => (v > c ? c : v < -c ? -c : v);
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
    gSum = 0; ceSum = 0; nSeen = 0;
    for (const oi of order) {
      const t = targets[oi];
      for (let l = 0; l < NL; l++) { const a_ = al[l], { flat, off } = idx[l]; for (let j = 0; j < H; j++) a_[j] = b1[l][j]; for (let kk = off[oi]; kk < off[oi + 1]; kk++) { const o = flat[kk] * H; for (let j = 0; j < H; j++) a_[j] += W1[l][o + j]; } dal[l].fill(0); }
      um.fill(0);
      for (let v = 0; v < V; v++) {
        const vv = va[v], ms = members[v], rl = roles[v]; vv.fill(0);
        for (let c = 0; c < ms.length; c++) { const src = al[ms[c]]; if (rl) { const { to, sg } = rl[c]; for (let j = 0; j < H; j++) vv[to[j]] += (sg[j] * src[j]) / ms.length; } else for (let j = 0; j < H; j++) vv[j] += src[j] / ms.length; }
        for (let j = 0; j < H; j++) um[j] += vv[j] / V;
        dva[v].fill(0);
      }
      gW2.fill(0); gb2.fill(0);
      // the seam: the share of the state the reader sees
      let n2 = 0, esh = 0;
      for (let q = 0; q < H; q++) { let s = 0; for (let j = 0; j < H; j++) s += Pf[q][j] * um[j]; Px[q] = s; n2 += um[q] * um[q]; esh += um[q] * s; }
      const g = 1 - esh / (n2 + (S ? S.eps : 1e-3));
      const c0 = S ? Math.min(S.cHi, Math.max(S.cLo, accEma)) : 0;
      const scaleMain = selOn ? 1 - S.alpha + (S.alpha * g) / Math.max(phi, 1e-3) : 1;
      const ce = decode(um, t, scaleMain);
      let top = 0, tt = 0; for (let k = 1; k < K; k++) { if (p[k] > p[top]) top = k; if (t[k] > t[tt]) tt = k; } // the answer and the target's label (p is read before the vertex decodes overwrite it)
      for (let j = 0; j < H; j++) dum[j] = dxv[j];
      if (selOn) { // d(selective terms)/dx through g: coefficient on dg/dx
        const Rhat = denR > 1e-9 ? numR / denR : ce, gc = Math.min(0.98, Math.max(0.02, g)), cT = S.soft ? t[top] : top === tt ? 1 : 0, bce = S.lamB * (-cT / gc + (1 - cT) / (1 - gc)); // the doubt channel regressed on the femto's own correctness: the target's mass on the femto's answer (soft: hard label and teacher together), or 1 / 0 for right / wrong (stop-gradient)
        const coef = (S.alpha * (ce - Rhat)) / Math.max(phi, 1e-3) - 2 * S.lamC * Math.max(0, c0 - phi) + bce, den = n2 + S.eps;
        for (let j = 0; j < H; j++) dum[j] += coef * (-(2 * Px[j]) / den + (2 * esh * um[j]) / (den * den));
      }
      accEma = 0.999 * accEma + 0.001 * (top === tt ? 1 : 0);
      phi = 0.999 * phi + 0.001 * g; numR = 0.999 * numR + 0.001 * g * ce; denR = 0.999 * denR + 0.001 * g; gSum += g; ceSum += ce; nSeen++;
      for (let v = 0; v < V; v++) for (let j = 0; j < H; j++) dva[v][j] += dum[j] / V;
      if (lamV > 0) for (let v = 0; v < V; v++) {
        decode(va[v], t, lamV); for (let j = 0; j < H; j++) dva[v][j] += dxv[j];
        if (selOn && S.lamBV > 0) { // every vertex carries its own doubt: its lit share regressed on whether ITS answer is right, so the doubt of the mean state is an average of doubts that each learned from a different reading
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
        const ms = members[v], rl = roles[v];
        for (let c = 0; c < ms.length; c++) { const d = dal[ms[c]]; if (rl) { const { to, sg } = rl[c]; for (let j = 0; j < H; j++) d[j] += (sg[j] * dva[v][to[j]]) / ms.length; } else for (let j = 0; j < H; j++) d[j] += dva[v][j] / ms.length; }
      }
      for (let q = 0; q < K * H; q++) { const gq = gW2[q] + 2e-6 * W2[q]; G2[q] += gq * gq; W2[q] = clip(W2[q] - (lr * gq) / Math.sqrt(G2[q]), clip2); }
      for (let k = 0; k < K; k++) { Gb2[k] += gb2[k] * gb2[k]; b2[k] = clip(b2[k] - (lr * gb2[k]) / Math.sqrt(Gb2[k]), clip2); }
      for (let l = 0; l < NL; l++) {
        const d = dal[l];
        for (let kk = idx[l].off[oi]; kk < idx[l].off[oi + 1]; kk++) { const o = idx[l].flat[kk] * H; for (let j = 0; j < H; j++) { const gq = d[j] + 2e-6 * W1[l][o + j], q = o + j; G1[l][q] += gq * gq; W1[l][q] = clip(W1[l][q] - (lr * gq) / Math.sqrt(G1[l][q]), clip1); } }
        for (let j = 0; j < H; j++) { Gb1[l][j] += d[j] * d[j]; b1[l][j] = clip(b1[l][j] - (lr * d[j]) / Math.sqrt(Gb1[l][j]), clip1); }
      }
    }
    if (log) log({ epoch: ep, selOn, coverage: +(gSum / nSeen).toFixed(4), phi: +phi.toFixed(4), c0: S ? +Math.min(S.cHi, Math.max(S.cLo, accEma)).toFixed(4) : null, acc: +accEma.toFixed(4), ce: +(ceSum / nSeen).toFixed(4) });
  }
  return { W1, b1, W2, b2, stats: { phi, accEma } };
}

const q8 = (arrs) => { let mx = 0; for (const x of arrs) for (const v of x) mx = Math.max(mx, Math.abs(v)); const s = mx === 0 ? 1 : mx / 127; return { s: Math.fround(s), q: arrs.map((x) => Int8Array.from(x, (v) => Math.round(v / s))) }; };
/** sedModel({ spec, K, params, mode, topo, beta, gamma, coast, a, S, seam, packed, tol }) → an FMT8 model */
export function sedModel({ spec, K, params, mode = 1, topo = 1, beta = 4, gamma = 2, coast = 0.05, a = DEFAULT_A, S = 32, seam = 0, packed = 0, tol = 0 }) {
  const L = leavesOf(spec);
  const leaf = (i) => { const { s, q } = q8([params.W1[i], params.b1[i]]); return { view: L[i].view, D: L[i].D, s1: s, b1: q[1], w1: q[0] }; };
  let i = 0;
  const nodes = spec.map((v) => (v.leaves ? { nodes: v.leaves.map(() => leaf(i++)) } : leaf(i++)));
  return { sed: 1, mode, K, H: H8, topo, beta, gamma, coast, S, seam, packed, tol, a: Int8Array.from(a), nodes, head: quantize(params.W2, params.b2, K, H8) };
}

/** auc(scores, wrong) → P(score of a wrong decision > score of a right one), ties half; NaN when one side is empty */
export function auc(scores, wrong) {
  const right = [], bad = [];
  scores.forEach((s, i) => (wrong[i] ? bad : right).push(s));
  if (!right.length || !bad.length) return NaN;
  let win = 0;
  for (const w of bad) for (const x of right) win += w > x ? 1 : w === x ? 0.5 : 0;
  return win / (right.length * bad.length);
}

/** records(model, rows, CLS) → one record per row: { label, top, hit, share (the lit share of the state), lit2, shadow2, p, h (entropy of the answer) } — the femto's own words, before any tolerance */
export function records(model, rows, CLS) {
  return rows.map((r) => {
    const o = inspect8(model, r.text), hit = CLS[o.top] === r.label, h = -o.probs.reduce((a, x) => a + (x > 0 ? x * Math.log(x) : 0), 0) / Math.log(o.probs.length);
    return { label: r.label, guess: CLS[o.top], hit, share: o.lit2 / (o.lit2 + o.shadow2 + 1e-12), lit2: o.lit2, shadow2: o.shadow2, p: o.p, h };
  });
}
/** at(recs, rho, CLS) → the femto at tolerance rho (refuses when its lit share <= rho): refused share, accuracy of the answered, whole-sheet accuracy of the guesses, and per class [right, refused, wrong-answered, n] + the AUCs of |shadow|^2 and of the doubt share against the femto's errors */
export function at(recs, rho, CLS) {
  const per = Object.fromEntries(CLS.map((k) => [k, [0, 0, 0, 0]]));
  let ans = 0, ansRight = 0, right = 0;
  for (const r of recs) {
    const c = per[r.label]; c[3]++;
    if (r.hit) right++;
    if (r.share <= rho) c[1]++; else { ans++; if (r.hit) { ansRight++; c[0]++; } else c[2]++; }
  }
  const n = recs.length, byH = [...recs].sort((a, b) => b.h - a.h), kept = byH.slice(n - ans); // the comparator: refuse the same number of decisions by the highest entropy of the answer
  return { rho, n, entropyAccAnswered: ans ? +(kept.filter((r) => r.hit).length / ans).toFixed(4) : null, refusedShare: +((n - ans) / n).toFixed(4), accAnswered: ans ? +(ansRight / ans).toFixed(4) : null, answeredRight: ansRight, accGuess: +(right / n).toFixed(4), perClass: per, aucShadow: +auc(recs.map((r) => r.shadow2), recs.map((r) => !r.hit)).toFixed(4), aucDoubt: +auc(recs.map((r) => 1 - r.share), recs.map((r) => !r.hit)).toFixed(4), aucEntropy: +auc(recs.map((r) => r.h), recs.map((r) => !r.hit)).toFixed(4) };
}
export const BUDGET = 0.515; // round 10's coordinator handed over 51.5 % of the 800 commit validation decisions (out/coordinator.json of round 10): the seam gets the same budget
/** chooseTol(recs, CLS, budget) → tol (0..65536): the largest multiple of 1/256, as tol / 65536, at which the femto refuses at most `budget` of the validation records */
export const chooseTol = (recs, CLS, budget = BUDGET) => { let best = 0; for (let j = 1; j <= 256; j++) if (at(recs, j / 256, CLS).refusedShare <= budget) best = j; return Math.floor((best / 256) * 65536); };
export { pack, unpack, predict, pack8 };
