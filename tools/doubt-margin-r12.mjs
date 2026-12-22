// doubt-margin-r12.mjs — ROUND 12, A POST-RUN DIAGNOSTIC (written after the sealed run and disclosed in RESULT.md; it changes nothing that shipped, no bar and no verdict). How wide is the doubt's margin over the softmax, and how much of
// it is luck of which repositories were drawn? The shipped doubt head and the answer's own two softmax readings (top probability, entropy) are scored by AUC against the femto's own errors on the 240 FRESH commits, and the margin is
// resampled by REPOSITORY (a cluster bootstrap over the 16 fresh repositories: whole repositories drawn with replacement, 4,000 times, seeded). On the 800 VALIDATION decisions the same three scores are compared without any fitting
// (the head's own 5-fold cross-validated figure comes from out/doubt-ablation.json). Writes out/doubt-margin.json.
import fs from 'node:fs';
import { LANE_LABELS } from '../src/gate.mjs';
import { unpack8, inspect8 } from '../src/sedenion.mjs';
import { auc } from './sed-lib.mjs';
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8')), CLS = LANE_LABELS.commit;
const m = unpack8(new Uint8Array(fs.readFileSync('out/femtos/commit.fmt')));
if (!m.doubt) throw new Error('the shipped commit femto carries no doubt head');
const rows = (set) => J(set).map((r) => { const o = inspect8(m, r.text, { feats: true }); return { doubt: o.doubt, top: -o.feats[7], ent: o.feats[8], wrong: CLS[o.top] !== r.label, repo: r.repo }; });
const A = (rs, key) => auc(rs.map((r) => r[key]), rs.map((r) => r.wrong));
const test = rows('data/commit-test.json'), val = rows('data/commit-val.json');
// a seeded generator, so that the interval is reproducible
let s = 20261222; const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
const byRepo = new Map(); for (const r of test) { if (!byRepo.has(r.repo)) byRepo.set(r.repo, []); byRepo.get(r.repo).push(r); }
const repos = [...byRepo.keys()], B = 4000, dTop = [], dEnt = [], dBest = []; let beatBoth = 0;
for (let b = 0; b < B; b++) {
  const rs = []; for (let i = 0; i < repos.length; i++) rs.push(...byRepo.get(repos[Math.floor(rnd() * repos.length)]));
  const a = A(rs, 'doubt'), t = A(rs, 'top'), e = A(rs, 'ent');
  dTop.push(a - t); dEnt.push(a - e); dBest.push(a - Math.max(t, e)); if (a > t && a > e) beatBoth++;
}
const q = (x, p) => { const y = [...x].sort((u, v) => u - v); return y[Math.min(y.length - 1, Math.max(0, Math.floor(p * y.length)))]; };
const ci = (x) => [+q(x, 0.025).toFixed(4), +q(x, 0.975).toFixed(4)];
const f4 = (x) => +x.toFixed(4);
const out = {
  test: { decisions: test.length, repositories: repos.length, wrong: test.filter((r) => r.wrong).length, doubt: f4(A(test, 'doubt')), topProbability: f4(A(test, 'top')), entropy: f4(A(test, 'ent')) },
  margin: {
    overTopProbability: { point: f4(A(test, 'doubt') - A(test, 'top')), ci95: ci(dTop) },
    overEntropy: { point: f4(A(test, 'doubt') - A(test, 'ent')), ci95: ci(dEnt) },
    overBestSoftmax: { point: f4(A(test, 'doubt') - Math.max(A(test, 'top'), A(test, 'ent'))), ci95: ci(dBest) },
    resamples: B, share_of_resamples_above_both_softmax_readings: f4(beatBoth / B),
  },
  validation: { decisions: val.length, doubtOnItsOwnTrainingDecisions: f4(A(val, 'doubt')), topProbability: f4(A(val, 'top')), entropy: f4(A(val, 'ent')) },
};
fs.writeFileSync('out/doubt-margin.json', JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
