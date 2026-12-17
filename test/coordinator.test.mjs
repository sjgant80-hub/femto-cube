import test from 'node:test';
import assert from 'node:assert/strict';
import { entropy, surprise, baseline, observe, threshold, stream, fixed, settle } from '../src/coordinator.mjs';
import { pack, unpack } from '../src/femto.mjs';
import { fnv1a } from '../src/featurize.mjs';

const close = (a, b, e = 1e-12) => assert.ok(Math.abs(a - b) <= e, `${a} vs ${b}`);

test('entropy: normalised, exact, refuses what is not a distribution', () => {
  close(entropy([0.5, 0.5]), 1);
  close(entropy([1, 0]), 0);
  close(entropy([0, 1, 0, 0]), 0);
  close(entropy([0.25, 0.25, 0.25, 0.25]), 1);
  close(entropy([0.5, 0.25, 0.25]), (0.5 * Math.log(2) + 0.5 * Math.log(4)) / Math.log(3));
  close(entropy([0.9, 0.1]), -(0.9 * Math.log(0.9) + 0.1 * Math.log(0.1)) / Math.log(2));
  for (const bad of [null, undefined, 'ab', {}, [], [1], [0.5, '0.5'], [0.5, -0.1], [1.2, 0], [NaN, 0.5], [0.5, Infinity]]) assert.ok(Number.isNaN(entropy(bad)), JSON.stringify(bad));
  close(entropy([0, 0]), 0); // the sum is not checked: an all-zero answer has no surprise
  close(entropy([1, 1]), 0);
});

test('surprise: the entropy of a femto answer, NaN when it cannot answer', () => {
  const D = 4096, K = 2, w = new Int8Array(K * D);
  w[0 * D + (fnv1a('w:sure') % D)] = 100; // "sure" pushes label 0 hard
  const m = unpack(pack({ K, D, scale: 0.1, bias: new Int8Array(K), w }));
  assert.ok(surprise(m, 'sure') < 0.01);
  close(surprise(m, 'nothing known here'), 1);
  assert.ok(Number.isNaN(surprise(null, 'x')));
  assert.ok(Number.isNaN(surprise({}, 'x')));
  assert.ok(surprise(m, 12) >= 0); // a non-string is read as its string
});

test('baseline: from the prior, or empty when the prior is not usable', () => {
  assert.deepEqual(baseline({ mean: 0.4, sd: 0.2, n: 8 }), { n: 8, mean: 0.4, v: 0.04000000000000001 });
  assert.deepEqual(baseline({ mean: 0, sd: 0, n: 0 }), { n: 0, mean: 0, v: 0 });
  for (const p of [null, undefined, 3, {}, { mean: 0.4, sd: 0.2 }, { mean: -0.1, sd: 0.2, n: 8 }, { mean: 0.4, sd: -1, n: 8 }, { mean: 0.4, sd: 0.2, n: -1 }, { mean: NaN, sd: 0.2, n: 1 }, { mean: 0.4, sd: Infinity, n: 1 }, { mean: '0.4', sd: 0.2, n: 1 }])
    assert.deepEqual(baseline(p), { n: 0, mean: 0, v: 0 }, JSON.stringify(p));
});

test('observe: an exact running mean and variance, a window that forgets, NaN ignored', () => {
  let s = baseline(null);
  for (const h of [1, 2, 3, 4]) s = observe(s, h, 100);
  close(s.mean, 2.5); close(s.v, 1.25); assert.equal(s.n, 4); // population variance of 1..4
  s = observe(s, NaN, 100); assert.deepEqual(s, { n: 4, mean: 2.5, v: 1.25 });
  s = observe(s, Infinity, 100); assert.equal(s.n, 4);
  // window 2: after the window fills, each new value counts 1/2
  let w = baseline(null);
  w = observe(w, 0, 2); assert.deepEqual(w, { n: 1, mean: 0, v: 0 });
  w = observe(w, 4, 2); close(w.mean, 2); close(w.v, 4); assert.equal(w.n, 2);
  w = observe(w, 4, 2); close(w.mean, 3); assert.equal(w.n, 2); close(w.v, 3);
  // the prior counts as n observations
  let p = baseline({ mean: 1, sd: 0, n: 3 });
  p = observe(p, 5, 100); close(p.mean, 2); assert.equal(p.n, 4); close(p.v, (4 * 3) / 4);
});

test('threshold: baseline + k * spread; a negative variance never reaches the square root', () => {
  close(threshold({ mean: 0.5, v: 0.04 }, 1), 0.7);
  close(threshold({ mean: 0.5, v: 0.04 }, -0.5), 0.4);
  close(threshold({ mean: 0.5, v: 0.04 }, 0), 0.5);
  close(threshold({ mean: 0.5, v: -1e-18 }, 2), 0.5);
});

test('stream: each record against the baseline of the records BEFORE it; NaN always routes', () => {
  const r = stream([0.2, 0.9, 0.2, 0.25, NaN, 0.1], { prior: { mean: 0.3, sd: 0.1, n: 2 }, k: 1, W: 10 });
  assert.equal(r.length, 6);
  close(r[0].thr, 0.4); assert.equal(r[0].route, false);
  assert.equal(r[1].route, true); // 0.9 is far above
  assert.ok(r[2].thr > 0.4); // the 0.9 widened the spread and raised the mean
  assert.equal(r[4].route, true); assert.ok(Number.isNaN(r[4].h));
  close(r[5].thr, r[4].thr); // the NaN was not folded in
  assert.deepEqual(r.map((x) => x.route), [false, true, false, false, true, false]);
  // exactly on the threshold does not route
  const e = stream([0.5], { prior: { mean: 0.5, sd: 0, n: 1 }, k: 1, W: 4 });
  assert.equal(e[0].route, false); close(e[0].thr, 0.5);
  assert.equal(stream([0.5 + 1e-9], { prior: { mean: 0.5, sd: 0, n: 1 }, k: 1, W: 4 })[0].route, true);
  assert.deepEqual(stream(null, {}), []); assert.deepEqual(stream([0.3], null).length, 1);
  assert.equal(stream([0.3], null)[0].route, true); // no k: the threshold is NaN and a record cannot be shown to sit under it, so it goes across
});

test('fixed: one constant threshold', () => {
  assert.deepEqual(fixed([0.1, 0.5, 0.6, NaN], 0.5).map((x) => x.route), [false, false, true, true]);
  assert.deepEqual(fixed(null, 0.5), []);
  assert.equal(fixed([0.4], 0.5)[0].thr, 0.5);
});

test('settle: femtos settle only an accepted answer that was not handed across', () => {
  assert.equal(settle(true, false), 'femto');
  assert.equal(settle(true, true), 'vertex7');
  assert.equal(settle(false, false), 'vertex7');
  assert.equal(settle(false, true), 'vertex7');
  assert.equal(settle(1, false), 'vertex7');
  assert.equal(settle(true, 0), 'vertex7');
});
