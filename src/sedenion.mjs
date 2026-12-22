// sedenion.mjs — ROUND 11. FMT8, the SEDENION femto: the commit femto's 16-D hidden state is a point of the sixteen-dimensional number system (the fifth number of the Cayley-Dickson tower,
// the first rung with zero-divisors) and the answer is READ by a fixed zero-divisor a, so the algebra itself decides when the femto has nothing to say. The algebra is not rewritten here: it is
// fifth-number's gated kernels, vendored byte for byte (vendor/fifth-number): cd.mjs the tower, zerodiv.mjs + seam.mjs the annihilator and its exact projector, value.mjs the lit / shadow Value,
// quasi.mjs the golden cut-and-project. Thomas Frumkin's Konomi cube is the topology (eight vertices, a vertex that is itself a cube, one shared head); the entropy-surface (GEP) combine is the
// estate's reading of Gary W. Floyd's Guided Entropy Principle, unchanged from FMT7. Pure and total: never throws; a broken model or a text that is not a string answers null.
//   state    x  the combine of the vertices' latents (16 numbers, the same combine as FMT7); X = round(S x) is the exact INTEGER sedenion the algebra works on.
//   reader   y  = a . X, the sedenion product (cd.mul, exact integer arithmetic); the head reads relu(y / S). Whatever of X lies in the annihilator of a (a . X = 0) is invisible to the head.
//   lit      the part of X the reader sees, (I - P) X; shadow = P X the part it cannot see (seam.mjs, an exact rational projector, P^2 = P). |lit|^2 is the answer's weight, |shadow|^2 the doubt.
//   seam     the femto REFUSES (no class: predict is null) when a . X = 0 within the file's tolerance: the share of the state the reader can see is at most tol / 65536, |lit|^2 / (|lit|^2 + |shadow|^2) <= tol / 65536.
//            An exact comparison of integers (seam.mjs split), decided, never a probability; tol = 0 refuses exactly the states with a . X = 0.
//   packed   a vertex that is a cube packs its leaves' latents by golden ROLES: leaf c is multiplied by the basis unit e_k(c) of the sedenions (a signed permutation, an isometry), with k(c) the
//            golden-sequence slot {(c+1) phi} (quasi.mjs goldenPoints, a Fibonacci-word sign), moved on to the next free slot: 15 slots, so up to 15 leaves never share one.
//   ROUND 12 (the byte-cheap leaf; every round-11 file still reads, byte for byte):
//   leaf dim   a leaf may hold h < 16 numbers a bucket (an octonion for h = 8, a quaternion for h = 4): its latent is the first h coordinates of the 16-D state, the rest zero (the Cayley-Dickson embedding).
//   lift       (flag) every vertex of the top cube takes a golden ROLE too, so the leaves' h-dimensional latents land in different places of the sixteen (an octonion in the lower half, another carried by e_8..e_15 to
//              the upper half) and the reader a . X, which couples the two halves, mixes them: a sedenion leaf then costs h numbers a bucket, what a round-10 leaf costs at h = 8.
//   coded      (flag) everything after the 34-byte header is one LIGHT stream (vendor/light, Thomas Frumkin's lossless codec, integer only, the same bits in Node and in a browser): the leaves hold weights on a coarse
//              grid (a few levels), which LIGHT stores in a fraction of the bytes of an int8 array. The model in memory is the same int8 model; only the file is smaller.
//   doubt      (flag) a stored head over nine statistics of the forward pass: the answer's own top probability and entropy, and seven the answer's softmax does not read: the share of the state in the shadow, the mutual
//              information between the eight vertices' answers, their dissent, the mean entropy and mean top probability of the vertices on their own, and the spread of the vertex states around the state in the lit and in the
//              shadow subspaces, and a bias for each class the femto can answer (c: how often its answer of that class is wrong). doubt = b + c[top] + w . f (higher = more likely wrong); it ranks, it never refuses:
//              the seam alone refuses, and the seam is exact.
// Layout: "FMT8", mode u8 (0 MEAN, 1 GEP), K u8, h u8 (the leaf dimension, 16 in round 11), topo u8, beta u8 (x1/8), gamma u8 (x1/8), coast u8 (percent), M u8, S u8 (state scale), flags u8 (bit 0 seam, bit 1 packed,
// bit 2 lift, bit 3 coded, bit 4 doubt), tol u32 LE (0 to 65536), a int8 x 16, then (as one LIGHT stream when coded) M vertices, each: Q u8 (0 = one leaf follows; Q > 0 = a sub-cube of Q leaves follows); a leaf = view u8,
// D u16 LE, s1 f32, b1 int8 x h, w1 int8 x D*h; then len u32 LE and the head (FMT1 bytes, K labels over D = 16); then, with the doubt flag, n u8 (= 9), b f32, w f32 x 9, c f32 x K.
import * as cd from '../vendor/fifth-number/src/cd.mjs';
import { basisTable, annihilator } from '../vendor/fifth-number/src/zerodiv.mjs';
import { shadowProjector, split, toValue } from '../vendor/fifth-number/src/seam.mjs';
import { goldenPoints, fibWord } from '../vendor/fifth-number/src/quasi.mjs';
import * as light from '../vendor/light/codec.mjs';
import { viewFeatures, N_VIEWS } from './featurize.mjs';

