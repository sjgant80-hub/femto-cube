// seal-constants-r11.mjs — ROUND 11. Writes tools/sealed-r11.json: the arms, the specs, the seam's constants, the tolerance rule, the coordinator's k and W, and the PRE-SEAL DEVELOPMENT numbers (validation only: 800 commit decisions of 40 held-out
// repositories, scored like the test) that the design was chosen on, read from out/dev11/*.recs.json so nothing is copied by hand. Run once, before scripts/seal.mjs.
import fs from 'node:fs';
import { LANE_LABELS } from '../src/gate.mjs';
import { SPECS } from './specs-r11.mjs';
import { ARMS } from './arms-r11.mjs';
import { at, chooseTol, BUDGET, leavesOf } from './sed-lib.mjs';
import { DEFAULT_A } from '../src/sedenion.mjs';
const CLS = LANE_LABELS.commit, J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
// [dev run, the arm it stands for, spec, targets, per-vertex doubt]
const DEV = [['d1_sed', 'SED', 'SED', 'hard', 0], ['d10_abs_bv', 'ABS', 'SED', 'hard', 1], ['d4_abs', 'ABS (no per-vertex doubt)', 'SED', 'hard', 0], ['d5_f1', 'FOLD (no per-vertex doubt)', 'F1', 'hard', 0], ['d12_f1_bv', 'FOLD', 'F1', 'hard', 1],
  ['d6_f2', 'FULL candidate F2 (no per-vertex doubt)', 'F2', 'hard', 0], ['d9_f2_bv', 'FULL candidate F2', 'F2', 'hard', 1], ['d11_f3_bv', 'FULL', 'F3', 'hard', 1], ['d8_abs_bin', 'ABS, distilled, binary correctness', 'SED', 'distilled', 0], ['d7_abs_soft', 'ABS, distilled, soft correctness', 'SED', 'distilled', 0]];
const dev = DEV.map(([name, arm, spec, targets, lamBV]) => {
  const R = J(`out/dev11/${name}.recs.json`), tol = chooseTol(R, CLS), a = at(R, tol / 65536, CLS), g = at(R, -1, CLS), k = (c) => (a.perClass[c][0] + a.perClass[c][1]) / a.perClass[c][3];
  return { name, arm, spec, targets, perVertexDoubt: !!lamBV, bytes: null, guessAccuracy: g.accGuess, doubtAUC: a.aucDoubt, shadowAUC: a.aucShadow, entropyAUC: a.aucEntropy, rho: +(tol / 65536).toFixed(4), refusedShare: a.refusedShare, accuracyOfTheAnswered: a.accAnswered, entropyAccuracyOfTheAnsweredAtTheSameShare: a.entropyAccAnswered, perfRightOrRefused: +k('perf').toFixed(3), refactorRightOrRefused: +k('refactor').toFixed(3), perClassGuess: Object.fromEntries(CLS.map((c) => [c, +(R.filter((r) => r.label === c && r.hit).length / R.filter((r) => r.label === c).length).toFixed(3)])) };
});
const specs = Object.fromEntries(['SED', 'F1', 'F3'].map((k) => [k, SPECS[k].map((v) => (v.leaves ? { cube: v.leaves.map((l) => [l.view, l.D]) } : [v.view, v.D]))]));
const out = {
  round: 11, substrate: 'topology',
  reader: { a: [...DEFAULT_A], name: 'e1 + e10', annihilator: 'span of e7 + e12, e13 - e6, e5 + e14, e15 - e4 (four-dimensional)', stateScale: 32, H: 16 },
  combine: { mode: 'GEP', beta: 4, gamma: 2, coast: 0.05, topo: 1 }, recipe: { epochs: 8, seed: 41, lamV: 0.5, lamA: 0.03, lr: 0.04, clip1: 3, clip2: 4, alpha: 0.5, T: 2, classBalanced: true, repositories: 500 },
  arms: ARMS, specs, leaves: Object.fromEntries(['SED', 'F1', 'F3'].map((k) => [k, leavesOf(SPECS[k]).length])), equalBytes: [0.95, 1.05], round10CommitBytes: 16867,
  seam: { rule: 'refuses when 65536 * |lit|^2 <= tol * (|lit|^2 + |shadow|^2), exact integers (src/sedenion.mjs)', training: 'SelectiveNet risk (alpha 0.5) centred on the running risk, the lit share regressed on the femto\'s own correctness (lamB 1, on the mean state and on every vertex, lamBV 1), coverage regulated by the running accuracy clamped to [0.4, 0.9] with pressure lamC 32; the seam is off in epoch 0 (warm-up)' },
  tolRule: `tol = the largest multiple of 1/256 (times 65536) whose refused share of the 800 commit validation decisions is at most ${BUDGET}: the share round 10's online coordinator handed over on the same decisions (out/coordinator.json of round 10, commitRate 0.515)`, budget: BUDGET,
  handoff: { commit: 'the femto\'s refusals only (the seam), for the arms that have one; round 10\'s online entropy coordinator for R10, +SED and the BES control', scaffold: 'round 10\'s gate and coordinator, unchanged', config: 'never goes to vertex 7 (an exact validator)' },
  taus: { commit: 0, scaffold: 0, config: 0, rule: 'round 10\'s floors, unchanged: the commit floor is 0, so a decision leaves the femto only by refusing' },
  k: 0.25, W: 64, n0: 16, poolForPrior: 5000, vertex7: 'form (a), round 10\'s int8 ONNX, unchanged (same 500 repositories, same recipe); it reads the round-10 record, the diff-shape segment stripped',
  fullPlacementRule: 'the placement of the diff-shape cube in FULL (F2: it replaces the shape-of-the-file-list vertex; F3: it replaces the surface vertex) was chosen on validation by the highest accuracy of the answered decisions at the budget, written after the first development numbers were seen and before the seal',
  dev,
  devNotes: [
    'The first seam objective (SelectiveNet\'s risk without its baseline term, coverage penalty 1) collapsed: the femto refused every decision (coverage 0.0005). The gradient was centred on the running risk, the coverage pressure raised to 32, and the seam was made an exact rule on the lit share; every number above comes from the repaired objective.',
    'At equal bytes the sedenion femto (+SED) is below round 10\'s R8 on validation: 47.0 % against 50.0 % with hard labels. Distillation costs the commit femto about the same again (round 10 saw 48.9 % against 50.0 %).',
    'The plain entropy of the answer ranks the femto\'s errors about as well as the learned doubt does (AUC 0.74-0.77 against 0.66-0.75) and picks the decisions to hand over slightly better at the same budget.',
    'tools/dev-r11.mjs reads validation only. The dry run of scripts/run-r11.mjs (R11_DRY=1) reads round 10\'s frozen test, which is already seen, and never the fresh test.',
  ],
};
fs.writeFileSync('tools/sealed-r11.json', JSON.stringify(out, null, 1) + '\n');
console.log(dev.map((d) => `${d.name.padEnd(12)} ${d.arm.padEnd(34)} guess ${d.guessAccuracy} doubtAUC ${d.doubtAUC} accAns ${d.accuracyOfTheAnswered} ent ${d.entropyAccuracyOfTheAnsweredAtTheSameShare} perf ${d.perfRightOrRefused} ref ${d.refactorRightOrRefused}`).join('\n'));
