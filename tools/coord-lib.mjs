// coord-lib.mjs — ROUND 9. Shared by tools/choose-k.mjs (pre-seal, validation only) and tools/coordinate.mjs (post-seal, validation only): the coordinator's numbers that are
// MEASURED rather than sealed — the prior (from unlabeled pool text), the validation hand-off shares, the validation-matched fixed threshold. No test item is read here.
import fs from 'node:fs';
import { unpack } from '../src/femto.mjs';
import { judge } from '../src/gate.mjs';
import { classify } from '../src/build.mjs';
import { surprise, stream } from '../src/coordinator.mjs';
export const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
export const load = (f) => unpack(new Uint8Array(fs.readFileSync(f)));
const msd = (xs) => { const v = xs.filter(Number.isFinite), m = v.reduce((a, b) => a + b, 0) / v.length; return { mean: m, sd: Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length) }; };
/** prior(model, texts, n0) → { mean, sd, n } of the femto's entropy over unlabeled pool text */
export const prior = (model, texts, n0) => ({ ...msd(texts.map((t) => surprise(model, t))), n: n0 });
/** valRoutes({ commitModel, scaffoldModel, k, W, prior }) → per lane, for every validation item: { h, route, rejected } (route = BES hand-off; rejected = the gate refused the femto) */
export function valRoutes({ commitModel, scaffoldModel, k, W, priors, taus = { commit: 0, scaffold: 0 } }) {
  const streams = J('data/commit-streams.json').val, out = { commit: [], scaffold: [] };
  for (const recs of Object.values(streams)) {
    const hs = recs.map((x) => surprise(commitModel, x.text)), rs = stream(hs, { prior: priors.commit, k, W });
    recs.forEach((x, i) => { if (x.id) { const o = classify('commit', commitModel, x.text); out.commit.push({ id: x.id, h: hs[i], route: rs[i].route, rejected: judge('commit', x.text, o, taus.commit).verdict !== 'ACCEPT' }); } });
  }
  const sv = J('data/scaffold-val.json'), shs = sv.map((x) => surprise(scaffoldModel, x.text)), srs = stream(shs, { prior: priors.scaffold, k, W });
  sv.forEach((x, i) => { const o = classify('scaffold', scaffoldModel, x.text); out.scaffold.push({ id: 'sv' + i, h: shs[i], route: srs[i].route, rejected: judge('scaffold', x.text, o, taus.scaffold).verdict !== 'ACCEPT' }); });
  return out;
}
/** the share of the sheet's 400 decisions vertex 7 would be called on, from validation hand-off rates (240 commit, 80 scaffold, 80 config which never goes) */
export const sheetShare = (vr) => { const rate = (xs) => xs.filter((x) => x.route || x.rejected).length / xs.length; return (240 * rate(vr.commit) + 80 * rate(vr.scaffold)) / 400; };
/** matchTau(items) → the constant entropy threshold that hands over the SAME number of these items as the BES routes did (the validation-fixed comparator of C20) */
export function matchTau(items) {
  const n = items.filter((x) => x.route).length, hs = items.map((x) => x.h).filter(Number.isFinite).sort((a, b) => b - a);
  return n === 0 ? Infinity : n >= hs.length ? -Infinity : (hs[n - 1] + hs[n]) / 2;
}
