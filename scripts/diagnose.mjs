// diagnose.mjs — POST-HOC, written after the sealed run, NOT a claim and not part of any verdict. It asks "where did the gap come from?"
// by re-running the same sealed sheet with one thing changed at a time. Any fix it hints at would need a NEW sealed claim.
import fs from 'node:fs';
import { unpack } from '../src/femto.mjs';
import { runBuild, score, expectedArtifacts } from '../src/build.mjs';
import { buildSheet } from './sheet.mjs';
const R = (f) => new URL('../' + f, import.meta.url);
const J = (f) => JSON.parse(fs.readFileSync(R(f), 'utf8'));
const load = (f) => unpack(new Uint8Array(fs.readFileSync(R(f))));
const sheet = buildSheet(), taus = J('out/taus.json'), res = J('out/RESULT.json');
const base = { commit: load('out/femtos/commit.fmt'), scaffold: load('out/femtos/scaffold.fmt'), config: load('out/femtos/config.fmt') };
const frontier = res.metrics.frontier;
function run(models, t) {
  let correct = 0, total = 0, strict = 0;
  for (const b of sheet) { const r = runBuild(b.task, models, t), s = score(r.answers, b.truth); correct += s.correct; total += s.total; if (r.complete && JSON.stringify(r.artifacts) === JSON.stringify(expectedArtifacts(b.truth))) strict++; }
  return { correct, total, strict, ratio: +(correct / frontier.correct).toFixed(4), strictRatio: +(strict / frontier.strict).toFixed(4) };
}
const zero = { commit: 0, scaffold: 0, config: 0 };
const hardScaffold = { ...base, scaffold: load('out/diag/scaffold-hard.fmt') };
const out = {
  note: 'post-hoc diagnostics on the sealed sheet; frontier = ' + frontier.correct + ' of ' + frontier.total + ' decisions, ' + frontier.strict + ' whole builds',
  shipped: run(base, taus),
  'no confidence floor (gate keeps the exact-validator and language checks)': run(base, zero),
  'scaffold femto trained on hard labels only (what val-selection did not pick)': run(hardScaffold, taus),
  'both': run(hardScaffold, zero),
};
fs.writeFileSync(R('out/DIAGNOSTICS.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
