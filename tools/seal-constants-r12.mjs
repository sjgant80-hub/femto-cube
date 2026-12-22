// seal-constants-r12.mjs — ROUND 12. Writes tools/sealed-r12.json: the arms, the specs, the packing rule, the seam's and the doubt head's constants, the tolerance rule, the coordinator's k and W, the selection rules and the PRE-SEAL DEVELOPMENT numbers (validation only: the 800
// balanced commit decisions of 40 held-out repositories plus the 1,482 natural-mix records of the same repositories, scored by class), read from the development femtos (out/dev12/*.fmt, out/diag11/*.fmt) so nothing is copied by hand. Run once, before scripts/seal.mjs.
// THE SELECTION RULES (written here, before the sealed fits, and applied by this script, not by hand):
//   bucket scale of the SEDENION arms   the scale k (times round 10's 2,080 buckets) in {1.5, 2, 2.5, 3, 4} whose 16-number femto, packed by the rule below to round 10's 16,867 bytes, has the highest mean of its validation accuracy and its class-macro accuracy on the natural records
//   bucket scale of the CONTROL R10P    the same, in {2, 3, 4, 5, 6}, for round 10's own 8-number leaf: the control is given its best, not a convenient one
//   the grid (both)                     the grid (a snap of 1, 2, 3, ... int8 units, symmetric rounding, bias corrected over training records) whose LIGHT-coded file is CLOSEST to 16,867 bytes within the 95-105 % of equal bytes (none: the finest at most 105 %): no accuracy is read
import fs from 'node:fs';
import { LANE_LABELS } from '../src/gate.mjs';
import * as light from '../vendor/light/codec.mjs';
import { unpack, pack } from '../src/femto.mjs';
import { pack8, DEFAULT_A } from '../src/sedenion.mjs';
import { packModel, sampleTexts, chooseSnap } from './pack-lib.mjs';
import { evalSets } from './rd-r12.mjs';
import { ARMS, BYTES } from './arms-r12.mjs';
import { SPECS } from './specs-r12.mjs';
import { BUDGET } from './sed2-lib.mjs';
const CLS = LANE_LABELS.commit, texts = sampleTexts();
const bytesOf = (m) => (m.sed === 1 ? pack8({ ...m, coded: 1 }).length : light.encode(pack(m), null).bytes.length);
const CAND = [ // [file, family, scale of round 10's R8 spec (2,080 buckets), note]
  ['out/diag11/x2_sed.fmt', 'sed16', 1], ['out/dev12/s125.fmt', 'sed16', 1.25], ['out/diag11/a_s3.fmt', 'sed16', 1.5], ['out/dev12/s15b.fmt', 'sed16-seed42', 1.5], ['out/dev12/s175.fmt', 'sed16', 1.75], ['out/dev12/s2.fmt', 'sed16', 2], ['out/diag11/a_s5.fmt', 'sed16', 2.5], ['out/dev12/s3.fmt', 'sed16', 3], ['out/dev12/s4.fmt', 'sed16', 4],
  ['out/dev12/c2.fmt', 'r10p', 2], ['out/dev12/c3.fmt', 'r10p', 3], ['out/dev12/c4.fmt', 'r10p', 4], ['out/dev12/c5.fmt', 'r10p', 5], ['out/dev12/c6.fmt', 'r10p', 6], ['out/dev12/o3.fmt', 'oct-lift', 3],
  ['out/arms10-hard/R8_bal.fmt', 'r10-shipped-recipe-hard', 1], ['rounds/r10/out/femtos/commit.fmt', 'r10-shipped', 1]];
