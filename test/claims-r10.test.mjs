import test from 'node:test';
import assert from 'node:assert/strict';
import { R10_BARS, evaluateR10 } from '../src/claims-r10.mjs';

const base = () => ({ ship: { correct: 262, bytes: 44000 }, r9data: { correct: 250, bytes: 44000 }, few: { correct: 240, bytes: 44000 }, manyeq: { correct: 252, bytes: 44000 }, nat: { correct: 250, bytes: 44000 }, valAcc: 0.6, testAcc: 0.52 });
const v = (m) => Object.fromEntries(evaluateR10(m).map((x) => [x.id, x]));

test('the bars are pinned', () => {
  assert.deepEqual({ ...R10_BARS }, { MARGIN: 12, GAP_MAX: 0.08, EQ_MIN: 0.95, EQ_MAX: 1.05 });
  assert.ok(Object.isFrozen(R10_BARS));
});

test('all four pass exactly on their bars', () => {
  const r = v(base());
  for (const id of ['C23', 'C24', 'C25', 'C26']) assert.equal(r[id].pass, true, id);
  assert.equal(r.C23.value, 12); assert.equal(r.C25.value, 12); assert.equal(r.C26.value, 12);
  assert.ok(Math.abs(r.C24.value - 0.08) < 1e-12);
  assert.equal(r.C23.bar, 12); assert.equal(r.C24.bar, 0.08); assert.equal(r.C25.bar, 12); assert.equal(r.C26.bar, 12);
  assert.deepEqual(evaluateR10(base()).map((x) => x.id), ['C23', 'C24', 'C25', 'C26']);
  for (const x of evaluateR10(base())) assert.ok(x.claim.length > 40);
});

test('11 is red, 13 is green', () => {
  assert.equal(v({ ...base(), ship: { correct: 261, bytes: 44000 } }).C23.pass, false);
  assert.equal(v({ ...base(), ship: { correct: 263, bytes: 44000 } }).C23.pass, true);
  assert.equal(v({ ...base(), manyeq: { correct: 251, bytes: 44000 } }).C25.pass, false);
  assert.equal(v({ ...base(), manyeq: { correct: 253, bytes: 44000 } }).C25.pass, true);
  assert.equal(v({ ...base(), nat: { correct: 251, bytes: 44000 } }).C26.pass, false);
  assert.equal(v({ ...base(), nat: { correct: 249, bytes: 44000 } }).C26.pass, true);
});

test('C24: the gap is two-sided and bounded at 8 points', () => {
  assert.equal(v({ ...base(), testAcc: 0.51 }).C24.pass, false);
  assert.equal(v({ ...base(), testAcc: 0.68 }).C24.pass, true);
  assert.equal(v({ ...base(), testAcc: 0.69 }).C24.pass, false);
  assert.equal(v({ ...base(), testAcc: 0.6 }).C24.value, 0);
  assert.equal(v({ ...base(), valAcc: 1.5, testAcc: 1.5 }).C24.pass, false);
  assert.equal(v({ ...base(), valAcc: -0.1, testAcc: -0.1 }).C24.pass, false);
  assert.equal(v({ ...base(), valAcc: 1, testAcc: 1 }).C24.pass, true);
  assert.equal(v({ ...base(), valAcc: 0, testAcc: 0 }).C24.pass, true);
  assert.equal(v({ ...base(), valAcc: 0.6, testAcc: 1 }).C24.pass, false);
  assert.equal(v({ ...base(), valAcc: 1, testAcc: 0.95 }).C24.pass, true);
  assert.equal(v({ ...base(), valAcc: 0, testAcc: 0.05 }).C24.pass, true);
});

test('equal bytes: 95% and 105% are in, outside is red', () => {
  assert.equal(v({ ...base(), r9data: { correct: 250, bytes: 41800 } }).C23.pass, true);
  assert.equal(v({ ...base(), r9data: { correct: 250, bytes: 41799 } }).C23.pass, false);
  assert.equal(v({ ...base(), r9data: { correct: 250, bytes: 46200 } }).C23.pass, true);
  assert.equal(v({ ...base(), r9data: { correct: 250, bytes: 46201 } }).C23.pass, false);
  assert.equal(v({ ...base(), manyeq: { correct: 252, bytes: 41800 } }).C25.pass, true);
  assert.equal(v({ ...base(), manyeq: { correct: 252, bytes: 41799 } }).C25.pass, false);
  assert.equal(v({ ...base(), manyeq: { correct: 252, bytes: 46201 } }).C25.pass, false);
  assert.equal(v({ ...base(), nat: { correct: 250, bytes: 41799 } }).C26.pass, false);
  assert.equal(v({ ...base(), nat: { correct: 250, bytes: 46200 } }).C26.pass, true);
  assert.equal(v({ ...base(), nat: { correct: 250, bytes: 46201 } }).C26.pass, false);
});

test('a missing or non-finite number is red; garbage never throws', () => {
  assert.equal(v({ ...base(), r9data: {} }).C23.pass, false);
  assert.equal(v({ ...base(), ship: { correct: '262', bytes: 44000 } }).C23.pass, false);
  assert.equal(v({ ...base(), few: { correct: Infinity, bytes: 44000 } }).C25.pass, false);
  assert.equal(v({ ...base(), ship: { correct: Infinity, bytes: 44000 } }).C23.pass, false);
  assert.equal(v({ ...base(), manyeq: { correct: Infinity, bytes: 44000 } }).C25.pass, false);
  assert.equal(v({ ...base(), r9data: { correct: 250, bytes: Infinity } }).C23.pass, false);
  assert.equal(v({ ...base(), valAcc: undefined }).C24.pass, false);
  assert.equal(v({ ...base(), testAcc: NaN }).C24.pass, false);
  assert.equal(v({ ...base(), nat: null }).C26.pass, false);
  for (const g of [undefined, null, 0, 'x', [], {}, { ship: 5 }]) { const r = evaluateR10(g); assert.equal(r.length, 4); for (const x of r) assert.equal(x.pass, false); }
});
