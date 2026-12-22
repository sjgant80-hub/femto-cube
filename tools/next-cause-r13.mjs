// next-cause-r13.mjs — ROUND 13. Writes out/next-cause.json, what tools/result-r13.mjs and tools/readme-r13.mjs read: the numbers that come from the run's own files (the bucket counts of the shipped and compared femtos, the offsets and the grids of the
// fits) and the words written after reading the result (out/next-text-r13.json: headline, shrunk, afterSeal, next, sealCommit).
import fs from 'node:fs';
import { unpack } from '../src/femto.mjs';
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const bucketsOf = (f) => unpack(new Uint8Array(fs.readFileSync(f))).nodes.flatMap((v) => (v.nodes === undefined ? [v] : v.nodes)).reduce((a, l) => a + l.D, 0);
const T = J('out/next-text-r13.json'), files = { R10: 'rounds/r10/out/femtos/commit.fmt', R12: 'rounds/r12/out/femtos/commit.fmt', PRIOR: 'out/arms13/PRIOR.fmt', DIST: 'out/femtos/commit.fmt', HARD: 'out/arms13/HARD.fmt', UNPACKED: 'out/arms13/DIST.unpacked.fmt', R10P: 'out/arms13/R10P.fmt' };
const buckets = Object.fromEntries(Object.entries(files).map(([k, f]) => [k, bucketsOf(f)])), fits = Object.fromEntries(['DIST', 'HARD', 'R10P'].map((k) => { const r = J(`out/arms13/${k}.json`); return [k, { snap: r.snap, offsets: r.offsets, prior: r.prior, valGuess: r.valGuess, seconds: r.seconds, doubt: r.doubt ? { cv: r.doubt.cv, cvWithoutTheClassBias: r.doubt.cvWithoutTheClassBias, cvTheSevenTheSoftmaxDoesNotRead: r.doubt.cvTheSevenTheSoftmaxDoesNotRead } : null }]; }));
fs.writeFileSync('out/next-cause.json', JSON.stringify({ ...T, buckets, fits }, null, 1));
console.log('out/next-cause.json', JSON.stringify({ buckets, snaps: Object.fromEntries(Object.entries(fits).map(([k, v]) => [k, v.snap])) }));