export const MAGIC8 = Object.freeze([0x46, 0x4d, 0x54, 0x38]); // "FMT8"
export const H8 = 16;
export const HEADER8 = 34;
export const DOUBT_N = 9; // the statistics the doubt head reads: seven the softmax does not read, then the answer's top probability and its entropy
export const BODYMAX = 1 << 20; // a model body is a few tens of kilobytes: a LIGHT stream that claims more than 1 MiB is refused, whatever its length field says
export const DEFAULT_A = Object.freeze([0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0]); // e1 + e10, a zero-divisor of the standard sedenions: its annihilator is the span of e7+e12, e13-e6, e5+e14, e15-e4
const NSLOT = 15; // the imaginary units e1..e15: the roles a packed sub-cube can give its leaves
export const MAXTEXT = 20000; // a record is a few kilobytes; characters past this are not read (the featurizer's n-grams of one absurdly long word would overflow the call stack)
const MAGIC1 = [0x46, 0x4d, 0x54, 0x31]; // "FMT1": the head
const finitePos = (x) => typeof x === 'number' && Number.isFinite(x) && x > 0;
const eighths = (x) => typeof x === 'number' && Number.isInteger(x * 8) && x >= 0 && x <= 255 / 8;
const soft = (z) => { const mx = Math.max(...z), e = z.map((v) => Math.exp(v - mx)), t = e.reduce((a, b) => a + b, 0); return e.map((v) => v / t); };
const entropyOf = (p) => -p.reduce((a, x) => a + (x > 0 ? x * Math.log(x) : 0), 0) / Math.log(p.length);
const relu = (a) => a.map((v) => Math.max(0, v));

// ---------------- the reader: a zero-divisor, its left-multiplication matrix and the exact projector onto its annihilator ----------------
let LAST = null; // the last reader read: a model has one reader and a page one model, so one is kept (memory stays bounded whatever a hostile file carries)
/** readerOf(a) → { a, M, P, rank } | null. a = 16 integers in [-127, 127]; refused unless it is a zero-divisor whose annihilator (1 to 6 dimensions) is verified. M[r][j] = (a . e_j)_r, so y = M X; P = { num, den } is the exact orthogonal projector onto the annihilator */
export function readerOf(a) {
  const v = Array.isArray(a) || a instanceof Int8Array ? Array.from(a) : null;
  if (v === null || v.length !== H8 || !v.every((c) => Number.isInteger(c) && c >= -127 && c <= 127)) return null;
  const key = v.join(',');
  if (LAST === null || LAST.key !== key) {
    const ann = annihilator(v), P = ann !== null && ann.verified && ann.dim > 0 ? shadowProjector(v) : null;
    const cols = Array.from({ length: H8 }, (_, j) => cd.mul(v, cd.unit(H8, j)));
    LAST = { key, reader: P === null ? null : { a: v, M: Array.from({ length: H8 }, (_, r) => cols.map((c) => c[r])), P, rank: ann.dim } };
  }
  return LAST.reader;
}

