// femto.mjs — a FEMTO: a kilobyte expert. An int8 softmax regression over hashed features, packed into one small byte string.
// Size = 11 + K + K*D bytes (K labels, D buckets). No float math at rest, no GPU, no library: runs in a browser tab or on a microcontroller.
// Pure and total: never throws.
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

/** pack(model) → Uint8Array | null */
export function pack(m) {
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
  const { K, D, scale, bias, w } = m;
  const z = Array.from({ length: K }, (_, k) => {
    let s = bias[k];
    for (const i of idxs) if (Number.isInteger(i) && i >= 0 && i < D) s += w[k * D + i];
    return s * scale;
  });
  const mx = Math.max(...z);
  const e = z.map((v) => Math.exp(v - mx));
  const tot = e.reduce((a, b) => a + b, 0);
  const probs = e.map((v) => v / tot);
  const top = probs.indexOf(Math.max(...probs));
  const second = Math.max(...probs.filter((_, k) => k !== top));
  return { probs, top, p: probs[top], margin: probs[top] - second };
}
