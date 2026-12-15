// femto.mjs — a FEMTO: a kilobyte expert. Two formats, one door (pack / unpack / predict dispatch on the model):
//   FMT1  an int8 softmax regression over hashed features.           Size = 11 + K + K*D bytes (K labels, D buckets).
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
export function predict(m, idxs) {
  if (!m || !Array.isArray(idxs)) return null;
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
  const probs = e.map((v) => v / tot);
  const top = probs.indexOf(Math.max(...probs));
  const second = Math.max(...probs.filter((_, k) => k !== top));
  return { probs, top, p: probs[top], margin: probs[top] - second };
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
