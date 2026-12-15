// diagnose.mjs — ROUND 2, POST-HOC. Written after the sealed run; NOT a claim, not part of any verdict. It asks where the gap is by swapping ONE lane at a time
// for its GPU teacher's answers (ungated) on the same sealed sheet. Round 1's diagnostics are kept in rounds/r1/out/DIAGNOSTICS.json.
import fs from 'node:fs';
import { buildSheet } from './sheet.mjs';
import { LANE_LABELS } from '../src/gate.mjs';
const R = (f) => new URL('../' + f, import.meta.url);
const J = (f) => JSON.parse(fs.readFileSync(R(f), 'utf8'));
const res = J('out/RESULT.json'), sheet = buildSheet(), fr = J('out/frontier.json');
const T = Object.fromEntries(['commit', 'scaffold', 'config'].map((l) => [l, J(`out/teacher/teacher-${l}.json`)]));
const idx = (id) => Number(id.slice(1));
const teach = (lane, id) => LANE_LABELS[lane][T[lane].test_logits[idx(id)].reduce((b, v, i, a) => (v > a[b] ? i : b), 0)];
const per = { swarm: { commit: 0, scaffold: 0, config: 0 }, teacher: { commit: 0, scaffold: 0, config: 0 }, frontier: { commit: 0, scaffold: 0, config: 0 } };
const confusion = {};
sheet.forEach((b, i) => {
  const a = res.builds[i].answers;
  b.truth.types.forEach((t, k) => { if (a.types[k] === t) per.swarm.commit++; if (teach('commit', b.ids.commit[k]) === t) per.teacher.commit++; if (fr.commit[b.ids.commit[k]] === t) per.frontier.commit++; });
  if (a.scaffold === b.truth.scaffold) per.swarm.scaffold++; else { const k = b.truth.scaffold + ' -> ' + a.scaffold; confusion[k] = (confusion[k] || 0) + 1; }
  if (teach('scaffold', b.ids.scaffold) === b.truth.scaffold) per.teacher.scaffold++; if (fr.scaffold[b.ids.scaffold] === b.truth.scaffold) per.frontier.scaffold++;
  if (a.defect === b.truth.defect) per.swarm.config++; if (teach('config', b.ids.config) === b.truth.defect) per.teacher.config++; if (fr.config[b.ids.config] === b.truth.defect) per.frontier.config++;
});
const sum = (o) => o.commit + o.scaffold + o.config, F = sum(per.frontier);
const swap = (lane) => ({ ...per.swarm, [lane]: per.teacher[lane] });
const out = {
  note: 'post-hoc, round 2: the same 400 sealed decisions; each variant swaps lane(s) of the shipped swarm for the lane\'s GPU teacher (ungated). frontier = ' + F + ' of 400.',
  shipped: { correct: sum(per.swarm), ratio: +(sum(per.swarm) / F).toFixed(4), perLane: per.swarm },
  'commit femto -> its teacher': { correct: sum(swap('commit')), ratio: +(sum(swap('commit')) / F).toFixed(4) },
  'scaffold femto -> its teacher': { correct: sum(swap('scaffold')), ratio: +(sum(swap('scaffold')) / F).toFixed(4) },
  'config femto -> its teacher': { correct: sum(swap('config')), ratio: +(sum(swap('config')) / F).toFixed(4) },
  'all three femtos -> their teachers (what the GPU models would score with no size limit)': { correct: sum(per.teacher), ratio: +(sum(per.teacher) / F).toFixed(4), perLane: per.teacher },
  frontier: { correct: F, perLane: per.frontier },
  scaffoldMisses: confusion,
};
fs.writeFileSync(R('out/DIAGNOSTICS.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