// ---------------- golden roles: the packing of a cube's leaves ----------------
let TABLE = null;
/** goldenSlots(n) → [{ k, s }] for n leaves (1 to 15): k in 1..15 the basis unit e_k, s = +1 / -1 the Fibonacci-word sign; the k are pairwise different (a slot taken moves on to the next free one) | null */
export function goldenSlots(n) {
  if (!Number.isInteger(n) || n < 1 || n > NSLOT) return null;
  const u = goldenPoints(NSLOT), w = fibWord(NSLOT), used = new Set(), out = [];
  for (let c = 0; c < n; c++) {
    let k = Math.floor(NSLOT * u[c]);
    while (used.has(k)) k = (k + 1) % NSLOT;
    used.add(k);
    out.push({ k: k + 1, s: w[c] === 0 ? 1 : -1 });
  }
  return out;
}
/** roleMap(slot) → { to, sg }: the product slot.s * e_k . v as a signed permutation, out[to[j]] = sg[j] * v[j] (the sedenion basis table, built from cd.mul) */
export function roleMap(slot) {
  if (TABLE === null) TABLE = basisTable(H8);
  return { to: TABLE.k[slot.k], sg: TABLE.s[slot.k].map((x) => x * slot.s) };
}
const roleApply = (rm, v) => { const out = new Array(H8); v.forEach((x, j) => { out[rm.to[j]] = rm.sg[j] * x; }); return out; };

// ---------------- validation ----------------
const hOf = (m) => (m.h === undefined ? H8 : m.h); // a round-11 model has no h: its leaves hold sixteen numbers a bucket
const bit = (x) => (x === undefined ? 0 : x); // lift and coded are off when absent
const leafOk = (n, h) => !!n && n.nodes === undefined && Number.isInteger(n.view) && n.view >= 0 && n.view < N_VIEWS && Number.isInteger(n.D) && n.D >= 1 && n.D <= 65535 && finitePos(n.s1) && !!n.b1 && !!n.w1 && n.b1.length === h && n.w1.length === n.D * h;
const vertOk = (v, packed, h) => leafOk(v, h) || (!!v && Array.isArray(v.nodes) && v.nodes.length >= 1 && v.nodes.length <= (packed ? NSLOT : 255) && v.nodes.every((n) => leafOk(n, h)));
const headOk = (h, K) => !!h && h.K === K && h.D === H8 && K >= 2 && K <= 255 && finitePos(h.scale) && !!h.bias && !!h.w && h.bias.length === K && h.w.length === K * H8;
const f32ok = (x) => typeof x === 'number' && Number.isFinite(x) && Math.fround(x) === x;
const doubtOk = (d, K) => d === null || d === undefined || (!!d && f32ok(d.b) && !!d.w && d.w.length === DOUBT_N && Array.from(d.w).every(f32ok) && !!d.c && d.c.length === K && Array.from(d.c).every(f32ok));
function ok8(m) {
  if (!m || m.sed !== 1 || (m.mode !== 0 && m.mode !== 1) || m.H !== H8 || (m.topo !== 0 && m.topo !== 1) || !eighths(m.beta) || !eighths(m.gamma)) return false;
  const h = hOf(m), lift = bit(m.lift), coded = bit(m.coded);
  if (!Number.isInteger(h) || h < 1 || h > H8 || (lift !== 0 && lift !== 1) || (coded !== 0 && coded !== 1) || !doubtOk(m.doubt, m.K)) return false;
  if (!(typeof m.coast === 'number' && m.coast >= 0 && m.coast <= 1 && Math.round(m.coast * 100) / 100 === m.coast)) return false;
  if (!Number.isInteger(m.S) || m.S < 1 || m.S > 255 || (m.seam !== 0 && m.seam !== 1) || (m.packed !== 0 && m.packed !== 1) || !Number.isInteger(m.tol) || m.tol < 0 || m.tol > 65536) return false;
  if (readerOf(m.a) === null || !Array.isArray(m.nodes) || m.nodes.length < 1 || m.nodes.length > (lift === 1 ? NSLOT : 255)) return false;
  return m.nodes.every((v) => vertOk(v, m.packed === 1, h)) && headOk(m.head, m.K);
}

