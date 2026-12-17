// v7b-sample.mjs — ROUND 9. The seeded sample of VALIDATION items the shipped coordinator hands over, on which vertex 7's candidate (b) — the local instruct model — is compared
// with (a) and with both (the sealed rule; tools/coordinate.mjs reads the comparison on exactly this sample). 200 commit, 100 scaffold, one seed per lane. usage: node tools/v7b-sample.mjs <lane>
import fs from 'node:fs';
import { J, load, prior, valRoutes } from './coord-lib.mjs';
const lane = process.argv[2], S = J('tools/sealed-r9.json'), n = { commit: 200, scaffold: 100 }[lane];
const commitModel = load(lane === 'commit' ? 'out/femtos/commit.fmt' : 'out/arms9-hard/FULL.fmt'), scaffoldModel = load('out/femtos/scaffold.fmt');
const priors = { commit: prior(commitModel, J('data/commit-pool.json').slice(0, S.poolForPrior).map((x) => x.text), S.n0), scaffold: prior(scaffoldModel, J('data/scaffold-pool.json').slice(0, S.poolForPrior).map((x) => x.text), S.n0) };
const vr = valRoutes({ commitModel, scaffoldModel, k: S.k, W: S.W, priors, taus: J('out/taus.json') });
let s0 = lane === 'commit' ? 20261217 : 20261218; const rnd = () => ((s0 = (Math.imul(s0, 1664525) + 1013904223) >>> 0) / 4294967296);
const ids = vr[lane].filter((y) => y.route || y.rejected).map((y) => y.id);
for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
const f = 'out/v7b-sample.json', cur = fs.existsSync(f) ? J(f) : {};
cur[lane + '-val'] = ids.slice(0, n); fs.writeFileSync(f, JSON.stringify(cur));
console.log(lane, 'handed over on validation', vr[lane].filter((y) => y.route || y.rejected).length, 'of', vr[lane].length, '; sampled', cur[lane + '-val'].length);
