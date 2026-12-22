// next-cause-r12.mjs — ROUND 12. Writes out/next-cause.json, what tools/result-r12.mjs and tools/readme-r12.mjs read: the numbers that come from the run's own files (the bucket counts of the shipped femtos, the grid each took, the doubt head's cross-validated AUC on validation)
// and the words written after reading the result (out/next-text.json: shrunk, afterSeal, next, devLine, sealCommit).
import fs from 'node:fs';
import { unpack } from '../src/femto.mjs';
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const bucketsOf = (f) => unpack(new Uint8Array(fs.readFileSync(f))).nodes.flatMap((v) => (v.nodes === undefined ? [v] : v.nodes)).reduce((a, l) => a + l.D, 0);
const T = J('out/next-text.json'), arms = ['R10P', 'SED', 'ABS', 'FOLD', 'FULL'], rep = Object.fromEntries(arms.map((k) => [k, J(`out/arms12/${k}.json`)]));
const buckets = { R10: 2080, ...Object.fromEntries(arms.map((k) => [k, bucketsOf(`out/arms12/${k}.fmt`)])) }, snap = Object.fromEntries(arms.map((k) => [k, rep[k].snap]));
const d = rep.FULL.doubt;
fs.writeFileSync('out/next-cause.json', JSON.stringify({ ...T, buckets, snap, doubtFit: { cv: d.cv, sevenOnly: d.cvTheSevenTheSoftmaxDoesNotRead, noClassBias: d.cvWithoutTheClassBias } }, null, 1));
console.log('out/next-cause.json', JSON.stringify({ buckets, snap, doubtFit: d.cv }));