// ---------------- pack / unpack ----------------
const f32 = (v) => { const b = new Uint8Array(4); new DataView(b.buffer).setFloat32(0, v, true); return b; };
const u32 = (v) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, v, true); return b; };
const i8 = (a) => Uint8Array.from(a, (v) => v & 0xff);
const cat = (parts) => { const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0)); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out; };
function packHead(h) { // an FMT1 head: "FMT1", K u8, D u16 LE, scale f32, bias int8 x K, w int8 x K*D
  const hd = new Uint8Array(7);
  new DataView(hd.buffer).setUint16(1, h.D, true); hd[0] = h.K;
  return [Uint8Array.from(MAGIC1), hd.subarray(0, 3), f32(h.scale), i8(h.bias), i8(h.w)];
}
/** pack8(m) → Uint8Array | null (a model that is not a valid FMT8 model) */
export function pack8(m) {
  if (!ok8(m)) return null;
  const h = hOf(m), coded = bit(m.coded), parts = [];
  const leaf = (n) => { const hd = new Uint8Array(3); hd[0] = n.view; new DataView(hd.buffer).setUint16(1, n.D, true); parts.push(hd, f32(n.s1), i8(n.b1), i8(n.w1)); };
  for (const v of m.nodes) {
    if (v.nodes === undefined) { parts.push(Uint8Array.of(0)); leaf(v); } else { parts.push(Uint8Array.of(v.nodes.length)); v.nodes.forEach(leaf); }
  }
  const hp = packHead(m.head);
  parts.push(u32(hp.reduce((a, p) => a + p.length, 0)), ...hp);
  if (m.doubt) parts.push(Uint8Array.of(DOUBT_N), f32(m.doubt.b), ...Array.from(m.doubt.w, f32), ...Array.from(m.doubt.c, f32));
  const body = cat(parts), packed = coded === 1 ? light.encode(body, null) : { ok: true, bytes: body };
  if (!packed.ok) return null;
  const flags = m.seam | (m.packed << 1) | (bit(m.lift) << 2) | (coded << 3) | ((m.doubt ? 1 : 0) << 4);
  return cat([Uint8Array.from([...MAGIC8, m.mode, m.K, h, m.topo, m.beta * 8, m.gamma * 8, Math.round(m.coast * 100), m.nodes.length, m.S, flags]), u32(m.tol), i8(m.a), packed.bytes]);
}

