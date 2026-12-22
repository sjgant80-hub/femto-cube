// THE CUT-AND-PROJECT QUASICRYSTAL — the phi primitive.
//
// PORTED, not reinvented: "The Fourth Number.html" winds a thread on a closed surface at theta = t, phi = t*GOLD
// (mod 2pi) with GOLD = 1.61803398875. That thread is a straight line of golden slope on the square R^2/(2piZ)^2;
// lift it to the plane and it is the line the lattice Z^2 is projected along. Cut-and-project (LIGHT/Konomi
// framing: a projection that COMPRESSES a rank-2 lattice into a 1-D set that still remembers every point):
// keep the lattice points inside a strip around the line, project them onto the line.
// Everything exact where it can be: floor(n*phi) is integer arithmetic, the geometric projection is cross-checked
// against it, and no clock or Math.random is used anywhere.

export const PHI = (1 + Math.sqrt(5)) / 2;
export const GOLD_HTML = 1.61803398875;          // the constant in The Fourth Number.html, verbatim
const TAU = 2 * Math.PI;
export const MAX_LEN = 200000, MAX_X = 20000, MAX_STEPS = 100000;   // work bounds: a kernel that cannot be talked into a runaway loop

// the thread of The Fourth Number: (theta, phi) at winding parameter t   [html: theta=t%(2pi); phi=(t*GOLD)%(2pi)]
export function winding(t, gold) {
  const g = typeof gold === 'number' && Number.isFinite(gold) ? gold : GOLD_HTML;
  if (typeof t !== 'number' || !Number.isFinite(t)) return null;
  return { theta: ((t % TAU) + TAU) % TAU, phi: (((t * g) % TAU) + TAU) % TAU };
}

export function isqrt(m) {
  if (!Number.isSafeInteger(m) || m < 0) return null;
  let r = Math.floor(Math.sqrt(m));
  while (r * r > m) r--;
  while ((r + 1) * (r + 1) <= m) r++;
  return r;
}

// floor(n*phi), exactly, with integers only: (n + floor(n*sqrt5)) / 2
export function phiFloor(n) {
  if (!Number.isInteger(n) || n < 0 || n > 20000000) return null;
  return Math.floor((n + isqrt(5 * n * n)) / 2);
}

// the Fibonacci (Sturmian) word: w_j = floor((j+1)/phi) - floor(j/phi) = phiFloor(j+1) - phiFloor(j) - 1
export function fibWord(len) {
  if (!Number.isInteger(len) || len < 1 || len > MAX_LEN) return null;
  const w = new Array(len);
  let prev = 0;
  for (let j = 0; j < len; j++) { const nx = phiFloor(j + 1); w[j] = nx - prev - 1; prev = nx; }
  return w;
}

// a RATIONAL-slope word of period `den` (the periodic control): w_j = floor((j+1) num/den) - floor(j num/den)
export function rationalWord(len, num, den) {
  if (!Number.isInteger(len) || len < 1 || len > MAX_LEN || !Number.isInteger(num) || !Number.isInteger(den) || den < 1 || num < 0) return null;
  const w = new Array(len);
  for (let j = 0; j < len; j++) w[j] = Math.floor(((j + 1) * num) / den) - Math.floor((j * num) / den);
  return w;
}

// positions of the chain: gap 1 for letter 0, gap phi (= 1 + 1/phi) for letter 1
export function chain(word) {
  if (!Array.isArray(word) || word.some((v) => v !== 0 && v !== 1)) return null;
  const x = [0];
  for (const w of word) x.push(x[x.length - 1] + 1 + w / PHI);
  return x;
}

// mean spacing / density of the infinite chain: 1 + 1/phi^2
export const SPACING = 1 + 1 / (PHI * PHI);
export const RHO = 1 / SPACING;

// ── CUT AND PROJECT, geometrically: project Z^2 through a strip, along the golden line ─────────────────
// line direction e = (cos t, sin t) with tan t = 1/phi; internal axis (-sin t, cos t); strip = internal
// coordinate in [0, cos t + sin t) (the projection of the unit square). Returns sorted points on the line <= X.
export function cutProject(X) {
  if (typeof X !== 'number' || !Number.isFinite(X) || X < 1 || X > MAX_X) return null;
  const t = Math.atan(1 / PHI), c = Math.cos(t), s = Math.sin(t), w = c + s;
  const pts = [];
  for (let m = 0; m <= Math.ceil(X) + 3; m++) {
    const n0 = Math.floor(m / PHI) - 1;
    for (let n = n0; n <= n0 + 4; n++) {
      const perp = -m * s + n * c;
      const par = m * c + n * s;
      if (perp >= 0 && perp < w && par <= X) pts.push(par);
    }
  }
  return pts.sort((a, b) => a - b);
}

// the gap sequence of a point set as a two-letter word (0 = short gap, 1 = long gap), null if not two-valued
export function gapWord(points) {
  if (!Array.isArray(points) || points.length < 3 || points.some((p) => typeof p !== 'number')) return null;
  const g = [];
  for (let i = 1; i < points.length; i++) g.push(points[i] - points[i - 1]);
  let lo = g[0], hi = g[0];
  for (const v of g) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const mid = (lo + hi) / 2;
  if (hi - lo < 1e-9) return g.map(() => 0);
  const word = g.map((v) => (v > mid ? 1 : 0));
  const tol = 1e-6;
  return g.every((v) => Math.abs(v - lo) < tol || Math.abs(v - hi) < tol) ? word : null;
}

