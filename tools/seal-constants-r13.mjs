// seal-constants-r13.mjs — ROUND 13. Writes tools/sealed-r13.json: every constant the sealed run is held to, fixed from VALIDATION development (out/dev13/*.json, tools/dev-r13.mjs) and from the training data, before any round-13 femto is fitted for
// the run and before a fresh item is scored. THE RULES (written here, applied by this script, not by hand):
//   the class offsets      ZERO-PARAMETER: d_k = -log(K * prior_k / sum prior) (tools/calib-lib.mjs priorOffsets), the prior being the MEAN TARGET a recipe trains toward (the femto) or the class share of the training rows (vertex 7, which trained on
//                          them). No validation item is read to set them; a fitted alternative (balanced log-loss on the validation decisions, read by cross-validation over repositories) was measured beside them and is recorded, not used.
//   the recipe             of the FULL-topology femto (the one that ships): round 12's (distilled from vertex 7, alpha 0.5, T 2, the 19,621-record pool, its offsets baked into the head), unless the logit-adjusted recipe (same targets, the loss
//                          made prior-neutral, no offsets) beats it by at least 1.0 point of the SCORE = the mean of validation accuracy (800 balanced decisions) and class-macro accuracy on the 2,000 natural-mix records of the same 40 repositories,
//                          each as the recipe's own femto answers (offsets in, or the loss having done it). A tie goes to round 12's recipe. HARD is the twin of the shipped recipe by design, never a candidate.
//   the grid               round 12's, unchanged: the grid whose LIGHT-coded file is closest to 16,867 bytes within 95-105 %, set by the bytes alone. The dense pack (per-leaf steps, importance-weighted RDOQ, centroid levels: tools/pack2-lib.mjs)
//                          was measured against it on the same trained weights (out/dev13/*.pack.json) and is recorded; it ships only if it beats the grid's fidelity (KL to the unpacked model, training sample) at equal bytes: it did not.
//   the bucket scales      round 12's: 6 (the FULL topology, 6,210 buckets), 5 (the control, 10,400): changing them would break the attribution to round 12.
//   the seam and the doubt as round 12 (tolerance by round 10's hand-off budget on the 800 validation decisions; the doubt head fitted on them AFTER the offsets are in).
// usage: node --max-old-space-size=3000 tools/seal-constants-r13.mjs [--draft]       --draft writes the file without the development rows (the pipeline check before the seal); the sealed file is written without it
import fs from 'node:fs';
import { J } from './fit-lib.mjs';
import { buildTargets } from './recipe-r13.mjs';
import { priorOffsets } from './calib-lib.mjs';
import { ARMS, BYTES, RECIPE } from './arms-r13.mjs';
import os from 'node:os';
try { os.setPriority(process.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch (e) { /* not allowed here: normal priority */ } // a good neighbour: the laptop is shared, a local model must never wait for this job
const DRAFT = process.argv.includes('--draft'), S12 = J('tools/sealed-r12.json'), K = 8;
const CLS = ['feat', 'fix', 'docs', 'refactor', 'test', 'chore', 'ci-build', 'perf'];
const round = (a, d = 3) => a.map((v) => +v.toFixed(d));
// ---- the offsets ----
const rDist = buildTargets({ mix: 'dist', alpha: 0.5, T: 2, pool: 1, tprior: 0, la: 0 }), rHard = buildTargets({ mix: 'hard' });
const bal = new Array(K).fill(0); for (const r of rHard.train) bal[CLS.indexOf(r.label)]++;
const share = bal.map((v) => v / rHard.train.length);
const offsets = { rule: 'd_k = -log(K * prior_k / sum prior): the prior a recipe trains toward (its mean target) for the femto, the class share of the class-balanced training rows for vertex 7; no validation item is read', classes: CLS,
  r12: round(rDist.offsets), dist: round(buildTargets({ ...RECIPE }).offsets), hard: round(rHard.offsets), v7: round(priorOffsets(share)), priors: { dist: round(rDist.prior, 4), hard: round(rHard.prior, 4), rowShare: round(share, 4) } };
// ---- the development rows and the recipe selection ----
const dev = {}; if (!DRAFT) for (const f of fs.readdirSync('out/dev13').filter((x) => /\.json$/.test(x) && !/params|pack/.test(x))) { const j = J('out/dev13/' + f); if (!j.name || !j.val) continue; dev[j.name] = { args: j.args, buckets: j.buckets, snap: j.snap, bytes: j.bytes, val: j.val, nat: j.nat, d0: j.d0 }; }
const pack = {}; if (!DRAFT) for (const f of fs.readdirSync('out/dev13').filter((x) => /\.pack\.json$/.test(x))) pack[f.replace('.pack.json', '')] = J('out/dev13/' + f);
const score = (r, useD0) => (r ? ((useD0 ? r.val.withD0 : r.val.raw) + (useD0 ? r.nat.macroD0 : r.nat.macroRaw)) / 2 : null);
const sA = score(dev['b1-full-dist'], true), sLA = score(dev['b3-full-dist-la'], false);
const chosen = !DRAFT && sA !== null && sLA !== null && sLA - sA >= 0.01 ? { mix: 'dist', alpha: 0.5, T: 2, pool: 1, tprior: 0, la: 1, name: 'dist + logit-adjusted loss' } : { ...RECIPE, name: 'round 12\'s recipe (dist) with the offsets baked in' };
const out = {
  round: 13, substrate: 'training', draft: DRAFT, bytes: BYTES, equalBytes: [0.95, 1.05], offsets,
  recipe: { chosen, candidates: { 'round 12\'s recipe + offsets (FULL, validation)': sA, 'logit-adjusted loss (FULL, validation)': sLA }, rule: 'the logit-adjusted recipe ships only if its score beats round 12\'s by 0.01; a tie goes to round 12\'s', score: 'mean of validation accuracy (800 balanced) and class-macro accuracy on the 2,000 natural-mix records, each as the recipe\'s own femto answers', epochs: 8, seed: 41, lamV: 0.5, lamA: 0.03, lr: 0.04, clip1: 3, clip2: 4, repositories: 500 },
  armsDefined: ARMS,
  packing: { rule: S12.packing.rule, codec: S12.packing.codec, canonical: S12.packing.canonical, densePack: 'built and measured on the same trained weights (tools/pack2-lib.mjs, tools/pack-dev-r13.mjs): per-leaf steps, importance-weighted rate-distortion quantisation, centroid levels; not shipped unless it beats the grid on fidelity at equal bytes', rows: pack },
  scales: { full: { k: 6, buckets: 6210 }, control: { k: 5, buckets: 10400 }, rule: 'round 12\'s scales, kept: changing them would break the attribution to round 12' },
  reader: S12.reader, combine: S12.combine, specs: S12.specs, seam: S12.seam, doubt: S12.doubt, tolRule: S12.tolRule, budget: S12.budget, handoff: S12.handoff, taus: S12.taus, k: S12.k, W: S12.W, n0: S12.n0, poolForPrior: S12.poolForPrior,
  vertex7: 'form (a), round 10\'s int8 ONNX, unchanged, run on the laptop CPU after the seal; its eight class offsets (offsets.v7) are applied to its commit logits by src/calib.mjs shiftLogits in the page, the command line and the scorer',
  dev, devNotes: ['Validation only (data/commit-val.json, 800 balanced decisions of 40 repositories; data/commit-val-natural.json, 2,000 natural-mix records of the same repositories). Round 12\'s sealed femtos and the two frozen tests of rounds 11 and 12 were read, before this seal, as TRANSFER CHECKS of the prior correction (it lifted every arm 6 to 12 points on three disjoint sets of repositories); the round-13 test was not read.', 'raw = the femto as it comes; withD0 = with the zero-parameter offsets of its targets\' prior; fittedCV = offsets fitted on the validation decisions by balanced log-loss, read by 4-fold cross-validation over repositories.', 'The control family (round 10\'s leaf, FMT7) was used for the fast comparisons (a1 to a3, v0); the FULL topology that ships for the selection (b1 to b3).'],
};
fs.writeFileSync('tools/sealed-r13.json', JSON.stringify(out, null, 1));
if (!DRAFT) fs.writeFileSync('out/dev13/constants-rows.json', JSON.stringify({ dev, pack, offsets }, null, 1));
console.log('tools/sealed-r13.json', DRAFT ? '(DRAFT)' : '', 'offsets.v7', JSON.stringify(offsets.v7), 'offsets.dist', JSON.stringify(offsets.dist), 'recipe', chosen.name, sA, sLA);
