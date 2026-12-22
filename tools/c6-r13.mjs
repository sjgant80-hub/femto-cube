// c6-r13.mjs — ROUND 13 (tools/c6-r10.mjs; the scaffold and config files are round 10's, unchanged, so nothing is refitted for them). The two numbers C6 compares, per lane: the femto trained on HARD labels against the same recipe DISTILLED from the
// GPU teacher, both scored on the held-out FRESH test, and out/fit-report.json in the shape scripts/run.mjs reads (unchanged). The rule was fixed before the seal (CLAIMS.md):
//   commit    the shipped femto (out/femtos/commit.fmt, distilled from vertex 7, prior matched) against the same femto on hard labels (out/arms13/HARD.fmt), both read by their forced answer
//   scaffold  round 8's S0 recipe: the shipped file (distilled; unchanged) against the same recipe on hard labels (out/arms10/scaffold-S0-hard.fmt, round 10's refit, which reproduced round 8's validation 0.6834)
//   config    the round 4-8 monolith: the shipped file (hard; unchanged) against the same recipe distilled from round 8's config teacher (out/arms10/config-distill.fmt, round 10's refit)
import fs from 'node:fs';
import { unpack, predict } from '../src/femto.mjs';
import { inspect8 } from '../src/sedenion.mjs';
import { LANE_LABELS } from '../src/gate.mjs';
import { feat, J } from './fit-lib.mjs';
// a sedenion femto may refuse: C6 compares what the two recipes LEARNED, so both are read by the answer they would give (the forced answer), the refusal set aside
const acc = (m, lane, rows) => rows.filter((r) => LANE_LABELS[lane][m.sed === 1 ? inspect8(m, r.text).top : predict(m, feat(lane, r.text, m.D), r.text)?.top] === r.label).length / rows.length;
const load = (f) => unpack(new Uint8Array(fs.readFileSync(f)));
const test = { commit: J('data/commit-test.json'), scaffold: J('data/scaffold-test-flat.json'), config: J('data/config-test.json') };
const old = J('rounds/r10/out/fit-report.json'), V7 = J('out/vertex7-answers.json');
const v7acc = (set, rows, lane) => rows.filter((r) => LANE_LABELS[lane][V7[set][r.id].indexOf(Math.max(...V7[set][r.id]))] === r.label).length / rows.length;
const fr = {
  commit: { bestHard: { file: 'out/arms13/HARD.fmt', test: +acc(load('out/arms13/HARD.fmt'), 'commit', test.commit).toFixed(4) }, bestDistill: { file: 'out/femtos/commit.fmt', test: +acc(load('out/femtos/commit.fmt'), 'commit', test.commit).toFixed(4) },
    teacher: { base: 'vertex 7: roberta-large, two heads, retrained on hundreds of repositories in round 10 (int8 ONNX ships; unchanged this round)', val_acc: old.commit.teacher.val_acc, test_acc: +v7acc('commit-test', test.commit, 'commit').toFixed(4), seconds: old.commit.teacher.seconds } },
  scaffold: { bestHard: { file: 'out/arms10/scaffold-S0-hard.fmt', test: +acc(load('out/arms10/scaffold-S0-hard.fmt'), 'scaffold', test.scaffold).toFixed(4) }, bestDistill: { file: 'out/femtos/scaffold.fmt', test: +acc(load('out/femtos/scaffold.fmt'), 'scaffold', test.scaffold).toFixed(4) },
    teacher: { base: old.scaffold.teacher.base, val_acc: old.scaffold.teacher.val_acc, test_acc: +v7acc('scaffold-test', test.scaffold, 'scaffold').toFixed(4) } },
  config: { bestHard: { file: 'out/femtos/config.fmt', test: +acc(load('out/femtos/config.fmt'), 'config', test.config).toFixed(4) }, bestDistill: { file: 'out/arms10/config-distill.fmt', test: +acc(load('out/arms10/config-distill.fmt'), 'config', test.config).toFixed(4) }, teacher: old.config.teacher },
  reproduced: old.reproduced,
};
fs.writeFileSync('out/fit-report.json', JSON.stringify(fr, null, 1));
console.log(JSON.stringify(fr));