// ── aperiodicity ──────────────────────────────────────────────────────────────────────────────────────
export function factors(word, L) {
  if (!Array.isArray(word) || !Number.isInteger(L) || L < 1 || L > word.length) return null;
  const set = new Set();
  for (let i = 0; i + L <= word.length; i++) set.add(word.slice(i, i + L).join(''));
  return set;
}

// factor complexity p(L): a Sturmian (golden) word has exactly L+1; any periodic word is bounded by its period
export function complexity(word, maxL) {
  if (!Array.isArray(word) || !Number.isInteger(maxL) || maxL < 1 || maxL > word.length) return null;
  const out = [];
  for (let L = 1; L <= maxL; L++) out.push(factors(word, L).size);
  return out;
}

export function languageEqual(a, b, maxL) {
  for (let L = 1; L <= maxL; L++) {
    const fa = factors(a, L), fb = factors(b, L);
    if (fa === null || fb === null || fa.size !== fb.size) return false;
    for (const f of fa) if (!fb.has(f)) return false;
  }
  return true;
}

// fraction of positions where the word disagrees with itself shifted by p (0 => p is an exact period)
export function mismatch(word, p) {
  if (!Array.isArray(word) || !Number.isInteger(p) || p < 1 || p >= word.length) return null;
  let bad = 0;
  for (let i = 0; i + p < word.length; i++) if (word[i] !== word[i + p]) bad++;
  return bad / (word.length - p);
}

// the best candidate translation period p <= pmax: smallest mismatch. exact period <=> mismatch 0.
export function bestPeriod(word, pmax) {
  if (!Array.isArray(word) || !Number.isInteger(pmax) || pmax < 1 || pmax >= word.length) return null;
  let best = { p: 1, frac: 2 };
  for (let p = 1; p <= pmax; p++) { const f = mismatch(word, p); if (f < best.frac) best = { p, frac: f }; }
  return best;
}

// ── the Fourier spectrum: structure factor S(k) = |sum_j exp(i k x_j)|^2 / N ───────────────────────────
export function structure(xs, k) {
  if (!Array.isArray(xs) || xs.length < 1 || typeof k !== 'number' || !Number.isFinite(k)) return null;
  let c = 0, s = 0;
  for (const x of xs) { c += Math.cos(k * x); s += Math.sin(k * x); }
  return (c * c + s * s) / xs.length;
}

export function scan(xs, k0, k1, dk) {
  if (!Array.isArray(xs) || !(dk > 0) || !(k1 > k0) || (k1 - k0) / dk > MAX_STEPS) return null;
  const out = [];
  for (let k = k0; k <= k1; k += dk) out.push({ k, S: structure(xs, k) });
  return out;
}

// local maxima of a scan above `min`
export function peaks(sp, min) {
  if (!Array.isArray(sp)) return null;
  const out = [];
  for (let i = 1; i + 1 < sp.length; i++) if (sp[i].S > min && sp[i].S >= sp[i - 1].S && sp[i].S > sp[i + 1].S) out.push(sp[i]);
  return out;
}

// predicted Bragg wavevectors of the golden chain: k = 2 pi rho (m + n phi)
export function braggK(m, n) { return TAU * RHO * (m + n * PHI); }

// nearest module point 2 pi rho (m + n phi), |m|,|n| <= H, to a wavevector k
export function nearestModule(k, H) {
  if (typeof k !== 'number' || !Number.isFinite(k) || !Number.isInteger(H) || H < 0 || H > 50) return null;
  let best = null;
  for (let m = 0 - H; m <= H; m++) for (let n = 0 - H; n <= H; n++) {
    const e = Math.abs(k - braggK(m, n));
    if (best === null || e < best.err) best = { m, n, err: e };
  }
  return best;
}

// ── low discrepancy: the golden winding vs an RNG ─────────────────────────────────────────────────────
// exact 1-D star discrepancy:  D*_N = 1/(2N) + max_i | x_(i) - (2i-1)/(2N) |
export function starDisc(xs) {
  if (!Array.isArray(xs) || xs.length < 1 || xs.some((v) => typeof v !== 'number' || !(v >= 0 && v <= 1))) return null;
  const s = xs.slice().sort((a, b) => a - b), N = s.length;
  let m = 0;
  for (let i = 0; i < N; i++) m = Math.max(m, Math.abs(s[i] - (2 * i + 1) / (2 * N)));
  return 1 / (2 * N) + m;
}

// {n*phi} for n = 1..N, exact fractional part from the integer floor
export function goldenPoints(N) {
  if (!Number.isInteger(N) || N < 1 || N > MAX_LEN) return null;
  const out = [];
  for (let n = 1; n <= N; n++) out.push(n * PHI - phiFloor(n));
  return out;
}

// the winding thread sampled at t = 1, 2, ..., N, scaled to the unit square (wrapped)
export function windingPoints(N, gold) {
  if (!Number.isInteger(N) || N < 1 || N > 200000) return null;
  const out = [];
  for (let n = 1; n <= N; n++) { const w = winding(n, gold); out.push([w.theta / TAU, w.phi / TAU]); }
  return out;
}

// lower bound on the 2-D star discrepancy from anchored boxes on a G x G grid of corners
export function disc2(pts, G) {
  if (!Array.isArray(pts) || pts.length < 1 || !Number.isInteger(G) || G < 2 || G > 256) return null;
  let d = 0;
  for (let i = 1; i <= G; i++) for (let j = 1; j <= G; j++) {
    const a = i / G, b = j / G;
    let c = 0;
    for (const p of pts) if (p[0] < a && p[1] < b) c++;
    d = Math.max(d, Math.abs(c / pts.length - a * b));
  }
  return d;
}
