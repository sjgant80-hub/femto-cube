// choose-k.mjs — ROUND 9, BEFORE THE SEAL, VALIDATION ONLY. Fixes the coordinator's k (route when entropy > the stream's own baseline + k * spread) by a budget rule written here:
// the SMALLEST k of the grid (the one that hands over the most) whose validation hand-off share of the sheet's decisions is at most 40% — C19 allows vertex 7 at most 50%, and the
// other 10 points are headroom for a fresh test. Measured with the hard-label FULL femto (out/arms9-hard/FULL.fmt: no teacher exists before the seal) and the shipped scaffold femto.
// Writes tools/sealed-r9.json, which scripts/seal.mjs freezes.
import fs from 'node:fs';
import { J, load, prior, valRoutes, sheetShare } from './coord-lib.mjs';
const W = 64, N0 = 16, POOL = 5000, BUDGET = 0.40, GRID = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1];
const commitModel = load(process.argv[2] || 'out/arms9-hard/FULL.fmt'), scaffoldModel = load('out/femtos/scaffold.fmt');
const priors = { commit: prior(commitModel, J('data/commit-pool.json').slice(0, POOL).map((x) => x.text), N0), scaffold: prior(scaffoldModel, J('data/scaffold-pool.json').slice(0, POOL).map((x) => x.text), N0) };
const dev = GRID.map((k) => { const vr = valRoutes({ commitModel, scaffoldModel, k, W, priors }); return { k, share: +sheetShare(vr).toFixed(4), commitRate: +(vr.commit.filter((x) => x.route).length / vr.commit.length).toFixed(4), scaffoldRate: +(vr.scaffold.filter((x) => x.route || x.rejected).length / vr.scaffold.length).toFixed(4) }; });
const k = dev.find((d) => d.share <= BUDGET).k;
const sealed = { k, W, n0: N0, poolForPrior: POOL, budget: BUDGET, grid: GRID, devShares: dev, devFemto: 'hard-label FULL (pre-seal, validation only)', devPriors: priors,
  vertex7Rule: 'on the VALIDATION items the shipped coordinator hands over (BES routes + gate rejections), commit and scaffold together: (a) the int8 roberta-large, (b) the local instruct model, (both) a\'s probabilities + 0.5 on b\'s label; the most right answers wins, a tie goes to (a)',
  fixedRule: 'per lane, the constant entropy threshold that hands over the SAME number of validation items as the shipped BES coordinator does (the midpoint between the n-th and the n+1-th highest validation entropy)',
  priorRule: 'per lane, the mean and spread of the shipped femto\'s entropy over the first 5000 UNLABELED pool texts, counted as n0 = 16 observations' };
fs.writeFileSync('tools/sealed-r9.json', JSON.stringify(sealed, null, 1));
console.log(JSON.stringify(dev), 'k =', k);
