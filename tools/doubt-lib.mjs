// doubt-lib.mjs — ROUND 12. Fits the DOUBT HEAD of a sedenion femto (src/sedenion.mjs): a logistic regression of "the femto's answer is wrong" on the nine statistics of its forward pass (inspect8(m, text, { feats: true }).feats): seven the answer's own softmax does not read, then the answer's own top
// probability and entropy; and a bias for each class it can answer. It is fitted on records the femto never trained on (the validation repositories: 40 repositories in no training set), so what it learns is how the femto errs on a repository it has not seen, not how it fits the ones it has.
// Ridge penalty fixed (L2 = 1 on standardised statistics), Newton's method, no tuning on any test item. The stored weights are float32 of the raw statistics: w_raw = w / sd, b_raw = b - sum(w mean / sd).
import { auc } from './sed-lib.mjs';
const sigmoid = (z) => 1 / (1 + Math.exp(-z));
/** logistic(X, y, l2) → [w..., b] on the rows X (arrays of d numbers), y in {0, 1}. Newton / IRLS with a ridge on w (not on b) */
export function logistic(X, y, l2 = 1, iters = 60) {
  const n = X.length, d = X[0].length, w = new Array(d + 1).fill(0);
  for (let it = 0; it < iters; it++) {
    const g = new Array(d + 1).fill(0), H = Array.from({ length: d + 1 }, () => new Array(d + 1).fill(0));
    for (let i = 0; i < n; i++) {
      let z = w[d]; for (let j = 0; j < d; j++) z += w[j] * X[i][j];
      const p = sigmoid(z), r = p - y[i], q = Math.max(p * (1 - p), 1e-6), xi = [...X[i], 1];
      for (let a = 0; a <= d; a++) { g[a] += r * xi[a]; for (let b = 0; b <= d; b++) H[a][b] += q * xi[a] * xi[b]; }
    }
    for (let j = 0; j < d; j++) { g[j] += l2 * w[j]; H[j][j] += l2; }
    H[d][d] += 1e-9;
    const step = solve(H, g); let big = 0; for (let a = 0; a <= d; a++) { w[a] -= step[a]; big = Math.max(big, Math.abs(step[a])); }
    if (big < 1e-9) break;
  }
  return w;
}
function solve(A, b) { // Gauss-Jordan with partial pivoting; A is symmetric positive definite here
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    const d = M[c][c] || 1e-12; for (let k = c; k <= n; k++) M[c][k] /= d;
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c]; if (f !== 0) for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  return M.map((r) => r[n]);
}
const stats = (X) => { const d = X[0].length, mu = new Array(d).fill(0), sd = new Array(d).fill(0); for (const x of X) x.forEach((v, j) => { mu[j] += v / X.length; }); for (const x of X) x.forEach((v, j) => { sd[j] += (v - mu[j]) ** 2 / X.length; }); return { mu, sd: sd.map((v) => Math.sqrt(v) || 1) }; };
/** fitDoubt(rows, { l2, K, classBias }) → { b, w (float32, the statistics), c (float32, a bias for each of the K classes), auc (in sample), cv (5-fold by repository AUC), n }. rows: [{ feats, top, wrong, repo }].
 *  The design is the statistics and, with classBias, a one-hot of the answered class: how often an answer of that class is wrong is something the answer's own probability does not say. */
export function fitDoubt(rows, { l2 = 1, K = 8, classBias = true } = {}) {
  const d0 = rows[0].feats.length, design = (r) => (classBias ? [...r.feats, ...Array.from({ length: K }, (_, k) => (r.top === k ? 1 : 0))] : r.feats);
  const fit = (rs) => {
    const { mu, sd } = stats(rs.map(design)), Z = rs.map((r) => design(r).map((v, j) => (v - mu[j]) / sd[j])), w = logistic(Z, rs.map((r) => (r.wrong ? 1 : 0)), l2), d = mu.length, raw = w.slice(0, d).map((v, j) => v / sd[j]);
    return { w: raw.slice(0, d0), c: classBias ? raw.slice(d0) : new Array(K).fill(0), b: w[d] - raw.reduce((s2, v, j) => s2 + v * mu[j], 0) };
  };
  const score = (h, r) => r.feats.reduce((s2, v, j) => s2 + h.w[j] * v, h.b + h.c[r.top]), repos = [...new Set(rows.map((r) => r.repo))].sort(), fold = new Map(repos.map((r, i) => [r, i % 5])), cvScores = new Array(rows.length);
  for (let k = 0; k < 5; k++) { const tr = rows.filter((r) => fold.get(r.repo) !== k), h = fit(tr); rows.forEach((r, i) => { if (fold.get(r.repo) === k) cvScores[i] = score(h, r); }); }
  const h = fit(rows), w = Float32Array.from(h.w, Math.fround), c = Float32Array.from(h.c, Math.fround), b = Math.fround(h.b), s2 = rows.map((r) => score({ w, c, b }, r));
  return { b, w, c, auc: auc(s2, rows.map((r) => r.wrong)), cv: auc(cvScores, rows.map((r) => r.wrong)), n: rows.length };
}
