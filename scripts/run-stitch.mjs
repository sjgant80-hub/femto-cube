// run-stitch.mjs — ROUND 7, THE SEALED STITCH RUN. After scripts/run.mjs and scripts/run-fold.mjs (which score the shipped swarm, the round-6 vote baseline, round 4's single femtos and the
// unshrunk teachers), this scores the CONTROLS of round 7 on the very same 400 sealed decisions with the very same build path and scorer: the same three members per lane combined
// in the output lane (voteViews), the same members in the shared latent with the identity map instead of the rotation (identity), the round-6 entropy router, and (diagnostic) the stitch of three seeds of the
// same view. src/claims-stitch.mjs (bars sealed before any femto was stitched) says pass / FAIL for C12 and C13. Writes out/STITCH.json. It computes numbers; it moves no bar.
import fs from 'node:fs';
import { unpack } from '../src/femto.mjs';
import { runBuild, score } from '../src/build.mjs';
import { evaluateStitch } from '../src/claims-stitch.mjs';
import { buildSheet } from './sheet.mjs';

const R = (f) => new URL('../' + f, import.meta.url);
const J = (f) => JSON.parse(fs.readFileSync(R(f), 'utf8'));
const lanes = ['commit', 'scaffold', 'config'];
const sheet = buildSheet();

// a swarm = a directory of lane files; a lane missing from it (the config lane, a single femto in every swarm) is the shipped one
function swarm(dir, tausFile) {
  const file = (l) => (fs.existsSync(R(`${dir}/${l}.fmt`)) ? R(`${dir}/${l}.fmt`) : R(`out/femtos/${l}.fmt`));
  const files = Object.fromEntries(lanes.map((l) => [l, new Uint8Array(fs.readFileSync(file(l)))]));
  const models = Object.fromEntries(lanes.map((l) => [l, unpack(files[l])]));
  if (lanes.some((l) => !models[l])) throw new Error('a femto in ' + dir + ' does not unpack');
  const taus = J(tausFile), per = { commit: 0, scaffold: 0, config: 0 };
  let correct = 0, strict = 0;
  for (const b of sheet) {
    const r = runBuild(b.task, models, taus), s = score(r.answers, b.truth);
    per.commit += s.commit.filter(Boolean).length; per.scaffold += s.scaffold ? 1 : 0; per.config += s.config ? 1 : 0;
    correct += s.correct; if (r.complete && s.strict) strict++;
  }
  return { correct, total: sheet.length * 5, strict, perLane: per, bytes: lanes.reduce((a, l) => a + files[l].length, 0), laneBytes: Object.fromEntries(lanes.map((l) => [l, files[l].length])) };
}

const res = J('out/RESULT.json');
const stitch = swarm('out/femtos', 'out/taus.json');
if (res.metrics.swarm.correct !== stitch.correct) throw new Error('run.mjs and run-stitch.mjs disagree on the shipped swarm: ' + res.metrics.swarm.correct + ' vs ' + stitch.correct);
const voteViews = swarm('out/stitch-controls/voteViews', 'out/stitch-controls/voteViews-taus.json');
const identity = swarm('out/stitch-controls/identity', 'out/stitch-controls/identity-taus.json');
const seeds = swarm('out/stitch-controls/seeds', 'out/stitch-controls/seeds-taus.json');
const router6 = swarm('rounds/r6/out/femtos', 'rounds/r6/out/taus.json');
const verdicts = evaluateStitch({ stitch, voteViews, identity });
const rep = J('out/stitch-report.json');
const out = { at: new Date().toISOString(), seal: J('SEAL.json').at, stitch, voteViews, identity, seeds, router6, verdicts, fit: rep };
fs.writeFileSync(R('out/STITCH.json'), JSON.stringify(out, null, 1));
for (const v of verdicts) console.log(v.pass ? 'PASS' : 'FAIL', v.id, v.value, 'bar', v.bar, '-', v.claim);
console.log(JSON.stringify({ stitch: [stitch.correct, stitch.perLane, stitch.bytes], voteViews: [voteViews.correct, voteViews.perLane, voteViews.bytes], identity: [identity.correct, identity.perLane, identity.bytes], seeds: [seeds.correct, seeds.perLane, seeds.bytes], router6: [router6.correct, router6.perLane, router6.bytes] }, null, 1));
