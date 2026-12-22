// recipe-r13.mjs — ROUND 13. The training RECIPE of a commit femto, named by a few settings, as one function the development runs (tools/dev-r13.mjs) and the sealed fits (tools/fit-r13.mjs) share, so that what was developed on validation is exactly
// what is fitted for the run. A recipe is { mix, alpha, T, pool, tprior, la }:
//   mix 'hard'   one-hot targets, the class-balanced training rows of the 500 repositories (data/commit-train.json, bal)
//   mix 'dist'   round 12's (and round 10's) recipe: the rows at alpha * softmax(vertex 7 logits / T) + (1 - alpha) * onehot, and (pool = 1) the 19,621 unlabeled pool records at softmax(vertex 7 logits / T)
//   tprior       vertex 7's probabilities are prior-corrected before they are mixed in: each is multiplied by the inverse of vertex 7's mean probability for the class over the training rows, and renormalised
//   la           the logit-adjusted loss: log of the class prior the targets carry is added inside the softmax during training (tools/sed3-lib.mjs), so the weights learn the logits of a model for a UNIFORM prior
// Whatever prior the targets carry is returned (prior), with the zero-parameter offsets that undo it (offsets: tools/calib-lib.mjs priorOffsets; all zero when la = 1, the loss having done it). Reads vertex 7's logits from the flat file
// tools/teacher-compact-r13.mjs wrote (the same float32 numbers as out/teacher/vertex7.json). Reads no validation or test item.
import fs from 'node:fs';
import { LANE_LABELS } from '../src/gate.mjs';
import { J, T_SOFT, ALPHA } from './fit-lib.mjs';
import { softmax } from './cube-lib.mjs';
import { priorOffsets, meanTargets } from './calib-lib.mjs';
const CLS = LANE_LABELS.commit, K = CLS.length;

/** teacherLogits() → an object whose property `id` is vertex 7's K logits for that training row or pool record */
export function teacherLogits() {
  const meta = J('out/teacher/logits-r13.ids.json'), b = fs.readFileSync('out/teacher/logits-r13.f32'), Z = new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4), at = new Map(meta.ids.map((id, i) => [id, i]));
  return new Proxy({}, { get: (_, id) => { const i = at.get(id); return i === undefined ? undefined : Array.from(Z.subarray(i * K, i * K + K)); } });
}

/** buildTargets(recipe) → { targets, texts, train, nRows, nPool, prior, offsets, la } */
export function buildTargets({ mix = 'dist', alpha = ALPHA, T = T_SOFT, pool = 1, tprior = 0, la = 0 } = {}) {
  const train = J('data/commit-train.json').filter((x) => x.bal), hardT = (r) => { const h = new Array(K).fill(0); h[CLS.indexOf(r.label)] = 1; return h; };
  let targets, texts, nPool = 0;
  if (mix === 'hard') { targets = train.map(hardT); texts = train.map((r) => r.text); }
  else {
    const Tl = teacherLogits(), p = pool ? J('data/commit-pool.json') : [];
    let u = new Array(K).fill(1);
    if (tprior) { const m = new Array(K).fill(0); for (const r of train) { const q = softmax(Tl[r.id], T); for (let k = 0; k < K; k++) m[k] += q[k]; } const s = m.reduce((a, b) => a + b, 0); u = m.map((v) => s / (K * v)); }
    const teach = (id) => { const q = softmax(Tl[id], T).map((v, k) => v * u[k]), s = q.reduce((a, b) => a + b, 0); return q.map((v) => v / s); };
    targets = [...train.map((r) => teach(r.id).map((v, k) => alpha * v + (1 - alpha) * hardT(r)[k])), ...p.map((x) => teach(x.id))];
    texts = [...train.map((r) => r.text), ...p.map((x) => x.text)]; nPool = p.length;
  }
  const prior = meanTargets(targets, K), laVec = la ? Float64Array.from(prior, (v) => Math.log(v)) : null;
  return { targets, texts, train, nRows: train.length, nPool, prior, offsets: la ? new Array(K).fill(0) : priorOffsets(prior), la: laVec };
}
