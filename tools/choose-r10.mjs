// choose-r10.mjs — ROUND 10, BEFORE THE SEAL, VALIDATION ONLY (validation scored like the test; hard labels: no round-10 teacher exists before the seal).
// (1) THE ARCHITECTURE the round-10 substrate ships: of round 9's cube specs FULL, FLAT, R8 and S1, fitted with hard labels on the shipped substrate (bal), the one with the highest
//     accuracy on data/commit-val.json, except that every design within 1 point of the best counts as tied, and a tie keeps the earlier of FULL, R8, FLAT, S1 (the cube designs
//     first: a cube is the design; a single femto ships only when it is clearly better). Round 9's named cause asks for the views that transfer, measured across repositories: this
//     is that measurement, on held-out repositories. (A dry run on the first 139 training and 19 validation repositories, before the rest were mined, read FULL 0.391, R8 0.494,
//     FLAT 0.475, S1 0.499; this tie rule was written after that dry run and is disclosed in CLAIMS.md.)
// (2) k, by round 9's budget rule unchanged: the SMALLEST k of the grid whose validation hand-off share of the sheet's decisions is at most 40%, measured with that hard-label femto.
// Writes tools/sealed-r10.json, which scripts/seal.mjs freezes. usage: node tools/choose-r10.mjs   (after FC_HARD=1 node tools/fit-r10.mjs FULL@bal R8@bal FLAT@bal S1@bal)
import fs from 'node:fs';
import { J, load, prior, valRoutes, sheetShare } from './coord-lib.mjs';
const ORDER = ['FULL', 'R8', 'FLAT', 'S1'];
const dev = ORDER.map((a) => J(`out/arms10-hard/${a}_bal.json`));
const top = Math.max(...dev.map((d) => d.val)), arch = dev.find((d) => d.val >= top - 0.01).arm.split('@')[0]; // dev is in ORDER: the first design within 1 point of the best
const W = 64, N0 = 16, POOL = 5000, BUDGET = 0.40, GRID = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1];
const commitModel = load(`out/arms10-hard/${arch}_bal.fmt`), scaffoldModel = load('out/femtos/scaffold.fmt');
const priors = { commit: prior(commitModel, J('data/commit-pool.json').slice(0, POOL).map((x) => x.text), N0), scaffold: prior(scaffoldModel, J('data/scaffold-pool.json').slice(0, POOL).map((x) => x.text), N0) };
const shares = GRID.map((k) => { const vr = valRoutes({ commitModel, scaffoldModel, k, W, priors }); return { k, share: +sheetShare(vr).toFixed(4), commitRate: +(vr.commit.filter((x) => x.route).length / vr.commit.length).toFixed(4), scaffoldRate: +(vr.scaffold.filter((x) => x.route || x.rejected).length / vr.scaffold.length).toFixed(4) }; });
const k = (shares.find((d) => d.share <= BUDGET) || shares[shares.length - 1]).k;
const sealed = { arch, archDev: dev.map((d) => ({ arm: d.arm, val: d.val, perClass: d.perClass, rows: d.rows, repos: d.repos })), altArchs: ORDER.filter((a) => a !== arch).concat(arch === 'FULL' ? ['NODIFF'] : []),
  k, W, n0: N0, poolForPrior: POOL, budget: BUDGET, grid: GRID, devShares: shares, devFemto: `hard-label ${arch}@bal (pre-seal, validation only)`, devPriors: priors,
  vertex7: 'a',
  vertex7Rule: 'form (a) only: one roberta-large with two heads, int8 ONNX, retrained on the round-10 substrate. Round 9 compared it with (b), a local instruct model, by a sealed rule on validation: 187 right against 119; round 10 changes the training substrate, not the hand-off slot, so (b) is not re-run',
  fixedRule: 'per lane, the constant entropy threshold that hands over the SAME number of validation items as the shipped BES coordinator does (the midpoint between the n-th and the n+1-th highest validation entropy)',
  priorRule: 'per lane, the mean and spread of the shipped femto\'s entropy over the first 5000 UNLABELED pool texts, counted as n0 = 16 observations' };
fs.writeFileSync('tools/sealed-r10.json', JSON.stringify(sealed, null, 1));
console.log('arch', arch, JSON.stringify(dev.map((d) => [d.arm, d.val])), '\nshares', JSON.stringify(shares), 'k =', k);
