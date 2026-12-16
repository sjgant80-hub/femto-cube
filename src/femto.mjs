import { viewFeatures } from './featurize.mjs';
// femto.mjs — a FEMTO: a kilobyte expert. Two formats, one door (pack / unpack / predict dispatch on the model):
//   FMT1  an int8 softmax regression over hashed features.           Size = 11 + K + K*D bytes (K labels, D buckets).
//   FMT4  (ROUND 6) an entropy-gated ROUTER over members that read different views of the text; see below.
//   FMT3  (ROUND 5) a FOLD of FMT1/FMT2 members composed by product (nesting) or by vote (the baseline); see below.
//   FMT2  (ROUND 4) the same features into ONE HIDDEN LAYER of H ReLU units, then a softmax over K labels. int8 at rest, one scale per layer.
//         Size = 17 + H + D*H + K + K*H bytes. The hidden layer lets two features act together (a flat model can only add them up).
// No float math at rest, no GPU, no library: runs in a browser tab or on a microcontroller. Pure and total: never throws.
export const MAGIC = Object.freeze([0x46, 0x4d, 0x54, 0x31]); // "FMT1"
export const HEADER = 11;

const finitePos = (x) => typeof x === 'number' && Number.isFinite(x) && x > 0;
const shapeOk = (K, D) => Number.isInteger(K) && Number.isInteger(D) && K >= 2 && K <= 255 && D >= 1 && D <= 65535;

/** quantize(wFloat, bFloat, K, D) → { K, D, scale, bias:Int8Array, w:Int8Array } | null. One shared scale = max|value| / 127. */
export function quantize(wf, bf, K, D) {
  if (!shapeOk(K, D) || !wf || !bf || wf.length !== K * D || bf.length !== K) return null;
  let mx = 0;
  for (const v of wf) mx = Math.max(mx, Math.abs(v));
  for (const v of bf) mx = Math.max(mx, Math.abs(v));
  if (!Number.isFinite(mx)) return null;
  const scale = mx === 0 ? 1 : mx / 127;
  return { K, D, scale: Math.fround(scale), bias: Int8Array.from(bf, (v) => Math.round(v / scale)), w: Int8Array.from(wf, (v) => Math.round(v / scale)) };
}

/** pack(model) → Uint8Array | null   (a model with an H is a hidden-layer FMT2 model) */
export function pack(m) {
  if (m && m.views !== undefined) return packRouter(m);
  if (m && m.members !== undefined) return packFold(m);
  if (m && m.H !== undefined) return pack2(m);
  if (!m || !shapeOk(m.K, m.D) || !finitePos(m.scale) || !m.bias || !m.w || m.bias.length !== m.K || m.w.length !== m.K * m.D) return null;
  const out = new Uint8Array(HEADER + m.K + m.K * m.D);
  const dv = new DataView(out.buffer);
  out.set(MAGIC, 0);
  out[4] = m.K;
  dv.setUint16(5, m.D, true);
  dv.setFloat32(7, m.scale, true);
  out.set(Uint8Array.from(m.bias, (v) => v & 0xff), HEADER);
  out.set(Uint8Array.from(m.w, (v) => v & 0xff), HEADER + m.K);
  return out;
}

/** unpack(bytes) → model | null (wrong magic, wrong length, bad scale all refuse) */
export function unpack(bytes) {
  if (bytes instanceof Uint8Array && bytes[3] === MAGIC4[3]) return unpackRouter(bytes); // "FMT4": a router
  if (bytes instanceof Uint8Array && bytes[3] === MAGIC3[3]) return unpackFold(bytes); // "FMT3": a fold
  if (bytes instanceof Uint8Array && bytes[3] === MAGIC2[3]) return unpack2(bytes); // "FMT2": the hidden-layer format
  // one length test covers every short input: a missing byte makes the expected length NaN
  if (!(bytes instanceof Uint8Array) || bytes.length !== HEADER + bytes[4] + bytes[4] * (bytes[5] | (bytes[6] << 8))) return null;
  for (let i = 0; i < 4; i++) if (bytes[i] !== MAGIC[i]) return null;
  const K = bytes[4];
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const D = dv.getUint16(5, true);
  const scale = dv.getFloat32(7, true);
  if (K < 2 || D < 1 || !finitePos(scale)) return null;
  return { K, D, scale, bias: Int8Array.from(bytes.subarray(HEADER, HEADER + K)), w: Int8Array.from(bytes.subarray(HEADER + K)) };
}

