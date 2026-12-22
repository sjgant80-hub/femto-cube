// seam-r13.mjs — ROUND 13, PRE-SEAL DEVELOPMENT on VALIDATION ONLY. Reads a trained FMT8 femto (tools/dev-r13.mjs wrote it, seam off) the way tools/fit-r13.mjs finishes one: its weights snapped to `snap`, its LIGHT-coded size, the seam's tolerance by the budget rule
// (the largest 1/256 multiple whose refused share of the 800 validation decisions is at most 0.515), the AUC of each doubt signal against the femto's own errors, and the doubt head fitted on the validation records with 5-fold CV by repository.
// usage: node tools/seam-r13.mjs <model.fmt> [snap=1]
import fs from 'node:fs';
import { LANE_LABELS } from '../src/gate.mjs';
import { unpack8, pack8, inspect8 } from '../src/sedenion.mjs';
import { records, at, chooseTol, auc } from './sed2-lib.mjs';
import { fitDoubt } from './doubt-lib.mjs';
import { snapModel, evalSets } from './rd-r13.mjs';
const CLS = LANE_LABELS.commit, [file, ...kv] = process.argv.slice(2), A = Object.fromEntries(kv.map((x) => x.split('=')));
const val = JSON.parse(fs.readFileSync('data/commit-val.json', 'utf8'));
const m0 = unpack8(new Uint8Array(fs.readFileSync(file))), snap = +(A.snap || 1), m = snapModel({ ...m0, seam: 0, tol: 0, doubt: null, coded: 0 }, snap);
const bytes = pack8({ ...m, coded: 1 }).length, recs = records(m, val, CLS), tol = chooseTol(recs, CLS), r = at(recs, tol / 65536, CLS);
const rows = val.map((x) => { const o = inspect8(m, x.text, { feats: true }); return { feats: o.feats, top: o.top, wrong: CLS[o.top] !== x.label, repo: x.repo, p: o.p, probs: o.probs }; });
const aucTopP = auc(rows.map((x) => -x.p), rows.map((x) => x.wrong)), K = CLS.length, d = fitDoubt(rows, { K }), d9 = fitDoubt(rows, { K, classBias: false }), d7 = fitDoubt(rows.map((x) => ({ ...x, feats: x.feats.slice(0, 7) })), { K, classBias: false }), e = evalSets(m);
console.log(JSON.stringify({ file, snap, codedBytes: bytes, valAcc: +e.val.acc.toFixed(4), natMacro: +e.nat.macro.toFixed(4), tol, refused: r.refusedShare, accAnswered: r.accAnswered, aucSeamShare: r.aucDoubt, aucShadow: r.aucShadow, aucEntropy: r.aucEntropy, aucTopP: +aucTopP.toFixed(4), doubtCV: +d.cv.toFixed(4), doubtInSample: +d.auc.toFixed(4), doubtNoClassBiasCV: +d9.cv.toFixed(4), doubt7CV: +d7.cv.toFixed(4), w: Array.from(d.w, (v) => +v.toFixed(3)), c: Array.from(d.c, (v) => +v.toFixed(3)), b: +d.b.toFixed(3) }));
