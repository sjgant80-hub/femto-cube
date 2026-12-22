// doubt-ablate-r12.mjs — ROUND 12, A POST-RUN DIAGNOSTIC (written after the sealed run, disclosed in RESULT.md; it changes nothing that shipped and no bar). What does each part of the doubt head earn on the 240 FRESH commits? The shipped femto's doubt head is refit
// three ways on the same 800 validation decisions (the rule of tools/doubt-lib.mjs, unchanged) and each head is scored by AUC against the femto's own errors on the fresh test: the nine statistics and the class biases (what ships), the nine without the class biases,
// the seven statistics the softmax does not read, alone, and the softmax's two (top probability, entropy) alone. Writes out/doubt-ablation.json.
import fs from 'node:fs';
import { LANE_LABELS } from '../src/gate.mjs';
import { unpack8, inspect8 } from '../src/sedenion.mjs';
import { fitDoubt } from './doubt-lib.mjs';
import { auc } from './sed-lib.mjs';
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8')), CLS = LANE_LABELS.commit, K = CLS.length;
const m = { ...unpack8(new Uint8Array(fs.readFileSync('out/femtos/commit.fmt'))), doubt: null };
const rows = (set) => J(set).map((r) => { const o = inspect8(m, r.text, { feats: true }); return { feats: o.feats, top: o.top, wrong: CLS[o.top] !== r.label, repo: r.repo }; });
const val = rows('data/commit-val.json'), test = rows('data/commit-test.json');
const score = (h, r, cols) => cols.reduce((s, j, q) => s + h.w[q] * r.feats[j], h.b + h.c[r.top]);
const out = {};
for (const [name, cols, classBias] of [['nine statistics and the class biases (what ships)', [0, 1, 2, 3, 4, 5, 6, 7, 8], true], ['nine statistics, no class biases', [0, 1, 2, 3, 4, 5, 6, 7, 8], false], ['the seven the softmax does not read, alone', [0, 1, 2, 3, 4, 5, 6], false], ['the seven and the class biases', [0, 1, 2, 3, 4, 5, 6], true], ['the answer\'s top probability and entropy, alone', [7, 8], false]]) {
  const h = fitDoubt(val.map((r) => ({ ...r, feats: cols.map((j) => r.feats[j]) })), { K, classBias });
  out[name] = { validationCV: +h.cv.toFixed(4), freshTest: +auc(test.map((r) => score(h, r, cols)), test.map((r) => r.wrong)).toFixed(4) };
}
out.softmax = { topProbability: +auc(test.map((r) => -r.feats[7]), test.map((r) => r.wrong)).toFixed(4), entropy: +auc(test.map((r) => r.feats[8]), test.map((r) => r.wrong)).toFixed(4) };
fs.writeFileSync('out/doubt-ablation.json', JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