/** predict(model, idxs) → { probs, top, p, margin } | null.  idxs = active feature buckets; out-of-range buckets are ignored. */
export function predict(m, idxs, text) {
  if (!m || !Array.isArray(idxs)) return null;
  const probs = m.views !== undefined ? routerProbs(m, text) : m.members !== undefined ? foldProbs(m, idxs) : memberProbs(m, idxs);
  if (!probs) return null;
  const top = probs.indexOf(Math.max(...probs));
  const second = Math.max(...probs.filter((_, k) => k !== top));
  return { probs, top, p: probs[top], margin: probs[top] - second };
}

// one femto's softmax (FMT1 flat or FMT2 hidden layer), or null for a broken hidden model
function memberProbs(m, idxs) {
  const { K, D } = m;
  const z = m.H !== undefined ? hiddenLogits(m, idxs) : Array.from({ length: K }, (_, k) => {
    let s = m.bias[k];
    for (const i of idxs) if (Number.isInteger(i) && i >= 0 && i < D) s += m.w[k * D + i];
    return s * m.scale;
  });
  if (!z) return null;
  const mx = Math.max(...z);
  const e = z.map((v) => Math.exp(v - mx));
  const tot = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / tot);
}

// ---------------- FMT2: one hidden layer (round 4) ----------------
export const MAGIC2 = Object.freeze([0x46, 0x4d, 0x54, 0x32]); // "FMT2"
export const HEADER2 = 17; // magic 4, K u8, D u16, H u16, s1 f32, s2 f32
const shape2Ok = (K, D, H) => shapeOk(K, D) && Number.isInteger(H) && H >= 1 && H <= 65535;

/** quantizeHidden({ w1, b1, w2, b2 }, K, D, H) → model | null. w1 is feature-major (D*H: bucket i, unit j at i*H+j), w2 is K*H (label k, unit j at k*H+j).
 *  One shared scale per layer = max|value| / 127. */
export function quantizeHidden(f, K, D, H) {
  if (!f || !shape2Ok(K, D, H) || !f.w1 || !f.b1 || !f.w2 || !f.b2 || f.w1.length !== D * H || f.b1.length !== H || f.w2.length !== K * H || f.b2.length !== K) return null;
  const sc = (...arrs) => {
    let mx = 0;
    for (const a of arrs) for (const v of a) mx = Math.max(mx, Math.abs(v));
    return Number.isFinite(mx) ? (mx === 0 ? 1 : mx / 127) : NaN;
  };
  const s1 = sc(f.w1, f.b1), s2 = sc(f.w2, f.b2);
  if (!Number.isFinite(s1) || !Number.isFinite(s2)) return null;
  const q = (a, s) => Int8Array.from(a, (v) => Math.round(v / s));
  return { K, D, H, s1: Math.fround(s1), s2: Math.fround(s2), b1: q(f.b1, s1), w1: q(f.w1, s1), b2: q(f.b2, s2), w2: q(f.w2, s2) };
}