/** unpack8(bytes) → model | null (wrong magic, wrong length, a reader that is not a zero-divisor, any out-of-range field all refuse) */
export function unpack8(bytes) {
  if (!(bytes instanceof Uint8Array)) return null;
  const hd = new Uint8Array(HEADER8); // a zero-padded copy: a short input reads as zeros and is refused below, it never throws
  hd.set(bytes.subarray(0, HEADER8));
  for (let i = 0; i < 4; i++) if (hd[i] !== MAGIC8[i]) return null;
  const flags = hd[13], h = hd[6];
  let body = bytes.subarray(HEADER8);
  if ((flags & 8) !== 0) { // a coded body: decoded, and re-encoded to prove the stream is the canonical one (nothing may follow it, and no other stream may stand for the same body)
    const d = light.decode(body, null, { max: BODYMAX }), re = d.ok ? light.encode(d.bytes, null) : null;
    if (!d.ok || !re.ok || re.bytes.length !== body.length || re.bytes.some((v, i) => v !== body[i])) return null;
    body = d.bytes;
  }
  let o = 0;
  const pad = (n) => { const a = new Uint8Array(n); a.set(body.subarray(o, o + n)); o += n; return a; }; // n bytes from here on, zero-padded when the body ends early
  const take = (n) => { const a = Int8Array.from(body.subarray(o, o + n)); o += n; return a; }; // a short array when the body ends early: refused by ok8
  const leaf = () => { const q = pad(7), dv = new DataView(q.buffer), D = dv.getUint16(1, true); return { view: q[0], D, s1: dv.getFloat32(3, true), b1: take(h), w1: take(D * h) }; };
  const nodes = Array.from({ length: hd[11] }, () => { const Q = pad(1)[0]; return Q === 0 ? leaf() : { nodes: Array.from({ length: Q }, leaf) }; });
  const hlen = new DataView(pad(4).buffer).getUint32(0, true), hb = body.subarray(o, o + hlen);
  o += hlen;
  const hh = new Uint8Array(11); // the head's first 11 bytes, zero-padded when it is short
  hh.set(hb.subarray(0, 11));
  const hdv = new DataView(hh.buffer), K = hh[4], D = hdv.getUint16(5, true), head = { K, D, scale: hdv.getFloat32(7, true), bias: Int8Array.from(hb.subarray(11, 11 + K)), w: Int8Array.from(hb.subarray(11 + K, 11 + K + K * D)) };
  let doubt = null;
  if ((flags & 16) !== 0) { const n = pad(1)[0], q = pad(4 + 4 * DOUBT_N + 4 * K), dv = new DataView(q.buffer); doubt = n === DOUBT_N ? { b: dv.getFloat32(0, true), w: Float32Array.from({ length: DOUBT_N }, (_, j) => dv.getFloat32(4 + 4 * j, true)), c: Float32Array.from({ length: K }, (_, k) => dv.getFloat32(4 + 4 * DOUBT_N + 4 * k, true)) } : { b: NaN, w: [], c: [] }; }
  const m = { sed: 1, mode: hd[4], K: hd[5], H: H8, h, topo: hd[7], beta: hd[8] / 8, gamma: hd[9] / 8, coast: hd[10] / 100, S: hd[12], seam: flags & 1, packed: (flags >> 1) & 1, lift: (flags >> 2) & 1, coded: (flags >> 3) & 1, tol: new DataView(hd.buffer).getUint32(14, true), a: Int8Array.from(hd.subarray(18, 34)), nodes, head, doubt };
  const magicOk = MAGIC1.every((x, i) => hb[i] === x) && hb.length === 11 + K + K * D;
  return o === body.length && flags < 32 && magicOk && ok8(m) ? m : null;
}

// ---------------- the forward pass ----------------
const clampRound = (v, S) => Math.max(-cd.LIM, Math.min(cd.LIM, Math.round(v * S))) + 0; // the integer sedenion the algebra works on (+ 0: never -0)
/** the nine statistics the doubt head reads, from the eight (or M) vertices' own answers pv (distributions), the combined answer's probabilities and its top, and the vertex states Xv, the state X as integer sedenions; R the reader */
function doubtFeatures(R, pv, probs, top, Xv, X, tot) {
  const M = pv.length, K = pv[0].length, pm = Array.from({ length: K }, (_, k) => pv.reduce((s, p) => s + p[k], 0) / M), hv = pv.map(entropyOf), mh = hv.reduce((a, b) => a + b, 0) / M;
  let lit = 0, sh = 0;
  for (const xv of Xv) { const sp = split(R.P, xv.map((v, j) => v - X[j])); lit += sp.lit.reduce((t, v) => t + v * v, 0); sh += sp.shadow.reduce((t, v) => t + v * v, 0); }
  const norm = tot.all === 0 ? 1 : tot.all; // the same units (den^2) as the sums above: only ratios leave this function
  return [tot.all === 0 ? 1 : tot.shadow / tot.all, entropyOf(pm) - mh, pv.filter((p) => p.indexOf(Math.max(...p)) !== top).length / M, mh, pv.reduce((s, p) => s + Math.max(...p), 0) / M, lit / M / norm, sh / M / norm, probs[top], entropyOf(probs)];
}
/** inspect8(m, text, opts) → { probs, top, p, margin, abstain, y2, lit2, shadow2, X, doubt, feats } | null. abstain: the femto refuses (the seam is on and the lit share of the state is at most tol / 65536); y2 = |a . X|^2; lit2 / shadow2 are |lit|^2 and |shadow|^2 of the state, in state units;
 *  feats = the nine statistics of the doubt head (opts.feats: true computes them for a model that has no head yet); doubt = b + w . feats, null when the model carries no head */
