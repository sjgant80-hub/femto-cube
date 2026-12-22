// calib.mjs — ROUND 13. The class prior of an answer, as one pure kernel the page, the command line and the scorer share.
// A classifier that was trained on rows whose classes are not equally common answers the common classes too often on a sheet where every class is equally common (round 10's "class-balanced" training rows hold fix 22 %, perf 3.8 %;
// the sealed sheets hold 12.5 % of each). The correction is a shift of the K class logits. Vertex 7's logits take it here; the femto carries its own in its head's bias (tools/calib-lib.mjs priorOffsets, fitted before the seal),
// and this file also serves the class-mix setting: the page's "as trained" preset is the balanced answer with the femto's offsets taken back out (negate), so that the same eight numbers say both.
//   shiftLogits(z, delta)  → { probs, top, p, margin }   the softmax of z + delta
//   shiftProbs(probs, delta) → the same from probabilities (the softmax of log p + delta)
//   negate(delta)          → the shift that takes delta back out
//   shiftHead(model, delta) → a copy of an FMT7 / FMT8 model with delta added to its head's class bias (the preset of the class mix: negate(offsets) takes the femto's own back out)
// Pure and total: a delta that is not K finite numbers shifts nothing; z that is not K finite numbers answers null. Reads no file.
const finite = (a, K) => Array.isArray(a) && a.length === K && a.every((v) => typeof v === 'number' && Number.isFinite(v));
function fromLogits(z) {
  const m = Math.max(...z), e = z.map((v) => Math.exp(v - m)), t = e.reduce((a, b) => a + b, 0), probs = e.map((v) => v / t);
  const top = probs.indexOf(Math.max(...probs)), second = Math.max(0, ...probs.filter((_, j) => j !== top)); // a tie goes to the lower class
  return { probs, top, p: probs[top], margin: probs[top] - second };
}
export function shiftLogits(z, delta) {
  if (!Array.isArray(z) || z.length < 2 || !finite(z, z.length)) return null;
  const d = finite(delta, z.length) ? delta : z.map(() => 0);
  return fromLogits(z.map((v, k) => v + d[k]));
}
export function shiftProbs(probs, delta) {
  if (!Array.isArray(probs) || probs.length < 2 || !probs.every((v) => typeof v === 'number' && Number.isFinite(v) && v >= 0) || !(probs.reduce((a, b) => a + b, 0) > 0)) return null;
  return shiftLogits(probs.map((p) => Math.log(Math.max(p, 1e-12))), delta);
}
export const negate = (delta) => (Array.isArray(delta) ? delta.map((v) => (typeof v === 'number' && Number.isFinite(v) && v !== 0 ? -v : 0)) : []);

/** shiftHead(m, delta) → a copy of the model m with delta (K logits) added to its head's class bias. The head's int8 bias takes the shift (bias + delta / scale, rounded); if a shifted bias would leave the int8 range the head is rescaled as a whole
 *  (a larger scale, the weights and biases divided to match). A delta that is not K finite numbers changes nothing (m itself is returned); a model without a head answers null. */
export function shiftHead(m, delta) {
  const h = m && typeof m === 'object' ? m.head : null;
  if (!h || !h.bias || !h.w || !(h.scale > 0) || !Number.isFinite(h.scale)) return null;
  const K = h.bias.length;
  if (!finite(delta, K)) return m;
  const b = Array.from(h.bias, (v, j) => v + delta[j] / h.scale), mx = Math.max(...b.map(Math.abs), ...Array.from(h.w, Math.abs)), f = Math.max(1, mx / 127);
  const clamp = (v) => Math.max(-127, Math.min(127, v));
  return { ...m, head: { ...h, scale: Math.fround(h.scale * f), bias: Int8Array.from(b, (v) => clamp(Math.round(v / f))), w: f === 1 ? h.w : Int8Array.from(h.w, (v) => clamp(Math.round(v / f))) } };
}
