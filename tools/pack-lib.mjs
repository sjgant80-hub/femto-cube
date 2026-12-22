// pack-lib.mjs — ROUND 12. How a trained femto's leaf weights are put on a coarse grid after training, for tools/fit-r12.mjs, tools/rd-r12.mjs and tools/seam-r12.mjs.
//   snapSym   round half AWAY from zero to a multiple of `snap` int8 units. (JavaScript's Math.round rounds -0.5 up to -0, so a snap by an even number moved every weight sitting on a half step up and not down: a systematic shift of the latent that cost
//             round 10's femto two points and gave the sedenion femto a lucky one. A symmetric rounding has no direction.)
//   biasFix   snapping moves the mean of each leaf's latent a little (the weights near zero go to zero); the leaf's bias absorbs it: for every leaf and every number, b1 += the mean over a sample of TRAINING records of the sum, over the record's active buckets, of
//             (the weight before the snap - the weight after it). A standard post-training correction; it reads training records only.
import fs from 'node:fs';
import { viewFeatures } from '../src/featurize.mjs';
const clamp127 = (v) => (v > 127 ? 127 : v < -127 ? -127 : v);
export const snapSym = (v, k) => (k === 1 ? v : clamp127((v < 0 ? -1 : 1) * Math.round(Math.abs(v) / k) * k));
const leavesOf = (m) => m.nodes.flatMap((v) => (v.nodes === undefined ? [v] : v.nodes));
/** a deterministic sample of training texts: every 40th class-balanced record of the 500 training repositories (about 4,200), cached in out/dev12/sample-train.json */
export function sampleTexts(file = 'out/dev12/sample-train.json') {
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const train = JSON.parse(fs.readFileSync('data/commit-train.json', 'utf8')).filter((x) => x.bal), out = train.filter((_, i) => i % 40 === 0).map((x) => x.text);
  fs.mkdirSync('out/dev12', { recursive: true }); fs.writeFileSync(file, JSON.stringify(out)); return out;
}
/** packModel(m0, snap, texts) → m0 with every leaf's weights snapped to multiples of `snap` and its bias corrected over `texts` (null: no correction) */
export function packModel(m0, snap, texts) {
  const h = m0.sed === 1 ? (m0.h === undefined ? 16 : m0.h) : m0.H; // an FMT8 leaf holds h numbers, an FMT7 leaf H
  const cp = (n) => ({ ...n, w1: Int8Array.from(n.w1), b1: Int8Array.from(n.b1) });
  const m = { ...m0, nodes: m0.nodes.map((v) => (v.nodes === undefined ? cp(v) : { nodes: v.nodes.map(cp) })) };
  if (snap === 1) return m;
  const src = leavesOf(m0);
  leavesOf(m).forEach((l, q) => {
    const w0 = src[q].w1, delta = new Float64Array(h);
    for (let i = 0; i < l.w1.length; i++) l.w1[i] = snapSym(w0[i], snap);
    if (texts) { for (const t of texts) { const idx = viewFeatures(l.view, t, l.D); for (const f of idx) for (let j = 0; j < h; j++) delta[j] += w0[f * h + j] - l.w1[f * h + j]; } for (let j = 0; j < h; j++) l.b1[j] = clamp127(Math.round(src[q].b1[j] + delta[j] / texts.length)); }
  });
  return m;
}

/** chooseSnap(m0, bytesOf, texts, target) → { snap, model, bytes }: the grid (1, 2, 3, ... int8 units) whose LIGHT-coded file is CLOSEST to `target` bytes (round 10's commit femto: 16,867) among those within the 95-105 % the bars call equal bytes; none within it: the finest grid
 *  at most 105 % of the target. A tie goes to the finer grid. No accuracy is read: the grid is set by the bytes alone. */
export function chooseSnap(m0, bytesOf, texts, target) {
  const lo = target * 0.95, hi = target * 1.05; let best = null, finest = null;
  for (let snap = 1; snap <= 127; snap++) {
    const m = packModel(m0, snap, texts), bytes = bytesOf(m);
    if (finest === null && bytes <= hi) finest = { snap, model: m, bytes };
    if (bytes >= lo && bytes <= hi && (best === null || Math.abs(bytes - target) < Math.abs(best.bytes - target))) best = { snap, model: m, bytes };
    if (bytes < lo && best !== null) break; // the files only shrink as the grid coarsens: nothing finer-sized can follow
  }
  return best || finest;
}
