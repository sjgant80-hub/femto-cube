// run-fold.mjs — ROUND 5, THE SEALED FOLD RUN. After scripts/run.mjs (which scores the shipped, composed swarm exactly as in rounds 1-4), this scores the
// two baselines on the very same 400 sealed decisions with the very same build path and scorer, adds the unshrunk GPU teachers' ceiling, and lets
// src/claims-fold.mjs (bars sealed before any femto existed) say pass / FAIL. Writes out/FOLD.json. It computes numbers; it moves no bar.
import fs from 'node:fs';
import { unpack } from '../src/femto.mjs';
import { LANE_LABELS } from '../src/gate.mjs';
import { runBuild, score } from '../src/build.mjs';
import { evaluateFold } from '../src/claims-fold.mjs';
import { buildSheet } from './sheet.mjs';

const R = (f) => new URL('../' + f, import.meta.url);
const J = (f) => JSON.parse(fs.readFileSync(R(f), 'utf8'));
const lanes = ['commit', 'scaffold', 'config'];
const sheet = buildSheet();

function swarm(dir, tausFile) {
  const files = Object.fromEntries(lanes.map((l) => [l, new Uint8Array(fs.readFileSync(R(`${dir}/${l}.fmt`)))]));
  const models = Object.fromEntries(lanes.map((l) => [l, unpack(files[l])]));
  if (lanes.some((l) => !models[l])) throw new Error('a femto in ' + dir + ' does not unpack');
  const taus = J(tausFile), per = { commit: 0, scaffold: 0, config: 0 };
  let correct = 0, strict = 0;
  for (const b of sheet) {
    const r = runBuild(b.task, models, taus), s = score(r.answers, b.truth);
    per.commit += s.commit.filter(Boolean).length; per.scaffold += s.scaffold ? 1 : 0; per.config += s.config ? 1 : 0;
    correct += s.correct; if (r.complete && s.strict) strict++;
  }
  const structure = Object.fromEntries(lanes.map((l) => [l, models[l].members ? (models[l].mode === 0 ? 'fold (product)' : 'vote') : 'single femto']));
  return { correct, total: sheet.length * 5, strict, perLane: per, bytes: lanes.reduce((a, l) => a + files[l].length, 0), laneBytes: Object.fromEntries(lanes.map((l) => [l, files[l].length])), structure };
}

// the unshrunk GPU teachers answering directly (ungated), per lane, on the same sheet
const T = Object.fromEntries(lanes.map((l) => [l, J(`out/teacher/teacher-${l}.json`)]));
const pick = (lane, id) => LANE_LABELS[lane][T[lane].test_logits[Number(id.slice(1))].reduce((b, v, i, a) => (v > a[b] ? i : b), 0)];
const tper = { commit: 0, scaffold: 0, config: 0 };
for (const b of sheet) {
  b.truth.types.forEach((t, k) => { if (pick('commit', b.ids.commit[k]) === t) tper.commit++; });
  if (pick('scaffold', b.ids.scaffold) === b.truth.scaffold) tper.scaffold++;
  if (pick('config', b.ids.config) === b.truth.defect) tper.config++;
}
const teachers = { correct: tper.commit + tper.scaffold + tper.config, perLane: tper };

const composed = swarm('out/femtos', 'out/taus.json');
const res = J('out/RESULT.json');
if (res.metrics.swarm.correct !== composed.correct) throw new Error('run.mjs and run-fold.mjs disagree on the composed swarm: ' + res.metrics.swarm.correct + ' vs ' + composed.correct);
const vote = swarm('out/vote', 'out/vote-taus.json');
const single = swarm('rounds/r4/out/femtos', 'rounds/r4/out/taus.json'); // round 4's shipped femtos: the best single-femto swarm, same data, same teachers' recipe
const verdicts = evaluateFold({ composed, vote, single, teachers });
const fit = J('out/fit-report.json');
const out = { at: new Date().toISOString(), seal: J('SEAL.json').at, composed, vote, single, teachers, verdicts, voteFit: Object.fromEntries(lanes.map((l) => [l, fit[l].vote])), shipped: Object.fromEntries(lanes.map((l) => [l, fit[l].shipped])) };
fs.writeFileSync(R('out/FOLD.json'), JSON.stringify(out, null, 1));
for (const v of verdicts) console.log(v.pass ? 'PASS' : 'FAIL', v.id, v.value, 'bar', v.bar, '-', v.claim);
console.log(JSON.stringify({ composed: [composed.correct, composed.perLane, composed.bytes, composed.structure], vote: [vote.correct, vote.perLane, vote.bytes], single: [single.correct, single.perLane, single.bytes], teachers }, null, 1));
