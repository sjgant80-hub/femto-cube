import test from 'node:test';
import assert from 'node:assert/strict';
import { shiftLogits, shiftProbs, negate, shiftHead } from '../src/calib.mjs';

const close = (a, b, e = 1e-9) => Math.abs(a - b) <= e;

test('a zero shift is the plain softmax', () => {
  const r = shiftLogits([1, 2, 3], [0, 0, 0]);
  assert.ok(close(r.probs.reduce((a, b) => a + b, 0), 1)); assert.equal(r.top, 2); assert.ok(close(r.p, Math.exp(3) / (Math.exp(1) + Math.exp(2) + Math.exp(3)))); assert.ok(close(r.margin, r.p - r.probs[1]));
});

test('a shift moves the answer and the probabilities exactly as the logits move', () => {
  const r = shiftLogits([1, 2, 3], [3, 0, 0]);
  assert.equal(r.top, 0); const z = [4, 2, 3], t = z.reduce((a, v) => a + Math.exp(v), 0); assert.ok(close(r.probs[0], Math.exp(4) / t));
  assert.equal(shiftLogits([1, 2, 3], [0, 2, 0]).top, 1); assert.equal(shiftLogits([5, 0, 0], [-10, 0, 0]).top, 1);
});

test('probabilities in, the same shift: log p + delta', () => {
  const p = [0.2, 0.3, 0.5], r = shiftProbs(p, [1.5, 0, 0]);
  assert.equal(r.top, 0); const e = [0.2 * Math.exp(1.5), 0.3, 0.5], t = e.reduce((a, b) => a + b, 0); assert.ok(close(r.probs[0], e[0] / t)); assert.ok(close(r.probs[2], 0.5 / t));
  assert.equal(shiftProbs(p, [0, 0, 0]).top, 2); assert.ok(close(shiftProbs(p, [0, 0, 0]).probs[1], 0.3));
  assert.equal(shiftProbs([0, 1, 0], [0, 0, 5]).top, 1); // a zero probability stays (almost) out of reach
});

test('negate takes a shift back out', () => {
  const d = [0.4, -1.2, 0.8], p = [0.1, 0.6, 0.3], there = shiftProbs(p, d), back = shiftProbs(there.probs, negate(d));
  for (let k = 0; k < 3; k++) assert.ok(close(back.probs[k], p[k], 1e-9)); assert.equal(back.top, 1);
  assert.deepEqual(negate([1, -2, 0]), [-1, 2, 0]); assert.deepEqual(negate(null), []); assert.deepEqual(negate([NaN, 2]), [0, -2]);
});

test('a delta that is not K finite numbers shifts nothing', () => {
  const plain = shiftLogits([1, 2, 3], [0, 0, 0]);
  for (const bad of [null, undefined, [], [1, 2], [1, 2, 3, 4], [NaN, 0, 0], ['1', 0, 0], [Infinity, 0, 0], 5, 'x', {}]) { const r = shiftLogits([1, 2, 3], bad); assert.deepEqual(r.probs, plain.probs); assert.equal(r.top, plain.top); }
});

test('hostile input: null, never a throw', () => {
  for (const z of [null, undefined, 7, 'x', {}, [], [1], [NaN, 1], [1, Infinity], ['1', 2], [1, null]]) assert.equal(shiftLogits(z, [0, 0]), null, JSON.stringify(z));
  for (const p of [null, undefined, 7, [], [1], [-1, 2], [NaN, 1], [0, 0], ['a', 'b']]) assert.equal(shiftProbs(p, [0, 0]), null, JSON.stringify(p));
  assert.ok(shiftLogits([1000, 1001, 999], [0, 0, 0]).probs.every((v) => Number.isFinite(v))); // no overflow
});

test('a tie goes to the lower class, and the margin is non-negative', () => {
  const r = shiftLogits([2, 2, 1], [0, 0, 0]); assert.equal(r.top, 0); assert.ok(close(r.margin, 0)); assert.ok(r.margin >= 0);
});

