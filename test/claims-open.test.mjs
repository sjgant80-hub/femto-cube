import test from 'node:test';
import assert from 'node:assert/strict';
import { OPEN_BARS, evaluateOpen } from '../src/claims-open.mjs';

const base = () => ({ decisions: 400, femto: 200, calls: 200, bes: { correct: 312 }, fixed: { correct: 300 }, sub: { correct: 262, bytes: 44000 }, flat: { correct: 250, bytes: 44000 }, diff: { correct: 262, bytes: 44000 }, nodiff: { correct: 250, bytes: 44000 } });
const v = (m) => Object.fromEntries(evaluateOpen(m).map((x) => [x.id, x]));

test('the bars are pinned', () => {
  assert.deepEqual({ ...OPEN_BARS }, { SETTLE_MIN: 0.5, CALL_MAX: 0.5, MARGIN: 12, EQ_MIN: 0.95, EQ_MAX: 1.05 });
  assert.ok(Object.isFrozen(OPEN_BARS));
});

test('all four pass exactly on their bars', () => {
  const r = v(base());
  for (const id of ['C19', 'C20', 'C21', 'C22']) assert.equal(r[id].pass, true, id);
  assert.equal(r.C19.value, 0.5); assert.equal(r.C20.value, 12); assert.equal(r.C21.value, 12); assert.equal(r.C22.value, 12);
  assert.equal(r.C19.bar, 0.5); assert.equal(r.C20.bar, 12);
  assert.deepEqual(evaluateOpen(base()).map((x) => x.id), ['C19', 'C20', 'C21', 'C22']);
  for (const x of evaluateOpen(base())) assert.ok(x.claim.length > 40);
});

test('C19: one decision short either way is red', () => {
  assert.equal(v({ ...base(), femto: 199 }).C19.pass, false);
  assert.equal(v({ ...base(), calls: 201 }).C19.pass, false);
  assert.equal(v({ ...base(), femto: 300, calls: 100 }).C19.pass, true);
  assert.equal(v({ ...base(), decisions: 0 }).C19.pass, false);
  assert.equal(v({ ...base(), femto: '200' }).C19.pass, false);
  assert.equal(v({ ...base(), calls: undefined }).C19.pass, false);
  assert.equal(v({ ...base(), femto: Infinity }).C19.pass, false); // only a finite count is a count
  assert.equal(v({ ...base(), bes: { correct: Infinity } }).C20.pass, false);
});

test('C20-C22: 11 is red, 13 is green, a missing number is red', () => {
  assert.equal(v({ ...base(), bes: { correct: 311 } }).C20.pass, false);
  assert.equal(v({ ...base(), bes: { correct: 313 } }).C20.pass, true);
  assert.equal(v({ ...base(), sub: { correct: 261, bytes: 44000 } }).C21.pass, false);
  assert.equal(v({ ...base(), diff: { correct: 261, bytes: 44000 } }).C22.pass, false);
  assert.equal(v({ ...base(), fixed: {} }).C20.pass, false);
  assert.equal(v({ ...base(), nodiff: { bytes: 44000 } }).C22.pass, false);
  assert.equal(v({ ...base(), flat: { correct: null, bytes: 44000 } }).C21.pass, false);
});

test('C21, C22 need equal bytes: 95% to 105% of the reference, inclusive', () => {
  assert.equal(v({ ...base(), flat: { correct: 250, bytes: 41800 } }).C21.pass, true);
  assert.equal(v({ ...base(), flat: { correct: 250, bytes: 41799 } }).C21.pass, false);
  assert.equal(v({ ...base(), flat: { correct: 250, bytes: 46200 } }).C21.pass, true);
  assert.equal(v({ ...base(), flat: { correct: 250, bytes: 46201 } }).C21.pass, false);
  assert.equal(v({ ...base(), nodiff: { correct: 250, bytes: 41799 } }).C22.pass, false);
  assert.equal(v({ ...base(), nodiff: { correct: 250, bytes: 46201 } }).C22.pass, false);
  assert.equal(v({ ...base(), nodiff: { correct: 250, bytes: 46200 } }).C22.pass, true);
  assert.equal(v({ ...base(), sub: { correct: 262 } }).C21.pass, false);
});

test('never throws on garbage', () => {
  for (const g of [null, undefined, 0, 'x', [], {}, { bes: null, sub: 3 }]) assert.equal(evaluateOpen(g).length, 4);
  assert.ok(evaluateOpen(null).every((x) => x.pass === false));
});
