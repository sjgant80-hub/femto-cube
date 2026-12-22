import test from 'node:test';
import assert from 'node:assert/strict';
import { R11_BARS, evaluateR11 } from '../src/claims-r11.mjs';

const good = () => ({
  sed: { arm: { correct: 265, bytes: 44444 }, ref: { correct: 253, bytes: 44294 } },
  abs: { inputs: 20000, violations: 0, refusals: 90, handed: 90, scoredWrong: 0 },
  cause: { perf: { n: 30, right: 2, refused: 18 }, refactor: { n: 30, right: 5, refused: 15 }, refusedShare: 0.4 },
  shadow: { auc: 0.7 },
  fold: { arm: { correct: 277, bytes: 44444 }, ref: { correct: 265, bytes: 44444 } },
});
const v = (m) => Object.fromEntries(evaluateR11(m).map((x) => [x.id, x]));

test('the bars are pinned', () => {
  assert.deepEqual({ ...R11_BARS }, { MARGIN: 12, EQ_MIN: 0.95, EQ_MAX: 1.05, INPUTS: 20000, EACH: 20, REFUSE_MIN: 0.05, REFUSE_MAX: 0.6, AUC_MIN: 0.7 });
  assert.ok(Object.isFrozen(R11_BARS));
});

test('all five pass exactly on their bars, in order', () => {
  const r = v(good());
  for (const id of ['C-SED', 'C-ABS', 'C-CAUSE', 'C-SHADOW', 'C-FOLD']) assert.equal(r[id].pass, true, id);
  assert.deepEqual(evaluateR11(good()).map((x) => x.id), ['C-SED', 'C-ABS', 'C-CAUSE', 'C-SHADOW', 'C-FOLD']);
  assert.equal(r['C-SED'].value, 12); assert.equal(r['C-FOLD'].value, 12); assert.equal(r['C-ABS'].value, 0); assert.equal(r['C-CAUSE'].value, 20); assert.equal(r['C-SHADOW'].value, 0.7);
  assert.equal(r['C-SED'].bar, 12); assert.equal(r['C-ABS'].bar, 0); assert.equal(r['C-CAUSE'].bar, 20); assert.equal(r['C-SHADOW'].bar, 0.7); assert.equal(r['C-FOLD'].bar, 12);
  for (const x of evaluateR11(good())) assert.ok(x.claim.length > 60);
});

test('C-SED and C-FOLD: 11 is red, 12 is green, at equal bytes only', () => {
  const g = good();
  assert.equal(v({ ...g, sed: { ...g.sed, arm: { correct: 264, bytes: 44444 } } })['C-SED'].pass, false);
  assert.equal(v({ ...g, sed: { ...g.sed, arm: { correct: 266, bytes: 44444 } } })['C-SED'].pass, true);
  assert.equal(v({ ...g, fold: { ...g.fold, arm: { correct: 276, bytes: 44444 } } })['C-FOLD'].pass, false);
  assert.equal(v({ ...g, fold: { ...g.fold, arm: { correct: 278, bytes: 44444 } } })['C-FOLD'].pass, true);
  // 95% and 105% are in, outside is red
  const at = (bytes) => v({ ...g, sed: { arm: { correct: 270, bytes }, ref: { correct: 253, bytes: 40000 } } })['C-SED'].pass;
  assert.equal(at(38000), true); assert.equal(at(37999), false); assert.equal(at(42000), true); assert.equal(at(42001), false);
  const atF = (bytes) => v({ ...g, fold: { arm: { correct: 290, bytes }, ref: { correct: 265, bytes: 40000 } } })['C-FOLD'].pass;
  assert.equal(atF(38000), true); assert.equal(atF(37999), false); assert.equal(atF(42000), true); assert.equal(atF(42001), false);
});

test('C-ABS: zero violations over at least 20,000 inputs, every refusal handed over, none scored wrong, and a refusal happened', () => {
  const g = good(), a = (o) => v({ ...g, abs: { ...g.abs, ...o } })['C-ABS'];
  assert.equal(a({}).pass, true);
  assert.equal(a({ violations: 1 }).pass, false); assert.equal(a({ violations: 1 }).value, 1);
  assert.equal(a({ inputs: 19999 }).pass, false); assert.equal(a({ inputs: 20001 }).pass, true);
  assert.equal(a({ handed: 89 }).pass, false); assert.equal(a({ handed: 91 }).pass, false);
  assert.equal(a({ scoredWrong: 1 }).pass, false);
  assert.equal(a({ refusals: 0, handed: 0 }).pass, false); // a femto that never refuses proves nothing
  assert.equal(a({ refusals: 1, handed: 1 }).pass, true);
  for (const bad of [NaN, '0', null, undefined, Infinity, -1]) { assert.equal(a({ violations: bad }).pass, false); assert.equal(a({ inputs: bad }).pass, false); }
  assert.equal(a({ scoredWrong: NaN }).pass, false); assert.equal(a({ scoredWrong: undefined }).pass, false);
});

test('C-CAUSE: perf and refactor each right-or-refused on 20 of 30, and neither frozen nor blown up', () => {
  const g = good(), c = (o) => v({ ...g, cause: { ...g.cause, ...o } })['C-CAUSE'];
  assert.equal(c({}).pass, true);
  assert.equal(c({ perf: { n: 30, right: 1, refused: 18 } }).pass, false); assert.equal(c({ perf: { n: 30, right: 1, refused: 18 } }).value, 19);
  assert.equal(c({ refactor: { n: 30, right: 4, refused: 15 } }).pass, false);
  assert.equal(c({ perf: { n: 30, right: 20, refused: 0 } }).pass, true); assert.equal(c({ perf: { n: 30, right: 0, refused: 30 } }).pass, true);
  assert.equal(c({ perf: { n: 30, right: 20, refused: 11 } }).pass, false); // more than the class holds is not a count
  assert.equal(c({ perf: { n: 29, right: 20, refused: 5 } }).pass, false); // fewer than 30 items
  assert.equal(c({ refusedShare: 0.04 }).pass, false); assert.equal(c({ refusedShare: 0.05 }).pass, true);
  assert.equal(c({ refusedShare: 0.6 }).pass, true); assert.equal(c({ refusedShare: 0.61 }).pass, false);
  for (const bad of [NaN, '0.4', null, undefined]) assert.equal(c({ refusedShare: bad }).pass, false);
  assert.equal(c({ perf: null }).pass, false); assert.equal(c({ refactor: undefined }).pass, false); assert.equal(c({ perf: { n: 30, right: '20', refused: 0 } }).pass, false);
  assert.equal(c({ perf: { n: 30, right: 25, refused: 5 }, refactor: { n: 30, right: 20, refused: 0 } }).value, 20); // the lower of the two
});

test('C-SHADOW: 0.70 is the bar', () => {
  const s = (auc) => v({ ...good(), shadow: { auc } })['C-SHADOW'].pass;
  assert.equal(s(0.7), true); assert.equal(s(0.6999), false); assert.equal(s(1), true); assert.equal(s(NaN), false); assert.equal(s('0.9'), false); assert.equal(s(null), false); assert.equal(s(undefined), false);
});

test('hostile input: nothing throws and everything is red', () => {
  for (const m of [null, undefined, 7, 'x', [], {}, { sed: 5 }, { abs: [] }, { cause: null }, { shadow: 'a' }, { fold: 3 }]) {
    const r = evaluateR11(m);
    assert.equal(r.length, 5);
    for (const x of r) assert.equal(x.pass, false, JSON.stringify(m) + ' ' + x.id);
  }
});