test('two classes are enough: a pair of logits or probabilities is an answer', () => {
  const a = shiftLogits([0, 1], [0, 0]); assert.ok(a !== null); assert.equal(a.top, 1); assert.ok(close(a.probs[0] + a.probs[1], 1));
  const b = shiftProbs([0.4, 0.6], [2, 0]); assert.ok(b !== null); assert.equal(b.top, 0);
  assert.equal(shiftLogits([0], [0]), null); assert.equal(shiftProbs([1], [0]), null);
});

test('the second-best class sets the margin, zero when the rest are all out of reach', () => {
  const r = shiftProbs([0.5, 0.3, 0.2], [0, 0, 0]); assert.ok(close(r.margin, 0.2)); assert.equal(r.top, 0);
  const s = shiftProbs([1, 0, 0], [0, 0, 0]); assert.ok(close(s.margin, s.p - Math.max(s.probs[1], s.probs[2])));
});

const head = (bias, w, scale = 0.1) => ({ head: { K: bias.length, D: 2, scale, bias: Int8Array.from(bias), w: Int8Array.from(w) }, other: 'kept' });

test('shiftHead adds the shift to the head bias in int8 units and keeps everything else', () => {
  const m = head([0, 10, -20], [1, 2, 3, 4, 5, 6]), s = shiftHead(m, [1, -0.5, 0]);
  assert.deepEqual(Array.from(s.head.bias), [10, 5, -20]); assert.deepEqual(Array.from(s.head.w), [1, 2, 3, 4, 5, 6]); assert.equal(s.head.scale, Math.fround(0.1)); assert.equal(s.other, 'kept'); assert.equal(s.head.K, 3);
  assert.deepEqual(Array.from(m.head.bias), [0, 10, -20]); // the original is not touched
});

test('shiftHead and the logits agree: the shifted head answers as the shift on its logits', () => {
  const m = head([5, 5, 5], [10, 0, 0, 10, -10, -10]), z = (mm, a) => Array.from({ length: 3 }, (_, k) => (mm.head.w[k * 2] * a[0] + mm.head.w[k * 2 + 1] * a[1] + mm.head.bias[k]) * mm.head.scale), d = [0.7, -0.3, 0.2];
  const plain = z(m, [1, 2]), shifted = z(shiftHead(m, d), [1, 2]);
  for (let k = 0; k < 3; k++) assert.ok(Math.abs(shifted[k] - (plain[k] + d[k])) <= 0.05 + 1e-9); // within half an int8 step of the bias (0.1 / 2)
});

test('shiftHead rescales the head when a shifted bias would leave the int8 range', () => {
  const m = head([120, 0, 0], [100, -100, 50, 20, 0, 5]), s = shiftHead(m, [3, 0, 0]); // 120 + 30 = 150 units: the scale grows
  assert.ok(s.head.scale > Math.fround(0.1)); for (const v of [...s.head.bias, ...s.head.w]) assert.ok(v >= -127 && v <= 127);
  assert.ok(Math.abs(s.head.bias[0] * s.head.scale - (120 * 0.1 + 3)) <= s.head.scale); assert.ok(Math.abs(s.head.w[0] * s.head.scale - 100 * 0.1) <= s.head.scale);
});

test('shiftHead and negate: taking a shift back out returns the head (to the bias step)', () => {
  const m = head([4, -9, 30], [1, 2, 3, 4, 5, 6]), d = [0.9, -1.1, 0.4], back = shiftHead(shiftHead(m, d), negate(d));
  for (let k = 0; k < 3; k++) assert.ok(Math.abs(back.head.bias[k] - m.head.bias[k]) <= 1);
});

test('shiftHead: a delta that is not K finite numbers changes nothing; a model without a head is null', () => {
  const m = head([1, 2, 3], [1, 2, 3, 4, 5, 6]);
  for (const bad of [null, undefined, [], [1, 2], [NaN, 0, 0], ['1', 0, 0], [Infinity, 0, 0], 5]) assert.equal(shiftHead(m, bad), m);
  for (const bad of [null, undefined, 7, 'x', {}, { head: null }, { head: { bias: [1], w: [1], scale: 0 } }, { head: { bias: [1], w: [1], scale: NaN } }, { head: { w: [1], scale: 1 } }]) assert.equal(shiftHead(bad, [0]), null);
});