export function inspect8(m, text, opts) {
  if (typeof text !== 'string' || !ok8(m)) return null;
  const R = readerOf(m.a), { M } = R, K = m.K, hd = m.head, h = hOf(m);
  const read = text.slice(0, MAXTEXT), lat = (n) => { const idx = viewFeatures(n.view, read, n.D); return Array.from({ length: H8 }, (_, j) => (j < h ? idx.reduce((s, i) => s + n.w1[i * h + j], n.b1[j]) * n.s1 : 0)); }; // the h numbers of the leaf, then zeros up to sixteen
  const head = (a) => Array.from({ length: K }, (_, k) => a.reduce((s, v, q) => s + hd.w[k * H8 + q] * v, hd.bias[k]) * hd.scale);
  const decode = (a) => soft(head(relu(M.map((row) => row.reduce((s, c, j) => s + c * a[j], 0)))));
  const combine = (ls) => { // the centre of a (sub-)cube: the plain mean while the entropy surface is flat, the GEP weights when it steepens (as FMT7)
    let w = ls.map(() => 1 / ls.length);
    if (m.mode === 1) {
      const E = ls.map((a) => entropyOf(decode(a)));
      const g = E.map((e, j) => { const nb = m.topo === 1 && ls.length === 8 ? [j ^ 1, j ^ 2, j ^ 4] : E.map((_, n) => n).filter((n) => n !== j); return nb.reduce((s, n) => s + Math.abs(e - E[n]), 0) / nb.length; });
      if (Math.max(...g) >= m.coast) w = soft(E.map((e, j) => -m.beta * e - m.gamma * g[j]));
    }
    return Array.from({ length: H8 }, (_, k) => ls.reduce((s, a, j) => s + w[j] * a[k], 0));
  };
  const sub = (v) => { // a sub-cube: its leaves' latents, packed by golden roles when the file says so
    const ls = v.nodes.map(lat), sl = m.packed === 1 ? goldenSlots(ls.length) : null;
    return combine(sl === null ? ls : ls.map((a, c) => roleApply(roleMap(sl[c]), a)));
  };
  const vs = bit(m.lift) === 1 ? goldenSlots(m.nodes.length) : null; // the top cube's vertices under their roles: where the leaves' latents land in the sixteen
  const vl = m.nodes.map((v, i) => { const a = v.nodes === undefined ? lat(v) : sub(v); return vs === null ? a : roleApply(roleMap(vs[i]), a); });
  const x = combine(vl);
  const X = x.map((v) => clampRound(v, m.S)), y = cd.mul(Array.from(m.a), X), val = toValue(R.P, X), sp = split(R.P, X);
  const lit = sp.lit.reduce((t, v) => t + v * v, 0), shadow = sp.shadow.reduce((t, v) => t + v * v, 0), tot = lit + shadow; // exact integers, scaled by den^2
  const y2 = cd.norm2(y), z = head(y.map((v) => Math.max(0, v / m.S))), probs = soft(z), top = probs.indexOf(Math.max(...probs)), second = Math.max(...probs.filter((_, k) => k !== top));
  const feats = m.doubt || (opts && opts.feats === true) ? doubtFeatures(R, vl.map(decode), probs, top, vl.map((a) => a.map((v) => clampRound(v, m.S))), X, { all: tot, shadow }) : null;
  return { probs, top, p: probs[top], margin: probs[top] - second, abstain: m.seam === 1 && BigInt(lit) * 65536n <= BigInt(m.tol) * BigInt(tot), y2, lit2: val.l / (m.S * m.S), shadow2: val.s / (m.S * m.S), X, feats, doubt: m.doubt && feats ? feats.reduce((s, f, j) => s + m.doubt.w[j] * f, m.doubt.b + m.doubt.c[top]) : null };
}

/** predict8(m, text) → { probs, top, p, margin } | null: null for a broken model, a text that is not a string, and a REFUSAL (the seam fired: no class is emitted) */
export function predict8(m, text) {
  const r = inspect8(m, text);
  return r === null || r.abstain ? null : { probs: r.probs, top: r.top, p: r.p, margin: r.margin };
}
