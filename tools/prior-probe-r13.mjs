// prior-probe-r13.mjs — ROUND 13, PRE-SEAL DEVELOPMENT. The probe that found the cause of round 12's distillation cost, kept as a tool so the finding can be re-run. Round 12's sealed femtos (rounds/r12/out/arms12*, hard-label pilots arms12-hard, the control R10P, round 10's shipped
// femto) are scored on validation (800 balanced decisions of 40 repositories; 2,000 natural-mix records of the same repositories) and, as TRANSFER CHECKS of the correction (never to choose anything), on the two frozen tests of rounds 11 and 12; each in four settings:
//   raw        the femto as it comes
//   trainprior the ZERO-PARAMETER offsets of the prior its targets carried (tools/calib-lib.mjs priorOffsets; no validation or test item is read to set them)
//   tuned      eight offsets tuned by coordinate ascent on the validation accuracy (read for comparison only: the sealed rule is the zero-parameter one)
//   natural    the offsets that move the balanced prior to the natural mix of the natural-mix validation (what a user whose history is not balanced would want)
// and vertex 7's own logits (out/teacher/vertex7.json) the same way on the validation and the frozen tests of rounds 8 to 10. The round-13 fresh test is not read. Writes out/dev13/prior-probe.json.
// usage: node --max-old-space-size=4000 tools/prior-probe-r13.mjs
import fs from 'node:fs';
import { unpack, predict } from '../src/femto.mjs';
import { unpack8, inspect8 } from '../src/sedenion.mjs';
import { LANE_LABELS } from '../src/gate.mjs';
import { J } from './fit-lib.mjs';
import { priorOffsets, accuracy } from './calib-lib.mjs';
import os from 'node:os';
try { os.setPriority(process.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch (e) { /* not allowed here: normal priority */ } // a good neighbour: the laptop is shared, a local model must never wait for this job
const CLS = LANE_LABELS.commit, K = 8;
const sets = { val: J('data/commit-val.json'), r12test: J('data/r12-commit-test.json'), r11test: J('data/r11-commit-test.json') }, valNat = J('data/commit-val-natural.json');
const S = J('tools/sealed-r13.json'), dTrainDist = S.offsets.r12, dTrainHard = S.offsets.hard;
const natShare = (() => { const c = new Array(K).fill(0); for (const r of valNat) c[CLS.indexOf(r.label)]++; return c.map((v) => v / valNat.length); })();
const piTrain = dTrainHard.map((d) => Math.exp(-d) / K), sT = piTrain.reduce((a, b) => a + b, 0), dNat = natShare.map((p, k) => Math.log(p) - Math.log(piTrain[k] / sT));
const rowsOf = (m, rs, fam) => rs.map((r) => { const o = fam === 8 ? inspect8(m, r.text) : predict(m, [], r.text); return { z: o.probs.map((p) => Math.log(p + 1e-12)), y: CLS.indexOf(r.label) }; });
function tune(L) { const d = new Array(K).fill(0); let best = accuracy(L, d).acc; for (let pass = 0; pass < 6; pass++) for (let k = 0; k < K; k++) { let bk = d[k]; for (let s = -3; s <= 3.001; s += 0.1) { const t = d.slice(); t[k] = s; const a = accuracy(L, t).acc; if (a > best + 1e-9) { best = a; bk = s; } } d[k] = bk; } return d; }
const zero = new Array(K).fill(0), r4 = (x) => +x.toFixed(4), out = { femtos: {}, vertex7: {}, notes: ['transfer checks read round 11\'s and round 12\'s frozen tests; the round-13 fresh test is not read', 'tuned = offsets tuned on the validation accuracy, for comparison; the sealed rule is the zero-parameter one'] };
const ARMS = [['R10 shipped (round 10)', 'rounds/r10/out/femtos/commit.fmt', 7, 'dist'], ['R10P distilled', 'rounds/r12/out/arms12/R10P.fmt', 7, 'dist'], ['R10P hard', 'out/arms12-hard/R10P.fmt', 7, 'hard'], ['SED distilled', 'rounds/r12/out/arms12/SED.fmt', 8, 'dist'], ['SED hard', 'out/arms12-hard/SED.fmt', 8, 'hard'],
  ['ABS distilled', 'rounds/r12/out/arms12/ABS.fmt', 8, 'dist'], ['FULL distilled (round 12 as shipped)', 'rounds/r12/out/arms12/FULL.fmt', 8, 'dist'], ['FULL hard', 'out/arms12-hard/FULL.fmt', 8, 'hard']];
for (const [name, file, fam, prior] of ARMS) {
  if (!fs.existsSync(file)) continue;
  const bytes = new Uint8Array(fs.readFileSync(file)), m = fam === 8 ? unpack8(bytes) : unpack(bytes), d0 = prior === 'hard' ? dTrainHard : dTrainDist;
  const L = Object.fromEntries(Object.entries(sets).map(([k, rs]) => [k, rowsOf(m, rs, fam)])), N = rowsOf(m, valNat, fam), dTuned = tune(L.val), row = { prior, offsets: d0.map((v) => +v.toFixed(3)), tunedOnValidation: dTuned.map((v) => +v.toFixed(2)) };
  for (const [k, rows] of Object.entries(L)) row[k] = { raw: r4(accuracy(rows, zero).acc), trainprior: r4(accuracy(rows, d0).acc), tuned: r4(accuracy(rows, dTuned).acc), perClassRaw: accuracy(rows, zero).perClass.map((v) => +v.toFixed(2)), perClassTrainprior: accuracy(rows, d0).perClass.map((v) => +v.toFixed(2)) };
  row.natural = { raw: r4(accuracy(N, zero).acc), balanced: r4(accuracy(N, d0).acc), naturalPrior: r4(accuracy(N, dNat).acc), macroRaw: r4(accuracy(N, zero).macro), macroBalanced: r4(accuracy(N, d0).macro), macroNaturalPrior: r4(accuracy(N, dNat).macro) };
  out.femtos[name] = row; console.log(name.padEnd(38), 'val', row.val.raw, '→', row.val.trainprior, '| r12test', row.r12test.raw, '→', row.r12test.trainprior, '| r11test', row.r11test.raw, '→', row.r11test.trainprior);
}
const T = J('out/teacher/vertex7.json'), tset = { val: [J('data/commit-val.json'), T.commit_val_logits], r10test: [J('data/r10-commit-test.json'), T.commit_test_logits], r9test: [J('data/r9-commit-test.json'), T.commit_r9test_logits], r8test: [J('data/r8-commit-test.json'), T.commit_r8test_logits] }, dV7 = S.offsets.v7;
for (const [k, [rs, Z]] of Object.entries(tset)) { const rows = rs.map((r, i) => ({ z: Z[i], y: CLS.indexOf(r.label) })); out.vertex7[k] = { raw: r4(accuracy(rows, zero).acc), withOffsets: r4(accuracy(rows, dV7).acc), perClassRaw: accuracy(rows, zero).perClass.map((v) => +v.toFixed(2)), perClassWithOffsets: accuracy(rows, dV7).perClass.map((v) => +v.toFixed(2)) }; }
console.log('vertex 7', JSON.stringify(Object.fromEntries(Object.entries(out.vertex7).map(([k, v]) => [k, [v.raw, v.withOffsets]]))));
fs.mkdirSync('out/dev13', { recursive: true }); fs.writeFileSync('out/dev13/prior-probe.json', JSON.stringify(out, null, 1));
