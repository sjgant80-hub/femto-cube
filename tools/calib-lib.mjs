// calib-lib.mjs — ROUND 13. The class prior of a trained classifier, and what it takes to match it to the sheet it is scored on.
//   A femto trained on rows whose classes are not equally common (round 10's "class-balanced" training rows hold fix 22 %, perf 3.8 %) answers the common classes too often when it is scored on a sheet whose classes are equally common
//   (the validation and every sealed sheet: 12.5 % a class). The cure is a shift of the K class logits. It has three forms, all of them eight numbers that live in the head's bias and change no file format:
//     priorOffsets(prior)   ZERO-PARAMETER: d_k = -log(K * prior_k), from the prior the targets carried. No validation item is read.
//     fitOffsets(rows)      FITTED: the d that minimizes the class-balanced cross entropy of softmax(z + d) on labelled decisions (convex: Newton with a ridge). What the doubt head and the tolerance already do on the 800 validation decisions.
//     cvFit(rows, folds)    the honest read of the fitted form: fit on the repositories outside a fold, score the fold.
//   Pure and total in its inputs; reads no file.
export const sum = (a) => a.reduce((s, v) => s + v, 0);

/** priorOffsets(prior) → d (K numbers): the logit shift that turns a model trained on `prior` into one for the uniform prior. `prior` need not sum to one. */
export function priorOffsets(prior) {
  const K = prior.length, s = sum(prior);
  return prior.map((p) => -Math.log((K * Math.max(p, 1e-12)) / s));
}

/** meanTargets(targets, K) → the class prior the targets carry: the mean over the rows of the K-vector each row is trained toward */
export function meanTargets(targets, K) {
  const m = new Float64Array(K); for (const t of targets) for (let k = 0; k < K; k++) m[k] += t[k];
  const s = sum(m); return Array.from(m, (v) => v / s);
}

/** the decisions, as { z: [K log-probabilities or logits], y: class index, repo } → the class of the best z + d */
export const best = (z, d) => { let b = 0, bv = -Infinity; for (let k = 0; k < z.length; k++) { const v = z[k] + d[k]; if (v > bv) { bv = v; b = k; } } return b; };

/** accuracy(rows, d) → { acc, macro, perClass }: overall accuracy, the mean of the per-class recalls, and each class's recall */
export function accuracy(rows, d) {
  const K = rows[0].z.length, hit = new Array(K).fill(0), n = new Array(K).fill(0); let all = 0;
  for (const r of rows) { n[r.y]++; if (best(r.z, d) === r.y) { hit[r.y]++; all++; } }
  const perClass = hit.map((h, k) => (n[k] ? h / n[k] : 0)), seen = n.filter((v) => v > 0).length;
  return { acc: all / rows.length, macro: sum(perClass) / (seen || 1), perClass };
}

/** fitOffsets(rows, { ridge, iters }) → d: minimizes sum_i w_i * CE(softmax(z_i + d), y_i) + ridge * |d|^2 with w_i = 1 / (count of class y_i), the class-balanced loss. Newton's method on a convex problem of K numbers. */
export function fitOffsets(rows, { ridge = 1e-3, iters = 40 } = {}) {
  const K = rows[0].z.length, cnt = new Array(K).fill(0); for (const r of rows) cnt[r.y]++;
  const w = rows.map((r) => 1 / cnt[r.y]), W = sum(w), d = new Array(K).fill(0);
  for (let it = 0; it < iters; it++) {
    const g = new Array(K).fill(0), H = Array.from({ length: K }, () => new Array(K).fill(0));
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i], wi = w[i] / W, e = r.z.map((z, k) => z + d[k]), m = Math.max(...e), ex = e.map((v) => Math.exp(v - m)), t = sum(ex), p = ex.map((v) => v / t);
      for (let k = 0; k < K; k++) { g[k] += wi * (p[k] - (k === r.y ? 1 : 0)); for (let j = 0; j < K; j++) H[k][j] += wi * ((k === j ? p[k] : 0) - p[k] * p[j]); }
    }
    for (let k = 0; k < K; k++) { g[k] += 2 * ridge * d[k]; H[k][k] += 2 * ridge; }
    const step = solve(H, g); let mx = 0; for (let k = 0; k < K; k++) { d[k] -= step[k]; mx = Math.max(mx, Math.abs(step[k])); }
    if (mx < 1e-7) break;
  }
  const m0 = d.reduce((s, v) => s + v, 0) / K; return d.map((v) => v - m0); // only differences between classes matter: centre them
}

// Gaussian elimination with partial pivoting on a small dense system (a copy: the inputs are not touched)
function solve(A0, b0) {
  const n = b0.length, A = A0.map((r, i) => [...r, b0[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]];
    const piv = A[c][c] || 1e-12;
    for (let r = c + 1; r < n; r++) { const f = A[r][c] / piv; for (let k = c; k <= n; k++) A[r][k] -= f * A[c][k]; }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) { let s = A[r][n]; for (let k = r + 1; k < n; k++) s -= A[r][k] * x[k]; x[r] = s / (A[r][r] || 1e-12); }
  return x;
}

/** cvFit(rows, folds, seed) → { acc, macro }: fit the offsets on the repositories outside each fold (whole repositories, so a repository is never both fitted on and scored), score the fold; the mean over the folds. rows carry .repo */
export function cvFit(rows, folds = 4, opts = {}) {
  const repos = [...new Set(rows.map((r) => r.repo))].sort(), fold = new Map(repos.map((rp, i) => [rp, i % folds]));
  let hit = 0, n = 0; const perClassHit = new Array(rows[0].z.length).fill(0), perClassN = new Array(rows[0].z.length).fill(0);
  for (let f = 0; f < folds; f++) {
    const tr = rows.filter((r) => fold.get(r.repo) !== f), te = rows.filter((r) => fold.get(r.repo) === f);
    if (!te.length || !tr.length) continue;
    const d = fitOffsets(tr, opts);
    for (const r of te) { perClassN[r.y]++; n++; if (best(r.z, d) === r.y) { hit++; perClassHit[r.y]++; } }
  }
  const pc = perClassHit.map((h, k) => (perClassN[k] ? h / perClassN[k] : 0));
  return { acc: hit / n, macro: sum(pc) / (perClassN.filter((v) => v > 0).length || 1), perClass: pc };
}