const CACHE = 'out/dev12/constants-rows.json'; // the development femtos are packed and scored once (about ten minutes); --cached reads the rows back
const rows = process.argv.includes('--cached') ? JSON.parse(fs.readFileSync(CACHE, 'utf8')) : [];
for (const [file, family, k] of process.argv.includes('--cached') ? [] : CAND) {
  if (!fs.existsSync(file)) { rows.push({ file, family, k, missing: true }); continue; }
  const m0 = unpack(new Uint8Array(fs.readFileSync(file))), buckets = m0.nodes.flatMap((v) => (v.nodes === undefined ? [v] : v.nodes)).reduce((a, l) => a + l.D, 0);
  let snap = 1, m = m0; // the shipped round-10 files (family r10-...) are counted as they ship; every other candidate is packed by the rule
  if (!family.startsWith('r10-')) { const c = chooseSnap(m0, bytesOf, texts, BYTES); snap = c.snap; m = c.model; }
  const e = evalSets(m), r = { file, family, k, buckets, snap, lightBytes: bytesOf(m), val: +e.val.acc.toFixed(4), natMacro: +e.nat.macro.toFixed(4), mean: +((e.val.acc + e.nat.macro) / 2).toFixed(4) };
  rows.push(r); console.log(JSON.stringify(r));
}
if (!process.argv.includes('--cached')) fs.writeFileSync(CACHE, JSON.stringify(rows));
const best = (fam, ks) => { const c = rows.filter((r) => r.family === fam && ks.includes(r.k) && !r.missing).sort((a, b) => b.mean - a.mean || a.k - b.k); return c.length ? c[0] : null; };
const pickSed = best('sed16', [1.5, 2, 2.5, 3, 4]), pickR10P = best('r10p', [2, 3, 4, 5, 6]);
const out = {
  round: 12, substrate: 'topology', bytes: BYTES, equalBytes: [0.95, 1.05],
  reader: { a: [...DEFAULT_A], name: 'e1 + e10', stateScale: 32, H: 16 },
  leaf: { sedenion: '16 numbers a bucket (h = 16), no lift', lift: 'built, tested and measured (octonion leaf, h = 8, lifted by the vertices\' golden roles): not chosen, see dev rows', control: 'round 10\'s own leaf: 8 numbers a bucket, 8-dimensional state, no reader' },
  packing: { rule: 'the grid (a snap of 1, 2, 3, ... int8 units, symmetric rounding, the leaves\' biases corrected over every 40th class-balanced training record) whose LIGHT-coded file is closest to 16,867 bytes within 95-105 % (none: the finest at most 105 %); a tie goes to the finer grid', codec: 'vendor/light/codec.mjs (LIGHT, Thomas Frumkin), no dictionary, integer only', canonical: 'unpack re-encodes the decoded body and refuses any stream that is not the canonical one' },
  scales: { rule: 'the highest mean of validation accuracy (800 balanced decisions) and class-macro accuracy on 1,482 natural-mix records of the same 40 repositories, each at the grid the packing rule gives it', sedenion: pickSed && { k: pickSed.k, specScale: pickSed.k * 2, buckets: pickSed.buckets, mean: pickSed.mean }, control: pickR10P && { k: pickR10P.k, buckets: pickR10P.buckets, mean: pickR10P.mean } },
  armsDefined: ARMS, specs: Object.fromEntries(['R8', 'SED', 'F1', 'F3'].map((k) => [k, SPECS[k].map((v) => (v.leaves ? { cube: v.leaves.map((l) => [l.view, l.D]) } : [v.view, v.D]))])),
  combine: { mode: 'GEP', beta: 4, gamma: 2, coast: 0.05, topo: 1 }, recipe: { epochs: 8, seed: 41, lamV: 0.5, lamA: 0.03, lr: 0.04, clip1: 3, clip2: 4, alpha: 0.5, T: 2, classBalanced: true, repositories: 500 },
  seam: { rule: 'refuses when 65536 * |lit|^2 <= tol * (|lit|^2 + |shadow|^2), exact integers (src/sedenion.mjs), unchanged from round 11', training: 'SelectiveNet risk (alpha 0.5) centred on the running risk, the lit share regressed on the femto\'s own correctness (lamB 1, on the mean state and on every vertex, lamBV 1), coverage regulated by the running accuracy clamped to [0.4, 0.9] with pressure lamC 32; off in epoch 0 (warm-up): unchanged from round 11' },
  doubt: { statistics: ['the shadow\'s share of the state', 'mutual information between the eight vertices\' answers', 'the share of the vertices that dissent from the answer', 'the mean entropy of the vertices\' own answers', 'the mean top probability of the vertices\' own answers', 'the lit spread of the vertex states around the state, over |state|^2', 'the shadow spread, over |state|^2'], head: 'ridge logistic regression (L2 = 1 on standardised statistics, Newton) of "the answer is wrong" on the 800 validation decisions, never on a training record or a test item; stored as float32 (tools/doubt-lib.mjs)', judged: 'C-SHADOW: AUC >= 0.70 and above the answer\'s own top probability and entropy on the 240 fresh commit decisions' },
  tolRule: `tol = the largest multiple of 1/256 (times 65536) whose refused share of the 800 commit validation decisions is at most ${BUDGET}: the share round 10's online coordinator handed over on the same decisions (unchanged from round 11)`, budget: BUDGET,
  handoff: { commit: 'the femto\'s refusals only (the seam), for the arms that have one; round 10\'s online entropy coordinator for R10, R10P, +SED and the BES control', scaffold: 'round 10\'s gate and coordinator, unchanged', config: 'never goes to vertex 7 (an exact validator)' },
  taus: { commit: 0, scaffold: 0, config: 0 }, k: 0.25, W: 64, n0: 16, poolForPrior: 5000, vertex7: 'form (a), round 10\'s int8 ONNX, unchanged; it reads the round-10 record, the diff-shape segment stripped',
  dev: rows,
  devNotes: [
    'Hard labels, 8 epochs, round 10\'s recipe, the 500 training repositories; every figure below is validation only. Each grid row is the grid the packing rule gives at 16,867 bytes.',
    'A first version of the packing rounded with Math.round (half up), which moved every weight sitting on a half step upward when the grid step was even: round 10\'s femto lost two points at even steps and the sedenion femto gained one by luck. The rounding is symmetric now and the biases are corrected; the curves are smooth.',
    'At equal bytes the packing is worth about the same to round 10\'s leaf as to the sedenion leaf: the number of stored weights decides, not the shape of the leaf.',
    'Quantisation-aware training (a grid of 7, 15 or 31 levels from epoch 4) was built and measured on three models: the LIGHT-coded files were 24-25 KB for 3,100-4,200 buckets, not smaller than the post-training grid, and not more accurate. It is in tools/sed2-lib.mjs and was not used.',
    'The octonion lift (8-number leaves, the vertices\' golden roles lifting them into the sedenion) was built and tested in src/sedenion.mjs: at 6,240 buckets it is a point below round 10\'s own leaf at the same size (o3 against c3). It is not used.',
  ],
};
fs.writeFileSync('tools/sealed-r12.json', JSON.stringify(out, null, 1) + '\n');
console.log(JSON.stringify({ pickSed, pickR10P }));
