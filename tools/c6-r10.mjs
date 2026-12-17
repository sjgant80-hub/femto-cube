// c6-r10.mjs — ROUND 10 (round 9's tools/c6-r9.mjs; the commit pair is now fitted on the round-10 substrate). The two numbers C6 compares, per lane: the single femto trained on HARD labels against the same recipe DISTILLED from the GPU teacher, both read on the
// held-out test, and out/fit-report.json in the shape scripts/run.mjs reads (unchanged). The rule was fixed before the seal (CLAIMS.md):
//   commit    S1 (one femto reading every observation in one bag, at the cube's bytes) on the shipped substrate: out/arms10-hard/S1_bal.fmt against out/arms10/S1_bal.fmt (distilled from vertex 7)
//   scaffold  round 8's S0 recipe: the shipped file (distilled; round 8, unchanged) against the same recipe on hard labels, refitted here (it must reproduce round 8's validation 0.6834)
//   config    the round 4-8 monolith: the shipped file (hard; unchanged) against the same recipe distilled from round 8's config teacher, refitted here (validation 0.9902; the 0.9918 in
//             round 8's report is round 6's entry, distilled from round 6's teacher, whose logits were not kept)
import fs from 'node:fs';
import { pack, unpack, predict, quantizeHidden } from '../src/femto.mjs';
import { LANE_LABELS } from '../src/gate.mjs';
import { feat, J, softmax, fitHidden, T_SOFT, ALPHA } from './fit-lib.mjs';
import { prep, trainCube, cubeModel } from './cube-lib.mjs';
const acc = (m, lane, rows) => rows.filter((r) => LANE_LABELS[lane][predict(m, feat(lane, r.text, m.D), r.text).top] === r.label).length / rows.length;
const load = (f) => unpack(new Uint8Array(fs.readFileSync(f)));
fs.mkdirSync('out/arms10', { recursive: true });
// scaffold: S0 on hard labels, round 8's recipe (tools/fit-cube.mjs: one node, view 0, D 1472, H 8, 8 epochs, seed 41, training rows only)
const sTrain = J('data/scaffold-train.json'), sL = LANE_LABELS.scaffold, sNodes = [{ view: 0, D: 1472 }];
const sHard = cubeModel({ nodes: sNodes, H: 8, K: 8, params: trainCube({ nodes: sNodes, H: 8, K: 8, idx: prep(sTrain.map((r) => r.text), sNodes), targets: sTrain.map((r) => sL.map((l) => (l === r.label ? 1 : 0))), epochs: 8, seed: 41 }) });
const sHardU = unpack(pack(sHard)); fs.writeFileSync('out/arms10/scaffold-S0-hard.fmt', pack(sHard));
// config: the monolith distilled (tools/fit-gep.mjs: D 1024, H 15, seed 41, teacher logits of round 8's roberta-base config teacher)
const cTrain = J('data/config-train.json'), cPool = J('data/config-pool.json'), cL = LANE_LABELS.config, T = J('out/teacher/teacher-config.json');
const rows = [...cTrain.map((r, i) => { const h = cL.map((l) => (l === r.label ? 1 : 0)); return { idx: feat('config', r.text, 1024), t: softmax(T.train_logits[i], T_SOFT).map((v, k) => ALPHA * v + (1 - ALPHA) * h[k]) }; }),
  ...cPool.map((p, i) => ({ idx: feat('config', typeof p === 'string' ? p : p.text, 1024), t: softmax(T.pool_logits[i], T_SOFT) }))];
const cDist = quantizeHidden(fitHidden(rows, 9, 1024, 15, 41), 9, 1024, 15); fs.writeFileSync('out/arms10/config-distill.fmt', pack(cDist));
const val = { scaffold: J('data/scaffold-val.json'), config: J('data/config-val.json') };
const check = { scaffoldHardVal: +acc(sHardU, 'scaffold', val.scaffold).toFixed(4), configDistillVal: +acc(unpack(pack(cDist)), 'config', val.config).toFixed(4) };
console.log('validation:', check, '(scaffold hard must reproduce round 8: 0.6834)');
if (check.scaffoldHardVal !== 0.6834) throw new Error('the scaffold hard femto does not reproduce round 8');
const test = { commit: J('data/commit-test.json'), scaffold: J('data/scaffold-test-flat.json'), config: J('data/config-test.json') };
const V7 = J('out/teacher/vertex7.json');
const fr = {
  commit: { bestHard: { file: 'out/arms10-hard/S1_bal.fmt', test: +acc(load('out/arms10-hard/S1_bal.fmt'), 'commit', test.commit).toFixed(4) }, bestDistill: { file: 'out/arms10/S1_bal.fmt', test: +acc(load('out/arms10/S1_bal.fmt'), 'commit', test.commit).toFixed(4) }, teacher: { base: 'vertex 7: roberta-large, two heads, retrained on hundreds of repositories (int8 ONNX ships)', val_acc: V7.commit_val_acc, test_acc: V7.commit_test_acc, seconds: V7.seconds } },
  scaffold: { bestHard: { file: 'out/arms10/scaffold-S0-hard.fmt', test: +acc(sHardU, 'scaffold', test.scaffold).toFixed(4) }, bestDistill: { file: 'out/femtos/scaffold.fmt', test: +acc(load('out/femtos/scaffold.fmt'), 'scaffold', test.scaffold).toFixed(4) }, teacher: { base: 'vertex 7: roberta-large, two heads, retrained on hundreds of repositories (int8 ONNX ships)', val_acc: V7.scaffold_val_acc, test_acc: V7.scaffold_test_acc } },
  config: { bestHard: { file: 'out/femtos/config.fmt', test: +acc(load('out/femtos/config.fmt'), 'config', test.config).toFixed(4) }, bestDistill: { file: 'out/arms10/config-distill.fmt', test: +acc(unpack(pack(cDist)), 'config', test.config).toFixed(4) }, teacher: { base: 'roberta-base (round 8\'s config teacher; the config lane is decided by an exact validator and never goes to vertex 7)', val_acc: T.val_acc, test_acc: null } },
  reproduced: check,
};
fs.writeFileSync('out/fit-report.json', JSON.stringify(fr, null, 1));
console.log(JSON.stringify(fr));
