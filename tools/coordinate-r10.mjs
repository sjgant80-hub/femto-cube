// coordinate-r10.mjs — ROUND 10 (round 9's tools/coordinate.mjs reading tools/sealed-r10.json; vertex 7 is form (a), sealed), AFTER the femtos are fitted and vertex 7 has answered, VALIDATION ONLY. Applies the rules sealed in tools/sealed-r10.json to the shipped femtos:
// the priors (unlabeled pool), the validation-matched fixed threshold (C20's comparator), and which form of vertex 7 ships ((a), (b) or both). Writes out/coordinator.json.
import fs from 'node:fs';
import { LANE_LABELS } from '../src/gate.mjs';
import { J, load, prior, valRoutes, sheetShare, matchTau } from './coord-lib.mjs';
const S = J('tools/sealed-r10.json'), taus = J('out/taus.json');
const commitModel = load('out/femtos/commit.fmt'), scaffoldModel = load('out/femtos/scaffold.fmt');
const priors = { commit: prior(commitModel, J('data/commit-pool.json').slice(0, S.poolForPrior).map((x) => x.text), S.n0), scaffold: prior(scaffoldModel, J('data/scaffold-pool.json').slice(0, S.poolForPrior).map((x) => x.text), S.n0) };
const vr = valRoutes({ commitModel, scaffoldModel, k: S.k, W: S.W, priors, taus });
const fixedTau = { commit: matchTau(vr.commit), scaffold: matchTau(vr.scaffold) };
// which vertex 7: on the validation items handed over
const V7 = J('out/vertex7-answers.json'), V7B = null; // form (a) is sealed for round 10
const truth = { commit: Object.fromEntries(J('data/commit-val.json').map((x) => [x.id, x.label])), scaffold: Object.fromEntries(J('data/scaffold-val.json').map((x, i) => ['sv' + i, x.label])) };
const soft = (z) => { const m = Math.max(...z), e = z.map((v) => Math.exp(v - m)), t = e.reduce((a, b) => a + b, 0); return e.map((v) => v / t); };
const right = { a: 0, b: 0, both: 0 }; let n = 0;
// (b) answered a seeded sample of the handed-over validation items (out/v7b-sample.json): the three forms are compared on exactly that sample
const inSample = (lane, id) => !V7B || (V7B[lane + '-val'] && V7B[lane + '-val'][id] !== undefined);
for (const lane of ['commit', 'scaffold']) for (const x of vr[lane].filter((y) => (y.route || y.rejected) && inSample(lane, y.id))) {
  n++; const L = LANE_LABELS[lane], pa = soft(V7[lane + '-val'][x.id]), b = V7B ? V7B[lane + '-val'][x.id] : null, bi = L.indexOf(b);
  const arg = (p) => L[p.indexOf(Math.max(...p))];
  if (arg(pa) === truth[lane][x.id]) right.a++;
  if (b === truth[lane][x.id]) right.b++;
  if (arg(pa.map((v, k) => v + (k === bi ? 0.5 : 0))) === truth[lane][x.id]) right.both++;
}
const vertex7 = V7B ? ['a', 'b', 'both'].reduce((best, f) => (right[f] > right[best] ? f : best), 'a') : 'a';
const out = { k: S.k, W: S.W, prior: priors, fixedTau, vertex7, validation: { handedOver: n, right, sheetShare: +sheetShare(vr).toFixed(4), commitRate: +(vr.commit.filter((x) => x.route || x.rejected).length / vr.commit.length).toFixed(4), scaffoldRate: +(vr.scaffold.filter((x) => x.route || x.rejected).length / vr.scaffold.length).toFixed(4) }, sealed: S };
fs.writeFileSync('out/coordinator.json', JSON.stringify(out, null, 1));