function pack2(m) {
  if (!shape2Ok(m.K, m.D, m.H) || !finitePos(m.s1) || !finitePos(m.s2) || !m.b1 || !m.w1 || !m.b2 || !m.w2) return null;
  if (m.b1.length !== m.H || m.w1.length !== m.D * m.H || m.b2.length !== m.K || m.w2.length !== m.K * m.H) return null;
  const out = new Uint8Array(HEADER2 + m.H + m.D * m.H + m.K + m.K * m.H);
  const dv = new DataView(out.buffer);
  out.set(MAGIC2, 0);
  out[4] = m.K;
  dv.setUint16(5, m.D, true);
  dv.setUint16(7, m.H, true);
  dv.setFloat32(9, m.s1, true);
  dv.setFloat32(13, m.s2, true);
  let o = HEADER2;
  for (const a of [m.b1, m.w1, m.b2, m.w2]) { out.set(Uint8Array.from(a, (v) => v & 0xff), o); o += a.length; }
  return out;
}

function unpack2(bytes) {
  const head = new Uint8Array(HEADER2); // a copy, zero-padded: a short input reads as zeros and is refused below, it never throws
  head.set(bytes.subarray(0, HEADER2));
  for (let i = 0; i < 4; i++) if (head[i] !== MAGIC2[i]) return null;
  const dv = new DataView(head.buffer);
  const K = head[4], D = dv.getUint16(5, true), H = dv.getUint16(7, true), s1 = dv.getFloat32(9, true), s2 = dv.getFloat32(13, true);
  if (!shape2Ok(K, D, H) || !finitePos(s1) || !finitePos(s2) || bytes.length !== HEADER2 + H + D * H + K + K * H) return null;
  let o = HEADER2;
  const take = (n) => { const a = Int8Array.from(bytes.subarray(o, o + n)); o += n; return a; };
  return { K, D, H, s1, s2, b1: take(H), w1: take(D * H), b2: take(K), w2: take(K * H) };
}

// the hidden layer: a[j] = s1 * (b1[j] + sum of w1 over the active buckets), h = ReLU(a), z[k] = s2 * (b2[k] + sum_j w2[k][j] * h[j])
function hiddenLogits(m, idxs) {
  const { K, D, H, s1, s2, b1, w1, b2, w2 } = m;
  if (!shape2Ok(K, D, H) || !finitePos(s1) || !finitePos(s2) || !b1 || !w1 || !b2 || !w2 || b1.length !== H || w1.length !== D * H || b2.length !== K || w2.length !== K * H) return null;
  const a = Array.from(b1);
  for (const i of idxs) if (Number.isInteger(i) && i >= 0) w1.subarray(i * H, (i + 1) * H).forEach((v, j) => { a[j] += v; }); // a bucket past the end selects an empty slice: inert
  const h = a.map((v) => Math.max(0, v * s1));
  return Array.from({ length: K }, (_, k) => {
    let s = b2[k];
    for (let j = 0; j < H; j++) s += w2[k * H + j] * h[j];
    return s * s2;
  });
}

// ---------------- FMT3: a FOLD of members (round 5) ----------------
// Several femtos composed STRUCTURALLY, not just added up. All members read the same hashed buckets (same D). Two ways to compose:
//   product (mode 0): each label is a list of 1..4 factors (member, class) and its score is the PRODUCT of those members' probabilities, normalised
//                     over the labels. A label can be "stack python AND shape cli", or "group 0 AND the group-0 specialist's class 2": nesting.
//   vote    (mode 1): every member answers the same K labels and the answers are averaged. This is the baseline a fold has to beat.
// A member is an FMT1 or FMT2 femto, never another fold. Layout: "FMT3", mode u8, K u8, M u8, then M x [len u32 LE, member bytes], then (product only)
// for each label: nf u8, then nf x [member u8, class u8].
export const MAGIC3 = Object.freeze([0x46, 0x4d, 0x54, 0x33]); // "FMT3"
export const FOLD_PRODUCT = 0;
export const FOLD_VOTE = 1;
const isMember = (x) => !!x && typeof x === 'object' && x.members === undefined && shapeOk(x.K, x.D);

