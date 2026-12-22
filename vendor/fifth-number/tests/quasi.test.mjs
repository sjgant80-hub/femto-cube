import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as q from '../src/quasi.mjs';

const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} !~ ${b}`);

test('the winding thread of The Fourth Number: theta = t, phi = t*GOLD (mod 2pi)', () => {
  assert.equal(q.GOLD_HTML, 1.61803398875);
  const w = q.winding(1);
  near(w.theta, 1); near(w.phi, 1.61803398875);
  const w2 = q.winding(10);
  near(w2.theta, 10 - 2 * Math.PI); near(w2.phi, (10 * 1.61803398875) % (2 * Math.PI));
  const wn = q.winding(-1);
  near(wn.theta, 2 * Math.PI - 1); assert.ok(wn.phi > 0);
  near(q.winding(1, 2).phi, 2);                                   // an explicit slope is honoured
  near(q.winding(1, q.PHI).phi, q.PHI);
  near(q.winding(1, NaN).phi, 1.61803398875);                     // bad slope -> the html constant
  near(q.winding(1, 'x').phi, 1.61803398875);
  assert.equal(q.winding(NaN), null);
  assert.equal(q.winding('1'), null);
  assert.equal(q.winding(Infinity), null);
  assert.ok(Math.abs(q.PHI - 1.6180339887498949) < 1e-15);
  assert.ok(Math.abs(q.GOLD_HTML - q.PHI) < 1e-10 && q.GOLD_HTML !== q.PHI);   // the html constant is the truncated phi
});

test('isqrt and phiFloor are exact integer arithmetic', () => {
  for (const [m, r] of [[0, 0], [1, 1], [2, 1], [3, 1], [4, 2], [8, 2], [9, 3], [99, 9], [100, 10], [2 ** 52, 2 ** 26]]) assert.equal(q.isqrt(m), r);
  assert.equal(q.isqrt(-1), null); assert.equal(q.isqrt(1.5), null); assert.equal(q.isqrt('4'), null); assert.equal(q.isqrt(2 ** 53), null);
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(q.phiFloor), [0, 1, 3, 4, 6, 8, 9, 11, 12, 14, 16]);
  for (let n = 0; n < 5000; n++) assert.equal(q.phiFloor(n), Math.floor(n * q.PHI));
  assert.equal(q.phiFloor(20000000), Math.floor((20000000 + q.isqrt(5 * 20000000 * 20000000)) / 2));
  assert.equal(q.phiFloor(20000001), null);
  assert.equal(q.phiFloor(-1), null); assert.equal(q.phiFloor(1.5), null); assert.equal(q.phiFloor('3'), null);
});

test('Fibonacci word and the rational (periodic) control', () => {
  assert.deepEqual(q.fibWord(7), [0, 1, 0, 1, 1, 0, 1]);
  const w = q.fibWord(10000);
  near(w.reduce((a, b) => a + b, 0) / w.length, 1 / q.PHI, 1e-3);   // the long letter has density 1/phi
  assert.equal(q.fibWord(1).length, 1);
  assert.equal(q.fibWord(0), null); assert.equal(q.fibWord(1.5), null); assert.equal(q.fibWord(q.MAX_LEN + 1), null); assert.equal(q.fibWord(q.MAX_LEN).length, q.MAX_LEN);
  assert.deepEqual(q.rationalWord(10, 3, 5), [0, 1, 0, 1, 1, 0, 1, 0, 1, 1]);
  assert.equal(q.rationalWord(0, 3, 5), null); assert.equal(q.rationalWord(q.MAX_LEN + 1, 3, 5), null); assert.equal(q.rationalWord(q.MAX_LEN, 3, 5).length, q.MAX_LEN); assert.equal(q.rationalWord(5, 1.5, 5), null);
  assert.equal(q.rationalWord(5, 3, 0), null); assert.equal(q.rationalWord(5, 3, 1.5), null); assert.equal(q.rationalWord(5, -1, 5), null);
  assert.equal(q.rationalWord(1, 0, 1).length, 1);
});

test('chain: gaps 1 and phi, mean spacing 1 + 1/phi^2', () => {
  const x = q.chain([0, 1, 1, 0]);
  assert.equal(x.length, 5);
  near(x[1], 1); near(x[2] - x[1], q.PHI); near(x[3] - x[2], q.PHI); near(x[4] - x[3], 1);
  const long = q.chain(q.fibWord(20000));
  near((long[long.length - 1] - long[0]) / 20000, q.SPACING, 1e-3);
  near(q.RHO * q.SPACING, 1);
  assert.equal(q.chain([0, 2]), null); assert.equal(q.chain('01'), null); assert.equal(q.chain([-1]), null);
  assert.deepEqual(q.chain([]), [0]);
});

test('CUT AND PROJECT: the strip projection of Z^2 IS the Fibonacci chain', () => {
  const pts = q.cutProject(400);
  assert.ok(pts.length > 500 && pts.length < 600);
  for (let i = 1; i < pts.length; i++) assert.ok(pts[i] > pts[i - 1]);        // sorted, distinct
  assert.ok(pts[pts.length - 1] <= 400);
  assert.equal(pts[0], 0);                                                    // the origin is in the half-open strip
  const gw = q.gapWord(pts), fw = q.fibWord(400);
  assert.ok(gw !== null);
  assert.ok(q.languageEqual(gw.slice(0, 300), fw, 10));                       // same factors as the exact floor-construction
  const longFrac = gw.reduce((a, b) => a + b, 0) / gw.length;
  near(longFrac, 1 / q.PHI, 0.02);
  const t = Math.atan(1 / q.PHI);                                             // the golden angle: tan t = 1/phi
  const gaps = new Set(pts.slice(1).map((p, i) => (p - pts[i]).toFixed(6)));
  assert.equal(gaps.size, 2);
  assert.ok(gaps.has(Math.cos(t).toFixed(6)) && gaps.has(Math.sin(t).toFixed(6)));
  near(Math.cos(t) / Math.sin(t), q.PHI, 1e-12);
  assert.equal(q.cutProject(0.5), null); assert.equal(q.cutProject(q.MAX_X + 1), null); assert.ok(q.cutProject(q.MAX_X).length > 20000); assert.equal(q.cutProject(0.999), null); assert.ok(q.cutProject(1) !== null); assert.equal(q.cutProject(NaN), null); assert.equal(q.cutProject('9'), null);
  assert.equal(q.cutProject(1).length >= 1, true);
});

test('gapWord', () => {
  assert.deepEqual(q.gapWord([0, 1, 2, 4, 5, 7]), [0, 0, 1, 0, 1]);
  assert.deepEqual(q.gapWord([0, 1, 2, 3]), [0, 0, 0]);                       // one gap length
  assert.equal(q.gapWord([0, 1, 3, 6]), null);                                // three gap lengths
  assert.equal(q.gapWord([0, 1]), null);
  assert.equal(q.gapWord('abc'), null); assert.equal(q.gapWord([0, 1, NaN]), null);
  assert.equal(q.gapWord([0, 1, 'a']), null); assert.equal(q.gapWord(['a', 'b']), null); assert.equal(q.gapWord({ length: 5 }), null);
  assert.deepEqual(q.gapWord([0, 1, 2]), [0, 0]);
  assert.equal(q.gapWord(new Array(200000).fill(0).map((_, i) => i)).length, 199999);   // no spread: a long list must not blow the stack
  assert.deepEqual(q.gapWord([0, 1, 3]), [0, 1]);
});

test('aperiodicity: complexity L+1, no exact period, near-periods only at Fibonacci numbers', () => {
  const w = q.fibWord(3000);
  assert.deepEqual(q.complexity(w, 12), [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);   // Sturmian: p(L) = L+1
  assert.deepEqual(q.complexity(q.rationalWord(3000, 3, 5), 8), [2, 3, 4, 5, 5, 5, 5, 5]);   // periodic: bounded by the period
  assert.equal(q.mismatch(q.rationalWord(100, 3, 5), 5), 0);                   // an exact period
  assert.ok(q.mismatch(q.rationalWord(100, 3, 5), 3) > 0);
  for (let p = 1; p <= 400; p++) assert.ok(q.mismatch(w, p) > 0);               // the golden word has NO translational period
  const best = q.bestPeriod(w, 400);
  assert.equal(best.p, 377); assert.ok(best.frac > 0 && best.frac < 0.01);      // F_14 = 377: the best near-period, still not exact
  assert.deepEqual(q.bestPeriod(q.rationalWord(500, 3, 5), 100), { p: 5, frac: 0 });
  assert.equal(q.bestPeriod([0, 1], 2), null); assert.deepEqual(q.bestPeriod([0, 1, 0, 1], 1), { p: 1, frac: 1 }); assert.equal(q.bestPeriod([0, 1, 0, 1], 0), null); assert.equal(q.bestPeriod([0, 1, 0, 1], 1.5), null); assert.equal(q.bestPeriod([0, 1, 0, 1], 4), null); assert.deepEqual(q.bestPeriod(q.rationalWord(500, 3, 5), 5), { p: 5, frac: 0 }); assert.equal(q.bestPeriod([0, 1, 0], 0), null); assert.equal(q.bestPeriod('x', 1), null);
  assert.equal(q.bestPeriod([0, 1, 0], 2).p >= 1, true);
  assert.equal(q.mismatch([0, 1], 2), null); assert.equal(q.mismatch([0, 1], 0), null); assert.equal(q.mismatch([0, 1, 0], 1.5), null); assert.equal(q.mismatch('x', 1), null);
  assert.equal(q.mismatch([0, 1], 1), 1);
  assert.equal(q.factors([0, 1, 0], 4), null); assert.equal(q.factors([0, 1, 0], 0), null); assert.equal(q.factors([0, 1, 0], 1.5), null); assert.equal(q.factors('x', 1), null);
  assert.equal(q.factors([0, 1, 0], 3).size, 1);
  assert.equal(q.complexity([0, 1], 3), null); assert.equal(q.complexity([0, 1], 0), null); assert.equal(q.complexity('x', 1), null);
  assert.deepEqual(q.complexity([0, 1], 2), [2, 1]); assert.deepEqual(q.complexity([0, 1], 1), [2]);
  assert.equal(q.languageEqual([0, 1, 0, 0, 1], [1, 0, 1], 1), true);
  assert.equal(q.languageEqual([0, 0, 0], [0, 1, 0], 1), false);              // different factor counts
  assert.equal(q.languageEqual([0, 0, 1, 1], [0, 1, 0, 1], 2), false);         // same count, different factors
  assert.equal(q.languageEqual([0, 1], [0, 1], 3), false);
  assert.equal(q.languageEqual([0, 0, 0], [0, 0], 3), false);                  // identical up to L = 2, then ONLY the second word is too short
  assert.equal(q.languageEqual([0, 0], [0, 0, 0], 3), false);                  // ... then ONLY the first word is too short
  assert.equal(q.languageEqual([0, 0, 1], [0, 1, 1], 2), false);               // equal counts, different factors                     // asked for factors longer than the word
});

test('Fourier: the golden chain is PURE-POINT — peaks grow like N at 2 pi rho (m + n phi)', () => {
  const S = (N, k) => q.structure(q.chain(q.fibWord(N)), k);
  const k = q.braggK(1, 0);
  const r1 = S(250, k), r2 = S(500, k), r3 = S(1000, k);
  assert.ok(r2 / r1 > 1.9 && r2 / r1 < 2.1);                                    // Bragg: S ~ N
  assert.ok(r3 / r2 > 1.9 && r3 / r2 < 2.1);
  assert.ok(S(1000, q.braggK(0, 1)) > 300);
  assert.ok(S(1000, q.braggK(1, 1)) > 300);
  assert.ok(S(1000, 2.345) < 20);                                               // off-module: no Bragg peak
  near(q.braggK(0, 0), 0);
  near(q.braggK(1, 0), 2 * Math.PI * q.RHO);
  near(q.braggK(0, 1), 2 * Math.PI * q.RHO * q.PHI);
  assert.equal(q.structure([5], 3), 1);                                         // one point: S = 1
  near(q.structure([0, 1, 2, 3], 2 * Math.PI), 4);                              // a lattice at its own reciprocal vector
  assert.equal(q.structure([], 1), null); assert.equal(q.structure([1], NaN), null); assert.equal(q.structure('x', 1), null);
  const sp = q.scan(q.chain(q.fibWord(500)), 0.5, 5, 0.002);
  assert.equal(sp.length, 2251);
  const top = q.peaks(sp, 30).sort((a, b) => b.S - a.S);
  assert.ok(top.length >= 2);
  for (const p of top.slice(0, 3)) assert.ok(q.nearestModule(p.k, 4).err < 2e-3);
  assert.equal(q.peaks([{ k: 0, S: 1 }, { k: 1, S: 5 }, { k: 2, S: 1 }], 2).length, 1);
  assert.equal(q.peaks([{ k: 0, S: 1 }, { k: 1, S: 5 }, { k: 2, S: 1 }], 5).length, 0);   // strictly above the floor
  assert.equal(q.peaks([{ k: 0, S: 5 }, { k: 1, S: 5 }, { k: 2, S: 1 }], 2).length, 1);   // plateau: counted once
  assert.equal(q.peaks([{ k: 0, S: 1 }, { k: 1, S: 5 }, { k: 2, S: 5 }], 2).length, 0);
  assert.equal(q.peaks('x', 1), null);
  assert.equal(q.scan([1], 0, 1, 0), null); assert.equal(q.scan([1], 1, 0, 0.1), null); assert.equal(q.scan('x', 0, 1, 0.1), null);
  assert.equal(q.scan([1], 0, q.MAX_STEPS + 1, 1), null); assert.equal(q.scan([1], 0, q.MAX_STEPS, 1).length, q.MAX_STEPS + 1);
  assert.equal(q.scan([1], 1, 1, 0.1), null); assert.equal(q.scan([1], 0, 1, -0.1), null);
  assert.equal(q.scan([1], 0, 1, 0.5).length, 3);
});

test('nearestModule', () => {
  const n = q.nearestModule(q.braggK(2, -3), 4);
  assert.deepEqual([n.m, n.n], [2, -3]); near(n.err, 0);
  const n2 = q.nearestModule(q.braggK(-1, 2) + 0.0001, 3);
  assert.deepEqual([n2.m, n2.n], [-1, 2]); near(n2.err, 0.0001, 1e-9);
  assert.deepEqual([q.nearestModule(q.braggK(3, 3), 3).m, q.nearestModule(q.braggK(3, 3), 3).n], [3, 3]);       // the search reaches the box edge
  assert.deepEqual([q.nearestModule(q.braggK(-3, -3), 3).m, q.nearestModule(q.braggK(-3, -3), 3).n], [-3, -3]);
  assert.deepEqual(q.nearestModule(q.braggK(0, 0), 0), { m: 0, n: 0, err: 0 });
  assert.ok(q.nearestModule(1e6, 2).err > 1e5);
  assert.equal(q.nearestModule(NaN, 2), null); assert.equal(q.nearestModule(1, 51), null); assert.equal(q.nearestModule(1, -1), null);
  assert.equal(q.nearestModule(1, 1.5), null); assert.equal(q.nearestModule(1, 50).m >= -50, true); assert.equal(q.nearestModule('1', 2), null);
});

test('discrepancy: the golden winding is low-discrepancy, an RNG is not', () => {
  assert.equal(q.starDisc([0.5]), 0.5);
  near(q.starDisc([0.25, 0.75]), 0.25);
  const grid = Array.from({ length: 10 }, (_, i) => (2 * i + 1) / 20);
  near(q.starDisc(grid), 1 / 20);                                               // the best possible, 1/(2N)
  near(q.starDisc([0.9, 0.1]), 0.4);                                            // order-insensitive
  near(q.starDisc([0, 0]), 1); near(q.starDisc([1]), 1);
  near(q.starDisc([1, 1]), 1);
  assert.equal(q.starDisc([]), null); assert.equal(q.starDisc([1.1]), null); assert.equal(q.starDisc([-0.1]), null); assert.equal(q.starDisc(['a']), null); assert.equal(q.starDisc('x'), null);
  assert.equal(q.starDisc([0, 1]) > 0, true);
  const g = q.goldenPoints(1000);
  near(g[0], q.PHI - 1); near(g[1], 2 * q.PHI - 3);
  assert.ok(g.every((x) => x >= 0 && x < 1));
  const dG = q.starDisc(g);
  assert.ok(dG < 0.01);                                                          // O(log N / N)
  let rngWins = 0;
  for (let s = 1; s <= 5; s++) {
    let a = s; const xs = Array.from({ length: 1000 }, () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; });
    if (q.starDisc(xs) < dG) rngWins++;
  }
  assert.equal(rngWins, 0);
  assert.equal(q.goldenPoints(0), null); assert.equal(q.goldenPoints(q.MAX_LEN + 1), null); assert.equal(q.goldenPoints(q.MAX_LEN).length, q.MAX_LEN); assert.equal(q.goldenPoints(1.5), null);
  assert.equal(q.goldenPoints(1).length, 1);
});

test('the winding thread on the unit square and its 2-D discrepancy', () => {
  const W = q.windingPoints(200);
  assert.equal(W.length, 200);
  near(W[0][0], 1 / (2 * Math.PI)); near(W[0][1], 1.61803398875 / (2 * Math.PI));
  assert.ok(W.every((p) => p[0] >= 0 && p[0] < 1 && p[1] >= 0 && p[1] < 1));
  near(q.windingPoints(1, 2)[0][1], 2 / (2 * Math.PI));
  assert.equal(q.windingPoints(0), null); assert.equal(q.windingPoints(200001), null); assert.equal(q.windingPoints(1.5), null);
  assert.equal(q.windingPoints(200000).length, 200000);
  near(q.disc2([[0.5, 0.5]], 2), 0.5);                                           // box [0,1)x[0,.5) is empty but has area .5
  near(q.disc2([[0.1, 0.1]], 2), 0.75);                                          // (0.5,0.5): 1 point vs area .25
  assert.equal(q.disc2([[0.5, 0.5]], 1), null); assert.equal(q.disc2([], 4), null); assert.equal(q.disc2('x', 4), null); assert.equal(q.disc2([[0, 0]], 257), null);
  assert.equal(q.disc2([[0.5, 0.5]], 2.5), null);
  assert.ok(q.disc2([[0.5, 0.5]], 256) > 0.49);                          // G = 256 is the largest allowed grid
  near(q.disc2([[0.5, 0.25]], 2), 0.5);                                           // a point ON a box edge is outside it (strict) — first coordinate
  near(q.disc2([[0.25, 0.5]], 2), 0.5);                                           // — second coordinate
  near(q.disc2([[0.1, 0.1], [0.9, 0.1]], 2), 0.5);                                // the worst box is the right-hand column a = 1
  near(q.disc2([[0.1, 0.1], [0.1, 0.9]], 2), 0.5);                                // the worst box is the top row b = 1
  const dw = q.disc2(q.windingPoints(400), 24);
  let a = 7; const R = () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; };
  const dr = q.disc2(Array.from({ length: 400 }, () => [R(), R()]), 24);
  assert.ok(dw < dr);
});
