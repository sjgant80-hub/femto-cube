// fit-open.mjs — ROUND 9. Fits, on the laptop CPU, the commit lane's femto for every ARM of the round on the same data and the same targets, so each piece is isolated.
// usage: node tools/fit-open.mjs <ARM> [<ARM> ...]      env FC_HARD=1 hard labels (the pre-seal VAL development and the C6 hard arm), FC_ROWS=n first n training rows, FC_EP=epochs
//   FULL     the open cube's femto: 8 vertices — subject words, the FILES SUB-CUBE (8 leaves: paths, extensions, top dirs, A/M/D counts, test split, maintenance files, docs, names),
//            the DIFF, the FORGE (labels + issue titles), body, author, subject characters, subject order; joint JEPA-style training (round 8's recipe, one fold deeper), GEP on the cube
//   FLAT     FULL with the files vertex as ONE flat node reading the eight files sub-views in one bag, at the same bytes                  (C21: recursion)
//   NODIFF   FULL with the diff vertex reading the subject's surface instead, at the same bytes                                          (C22: the diff view)
//   NOFORGE  FULL with the forge vertex reading round 8's shape view instead, at the same bytes                                          (ablation: the forge view)
//   R8       round 8's FULL cube (its 8 views, its node sizes) refitted on round 9's data                                               (ablation: everything new at once)
//   S1       one femto reading every round-9 observation in one bag, at the same bytes                                                 (the best single femto; C6 hard vs distilled)
// The recipe (H = 8, 8 epochs, lamV 0.5, JEPA predictors 0.03 on cube edges, GEP beta 4 / gamma 2 / coast 0.05) is round 8's, unchanged. Nothing here is chosen on a test item.
import fs from 'node:fs';
import { pack, unpack, predict, CUBE_GEP } from '../src/femto.mjs';
import { LANE_LABELS } from '../src/gate.mjs';
import { J, T_SOFT, ALPHA } from './fit-lib.mjs';
import { softmax } from './cube-lib.mjs';
import { prepOpen, trainOpen, openModel } from './open-lib.mjs';

const H = 8, EPOCHS = +(process.env.FC_EP || 8), HARD = !!process.env.FC_HARD, ROWS = +(process.env.FC_ROWS || 0), GEP = { beta: 4, gamma: 2, coast: 0.05 };
const FILES_SUB = { leaves: [[11, 160], [12, 48], [13, 96], [14, 24], [15, 16], [16, 24], [17, 16], [18, 144]].map(([view, D]) => ({ view, D })) };
const V = (view, D) => ({ view, D });
export const SPECS = {
  FULL: [V(0, 400), FILES_SUB, V(9, 400), V(10, 160), V(6, 240), V(7, 16), V(2, 200), V(1, 136)],
  FLAT: [V(0, 400), V(19, 528), V(9, 400), V(10, 160), V(6, 240), V(7, 16), V(2, 200), V(1, 136)],
  NODIFF: [V(0, 400), FILES_SUB, V(3, 400), V(10, 160), V(6, 240), V(7, 16), V(2, 200), V(1, 136)],
  NOFORGE: [V(0, 400), FILES_SUB, V(9, 400), V(5, 160), V(6, 240), V(7, 16), V(2, 200), V(1, 136)],
  R8: [V(0, 480), V(4, 480), V(5, 192), V(7, 16), V(6, 288), V(2, 288), V(1, 240), V(3, 96)],
  S1: [V(20, 2080)],
  S1R8: [V(8, 2080)], // development only: one femto reading round 8's observations in one bag (no diff, no forge)
};
// THE SUB-CUBE RECIPE (fixed before the seal on validation, disclosed in CLAIMS.md): a sub-cube's leaves are trained THROUGH their vertex only — no solo decode of each leaf (lamL 0) and no
// predictors on the sub-cube's own edges (subPred false). Round 8's recipe applied one level down cost 1.45 and 0.65 points of validation accuracy (hard labels, 20,000 rows). It applies to
// every arm (a no-op for arms without a sub-cube), so the arms still differ in one piece only. The development variants are kept below so the disclosure can be re-run.
const SUB = { lamL: 0, subPred: false };
const OPTS = { 'FULL-R8RECIPE': { lamL: 0.5, subPred: true }, 'FULL-L0': { lamL: 0, subPred: true }, 'FULL-NP': { lamL: 0.5, subPred: false } };
for (const k of Object.keys(OPTS)) SPECS[k] = SPECS.FULL;
const arms = process.argv.slice(2);
if (arms.length) {
  const labels = LANE_LABELS.commit, K = labels.length;
  const train0 = J('data/commit-train.json'), train = ROWS ? train0.slice(0, ROWS) : train0, val = J('data/commit-val.json'), pool = HARD || ROWS ? [] : J('data/commit-pool.json');
  const T = HARD ? null : J('out/teacher/vertex7.json');
  const texts = [...train.map((r) => r.text), ...pool.map((p) => p.text)];
  const hardT = train.map((r) => { const h = new Array(K).fill(0); h[labels.indexOf(r.label)] = 1; return h; });
  const targets = HARD ? hardT : [...train.map((r, i) => softmax(T.commit_train_logits[i], T_SOFT).map((v, k) => ALPHA * v + (1 - ALPHA) * hardT[i][k])), ...pool.map((_, i) => softmax(T.commit_pool_logits[i], T_SOFT))];
  const dir = HARD ? 'out/arms9-hard' : 'out/arms9'; fs.mkdirSync(dir, { recursive: true });
  for (const arm of arms) {
    const spec = SPECS[arm]; if (!spec) throw new Error('no arm ' + arm);
    const t0 = Date.now(), idx = prepOpen(texts, spec);
    const params = trainOpen({ spec, H, K, idx, targets, lamV: arm.startsWith('S1') ? 0 : 0.5, lamA: arm.startsWith('S1') ? 0 : 0.03, epochs: EPOCHS, seed: 41, ...SUB, ...(OPTS[arm] || {}) });
    const bytes = pack(openModel({ spec, H, K, params, ...GEP })); if (!bytes) throw new Error('could not pack ' + arm);
    const m = unpack(bytes); let ok = 0; // evaluate what ships
    for (const r of val) if (labels[predict(m, [], r.text).top] === r.label) ok++;
    fs.writeFileSync(`${dir}/${arm}.fmt`, bytes);
    const rep = { arm, bytes: bytes.length, val: +(ok / val.length).toFixed(4), rows: texts.length, hard: HARD, epochs: EPOCHS, seconds: Math.round((Date.now() - t0) / 1000) };
    fs.writeFileSync(`${dir}/${arm}.json`, JSON.stringify(rep));
    console.log(JSON.stringify(rep));
  }
}