function foldOk(m) {
  if (!m || !shapeOk(m.K, 1) || (m.mode !== FOLD_PRODUCT && m.mode !== FOLD_VOTE)) return false;
  if (!Array.isArray(m.members) || m.members.length < 1 || m.members.length > 255 || !m.members.every(isMember)) return false;
  if (!m.members.every((x) => x.D === m.members[0].D) || m.D !== m.members[0].D) return false;
  if (m.mode === FOLD_VOTE) return m.members.every((x) => x.K === m.K);
  if (!Array.isArray(m.terms) || m.terms.length !== m.K) return false;
  return m.terms.every((t) => Array.isArray(t) && t.length >= 1 && t.length <= 4 && t.every((f) => Array.isArray(f) && f.length === 2 && Number.isInteger(f[0]) && f[0] >= 0 && f[0] < m.members.length && Number.isInteger(f[1]) && f[1] >= 0 && f[1] < m.members[f[0]].K));
}

function packFold(m) {
  if (!foldOk(m)) return null;
  const parts = [Uint8Array.from([...MAGIC3, m.mode, m.K, m.members.length])];
  for (const x of m.members) {
    const b = pack(x);
    if (!b) return null;
    const len = new Uint8Array(4);
    new DataView(len.buffer).setUint32(0, b.length, true);
    parts.push(len, b);
  }
  if (m.mode === FOLD_PRODUCT) for (const t of m.terms) parts.push(Uint8Array.from([t.length, ...t.flat()]));
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

function unpackFold(bytes) {
  const head = new Uint8Array(7); // a zero-padded copy: a short input reads as zeros and is refused below, it never throws
  head.set(bytes.subarray(0, 7));
  for (let i = 0; i < 4; i++) if (head[i] !== MAGIC3[i]) return null;
  const mode = head[4], K = head[5], M = head[6];
  let o = 7;
  const members = [];
  for (let j = 0; j < M; j++) {
    const hdr = new Uint8Array(4);
    hdr.set(bytes.subarray(o, o + 4));
    const len = new DataView(hdr.buffer).getUint32(0, true);
    o += 4;
    if (len > bytes.length - o) return null;
    const x = unpack(bytes.subarray(o, o + len));
    if (!isMember(x)) return null;
    members.push(x);
    o += len;
  }
  const terms = [];
  if (mode === FOLD_PRODUCT) {
    for (let k = 0; k < K; k++) {
      const nf = bytes[o++]; // a missing or out-of-range count is refused by foldOk below
      if (o + 2 * nf > bytes.length) return null;
      terms.push(Array.from({ length: nf }, (_, f) => [bytes[o + 2 * f], bytes[o + 2 * f + 1]]));
      o += 2 * nf;
    }
  }
  const m = { K, D: members.length ? members[0].D : 0, mode, members, terms };
  return o === bytes.length && foldOk(m) ? m : null;
}

// the composed answer: probabilities over the K labels, or null when a member is broken
function foldProbs(m, idxs) {
  if (!foldOk(m)) return null;
  const ps = m.members.map((x) => predict(x, idxs));
  if (ps.some((p) => p === null)) return null;
  if (m.mode === FOLD_VOTE) return Array.from({ length: m.K }, (_, k) => ps.reduce((a, p) => a + p.probs[k], 0) / ps.length);
  const raw = m.terms.map((t) => t.reduce((a, [mi, ci]) => a * ps[mi].probs[ci], 1));
  const tot = raw.reduce((a, b) => a + b, 0);
  return tot > 0 ? raw.map((v) => v / tot) : null;
}

// ---------------- FMT4: an entropy-gated ROUTER over members that read DIFFERENT views of the text (round 6) ----------------
// Members are FMT1/FMT2 femtos, each reading its own view of the same text (0 words, 1 order, 2 characters, 3 surface; see featurize.mjs viewFeatures), so that
// rearranging them can add information a bag of words does not hold. The router does not vote: it reads the ENTROPY SURFACE over the members, one normalised
// entropy per member (0 = certain, 1 = no idea). While the surface is flat (the members' entropies differ by less than the model's coast threshold) it COASTS: the most certain member
// answers alone and nothing is combined. When the gradient steepens it acts: a log-linear pool in which each member counts by (1 - entropy)^2.
// (The estate's reading of Gary W. Floyd's Guided Entropy Principle — act on a steepening gradient, otherwise coast — not an implementation of his work.)
// The coasting threshold is part of the model (percent, u8), so it is data in the file, not a constant hidden in the code.
// Layout: "FMT4", K u8, M u8, coast u8 (percent), then M x [view u8, len u32 LE, member bytes].
export const MAGIC4 = Object.freeze([0x46, 0x4d, 0x54, 0x34]); // "FMT4"
const LOG_FLOOR = 1e-9;

function routerOk(m) {
  if (!shapeOk(m.K, 1) || !Array.isArray(m.members) || m.members.length < 1 || m.members.length > 255 || !m.members.every(isMember)) return false;
  if (!m.members.every((x) => x.K === m.K) || m.D !== m.members[0].D) return false;
  if (!(typeof m.coast === 'number' && m.coast >= 0 && m.coast <= 1)) return false;
  return Array.isArray(m.views) && m.views.length === m.members.length && m.views.every((v) => Number.isInteger(v) && v >= 0 && v <= 3);
}

function packRouter(m) {
  if (!routerOk(m) || Math.round(m.coast * 100) / 100 !== m.coast) return null; // the threshold is stored as a whole percent
  const parts = [Uint8Array.from([...MAGIC4, m.K, m.members.length, Math.round(m.coast * 100)])];
  for (let j = 0; j < m.members.length; j++) {
    const b = pack(m.members[j]);
    if (!b) return null;
    const hdr = new Uint8Array(5);
    hdr[0] = m.views[j];
    new DataView(hdr.buffer).setUint32(1, b.length, true);
    parts.push(hdr, b);
  }
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

function unpackRouter(bytes) {
  const head = new Uint8Array(7); // a zero-padded copy: a short input reads as zeros and is refused below, it never throws
  head.set(bytes.subarray(0, 7));
  for (let i = 0; i < 4; i++) if (head[i] !== MAGIC4[i]) return null;
  const K = head[4], M = head[5], coast = head[6] / 100;
  let o = 7;
  const members = [], views = [];
  for (let j = 0; j < M; j++) {
    const hdr = new Uint8Array(5);
    hdr.set(bytes.subarray(o, o + 5));
    const len = new DataView(hdr.buffer).getUint32(1, true);
    o += 5;
    if (len > bytes.length - o) return null;
    const x = unpack(bytes.subarray(o, o + len));
    if (!isMember(x)) return null;
    views.push(hdr[0]);
    members.push(x);
    o += len;
  }
  const m = { K, D: members.length ? members[0].D : 0, coast, views, members };
  return o === bytes.length && routerOk(m) ? m : null;
}

const entropyOf = (p) => -p.reduce((a, x) => a + (x > 0 ? x * Math.log(x) : 0), 0) / Math.log(p.length);

// the routed answer: probabilities over the K labels, or null (a broken model, a member that cannot answer, a text that is not a string)
function routerProbs(m, text) {
  if (!routerOk(m) || typeof text !== 'string') return null;
  const ps = m.members.map((x, j) => predict(x, viewFeatures(m.views[j], text, x.D)));
  if (ps.some((p) => p === null)) return null;
  const H = ps.map((p) => entropyOf(p.probs));
  const low = Math.min(...H);
  if (Math.max(...H) - low < m.coast) return ps[H.indexOf(low)].probs; // a flat surface: coast, the most certain member answers alone
  const w = H.map((h) => (1 - h) ** 2), z = w.reduce((a, b) => a + b, 0);
  const score = ps[0].probs.map((_, k) => ps.reduce((a, p, j) => a + (w[j] / z) * Math.log(p.probs[k] + LOG_FLOOR), 0)); // z > 0: the surface is steep, so some member is not at entropy 1
  const mx = Math.max(...score), e = score.map((v) => Math.exp(v - mx)), tot = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / tot);
}
