import test from 'node:test';
import assert from 'node:assert/strict';
import { R13_BARS, evaluateR13 } from '../src/claims-r13.mjs';

const good = () => ({
  prior: { arm: { correct: 160, bytes: 17132 }, ref: { correct: 123, bytes: 17132 } },
  distill: { arm: { correct: 150, bytes: 17000 }, ref: { correct: 152, bytes: 16900 } },
  grid: { packed: { correct: 150, bytes: 17000 }, unpacked: { correct: 151, bytes: 57800 } },
  read: { perf: { n: 30, right: 14 }, refactor: { n: 30, right: 12 } },
  teacher: { withOffsets: { correct: 170 }, raw: { correct: 165 } },
  mix: { n: 400, balanced: { acc: 0.58, macro: 0.65 }, asTrained: { acc: 0.65, macro: 0.57 } },
  abs: { inputs: 20000, violations: 0, refusals: 90, handed: 90, scoredWrong: 0 },
  shadow: { doubt: 0.74, topP: 0.725, entropy: 0.712 },
});
const v = (m) => Object.fromEntries(evaluateR13(m).map((x) => [x.id, x]));
const IDS = ['C-PRIOR', 'C-DISTILL', 'C-GRID', 'C-READ', 'C-TEACHER', 'C-MIX', 'C-ABS', 'C-SHADOW'];

test('the bars are pinned', () => {
  assert.deepEqual({ ...R13_BARS }, { PRIOR: 15, DISTILL: -4, GRID: 3, GRID_BYTES: 0.5, READ: 9, TEACHER: 2, MIX_MACRO: 0.05, MIX_ALL: 0.01, EQ_MIN: 0.95, EQ_MAX: 1.05, INPUTS: 20000, AUC_MIN: 0.7 });
  assert.ok(Object.isFrozen(R13_BARS));
});

test('all eight pass on their bars, in order, with their values and bars', () => {
  const r = v(good());
  for (const id of IDS) assert.equal(r[id].pass, true, id);
  assert.deepEqual(evaluateR13(good()).map((x) => x.id), IDS);
  assert.equal(r['C-PRIOR'].value, 37); assert.equal(r['C-DISTILL'].value, -2); assert.equal(r['C-GRID'].value, 1); assert.equal(r['C-READ'].value, 12); assert.equal(r['C-TEACHER'].value, 5); assert.ok(Math.abs(r['C-MIX'].value - 0.08) < 1e-9); assert.equal(r['C-ABS'].value, 0); assert.equal(r['C-SHADOW'].value, 0.74);
  assert.equal(r['C-PRIOR'].bar, 15); assert.equal(r['C-DISTILL'].bar, -4); assert.equal(r['C-GRID'].bar, 3); assert.equal(r['C-READ'].bar, 9); assert.equal(r['C-TEACHER'].bar, 2); assert.equal(r['C-MIX'].bar, 0.05); assert.equal(r['C-ABS'].bar, 0); assert.equal(r['C-SHADOW'].bar, 0.7);
  for (const x of evaluateR13(good())) assert.ok(x.claim.length > 60);
});

test('C-PRIOR: 14 is red, 15 is green, at equal bytes only', () => {
  const g = good(), p = (correct, bytes = 17132) => v({ ...g, prior: { arm: { correct, bytes }, ref: { correct: 123, bytes: 17132 } } })['C-PRIOR'];
  assert.equal(p(137).pass, false); assert.equal(p(138).pass, true); assert.equal(p(138).value, 15);
  assert.equal(p(200, 17132 * 0.95).pass, true); assert.equal(p(200, 17132 * 0.95 - 1).pass, false); assert.equal(p(200, 17132 * 1.05).pass, true); assert.equal(p(200, 17132 * 1.05 + 1).pass, false);
  for (const bad of [NaN, '160', null, undefined]) assert.equal(p(bad).pass, false);
});

test('C-DISTILL: a deficit of 4 against the hard-label twin is the floor; 5 is red; equal bytes only', () => {
  const g = good(), d = (correct, bytes = 16900) => v({ ...g, distill: { arm: { correct, bytes }, ref: { correct: 152, bytes: 16900 } } })['C-DISTILL'];
  assert.equal(d(148).pass, true); assert.equal(d(148).value, -4); assert.equal(d(147).pass, false); assert.equal(d(160).pass, true);
  assert.equal(d(152, 16900 * 0.95).pass, true); assert.equal(d(152, 16900 * 0.95 - 1).pass, false); assert.equal(d(152, 16900 * 1.05 + 1).pass, false);
  for (const bad of [NaN, '150', null, undefined]) assert.equal(d(bad).pass, false);
  assert.equal(v({ ...g, distill: null })['C-DISTILL'].pass, false);
});

test('C-GRID: the grid costs at most 3 of the 240 and at most half the unpacked bytes', () => {
  const g = good(), c = (pk, up) => v({ ...g, grid: { packed: pk, unpacked: up } })['C-GRID'];
  assert.equal(c({ correct: 148, bytes: 17000 }, { correct: 151, bytes: 57800 }).pass, true); assert.equal(c({ correct: 147, bytes: 17000 }, { correct: 151, bytes: 57800 }).pass, false);
  assert.equal(c({ correct: 160, bytes: 17000 }, { correct: 151, bytes: 57800 }).pass, true); // a packed femto that is better than the unpacked one has lost nothing
  assert.equal(c({ correct: 151, bytes: 28900 }, { correct: 151, bytes: 57800 }).pass, true); assert.equal(c({ correct: 151, bytes: 28901 }, { correct: 151, bytes: 57800 }).pass, false);
  assert.equal(c({ correct: 151, bytes: 17000 }, { correct: 151, bytes: 0 }).pass, false); assert.equal(c({ correct: NaN, bytes: 1 }, { correct: 151, bytes: 57800 }).pass, false); assert.equal(c({ correct: 151, bytes: 17000 }, { correct: '151', bytes: 57800 }).pass, false);
  assert.equal(v({ ...g, grid: undefined })['C-GRID'].pass, false);
});

test('C-READ: perf and refactor each right on at least 9 of their 30', () => {
  const g = good(), r = (o) => v({ ...g, read: { ...g.read, ...o } })['C-READ'];
  assert.equal(r({}).pass, true); assert.equal(r({ perf: { n: 30, right: 8 } }).pass, false); assert.equal(r({ perf: { n: 30, right: 9 } }).pass, true); assert.equal(r({ refactor: { n: 30, right: 8 } }).pass, false);
  assert.equal(r({ perf: { n: 30, right: 8 }, refactor: { n: 30, right: 20 } }).value, 8); // the lower of the two
  assert.equal(r({ perf: { n: 29, right: 20 } }).pass, false); assert.equal(r({ perf: { n: 30, right: 31 } }).pass, false); assert.equal(r({ perf: { n: 30, right: -1 } }).pass, false); assert.equal(r({ perf: { n: 30, right: '14' } }).pass, false); assert.equal(r({ perf: null }).pass, false); assert.equal(r({ refactor: undefined }).pass, false);
});

test('C-READ counts a class that was read not at all and one that was read perfectly: 0 and 30 are counts', () => {
  const g = good(), r = (o) => v({ ...g, read: { ...g.read, ...o } })['C-READ'];
  assert.equal(r({ perf: { n: 30, right: 0 } }).value, 0); assert.equal(r({ perf: { n: 30, right: 0 } }).pass, false);
  assert.equal(r({ perf: { n: 30, right: 30 }, refactor: { n: 30, right: 30 } }).value, 30); assert.equal(r({ perf: { n: 30, right: 30 }, refactor: { n: 30, right: 30 } }).pass, true);
});

test('C-TEACHER: vertex 7 with its offsets must earn at least 2 of the 240', () => {
  const g = good(), t = (w, raw = 165) => v({ ...g, teacher: { withOffsets: { correct: w }, raw: { correct: raw } } })['C-TEACHER'];
  assert.equal(t(167).pass, true); assert.equal(t(167).value, 2); assert.equal(t(166).pass, false); assert.equal(t(165).pass, false); assert.equal(t(160).pass, false);
  const t2 = (w, raw) => v({ ...g, teacher: { withOffsets: { correct: w }, raw: { correct: raw } } })['C-TEACHER']; // no default: undefined stays undefined
  for (const bad of [NaN, '170', null, undefined]) { assert.equal(t2(bad, 165).pass, false); assert.equal(t2(170, bad).pass, false); }
  assert.equal(v({ ...g, teacher: 3 })['C-TEACHER'].pass, false);
});

test('C-MIX: the balanced preset wins class-balanced accuracy by 5 points and the as-trained preset wins overall by 1, on at least 100 commits', () => {
  const g = good(), m = (o) => v({ ...g, mix: { ...g.mix, ...o } })['C-MIX'];
  assert.equal(m({}).pass, true);
  assert.equal(m({ balanced: { acc: 0.58, macro: 0.619 } }).pass, false); assert.equal(m({ balanced: { acc: 0.58, macro: 0.62 } }).pass, true);
  assert.equal(m({ asTrained: { acc: 0.589, macro: 0.57 } }).pass, false); assert.equal(m({ asTrained: { acc: 0.6, macro: 0.57 } }).pass, true);
  assert.equal(m({ n: 99 }).pass, false); assert.equal(m({ n: 100 }).pass, true);
  for (const bad of [NaN, '0.6', null, undefined]) { assert.equal(m({ balanced: { acc: bad, macro: 0.65 } }).pass, false); assert.equal(m({ asTrained: { acc: 0.65, macro: bad } }).pass, false); }
});

test('C-ABS: zero violations over at least 20,000 inputs, every refusal handed over, none scored wrong, and a refusal happened', () => {
  const g = good(), a = (o) => v({ ...g, abs: { ...g.abs, ...o } })['C-ABS'];
  assert.equal(a({}).pass, true); assert.equal(a({ violations: 1 }).pass, false); assert.equal(a({ violations: 1 }).value, 1);
  assert.equal(a({ inputs: 19999 }).pass, false); assert.equal(a({ inputs: 20001 }).pass, true); assert.equal(a({ handed: 89 }).pass, false); assert.equal(a({ handed: 91 }).pass, false); assert.equal(a({ scoredWrong: 1 }).pass, false);
  assert.equal(a({ refusals: 0, handed: 0 }).pass, false); assert.equal(a({ refusals: 1, handed: 1 }).pass, true);
  for (const bad of [NaN, '0', null, undefined, Infinity, -1]) { assert.equal(a({ violations: bad }).pass, false); assert.equal(a({ inputs: bad }).pass, false); }
  assert.equal(a({ scoredWrong: NaN }).pass, false); assert.equal(a({ scoredWrong: undefined }).pass, false);
});

test('C-SHADOW: 0.70 is the floor and the softmax is the bar: above its top probability AND its entropy', () => {
  const s = (o) => v({ ...good(), shadow: { doubt: 0.74, topP: 0.5, entropy: 0.5, ...o } })['C-SHADOW'].pass;
  assert.equal(s({ doubt: 0.7 }), true); assert.equal(s({ doubt: 0.6999 }), false); assert.equal(s({ doubt: NaN }), false); assert.equal(s({ doubt: '0.9' }), false); assert.equal(s({ doubt: null }), false);
  assert.equal(s({ doubt: 0.74, topP: 0.739 }), true); assert.equal(s({ doubt: 0.74, topP: 0.74 }), false); assert.equal(s({ doubt: 0.74, topP: 0.741 }), false);
  assert.equal(s({ doubt: 0.74, entropy: 0.739 }), true); assert.equal(s({ doubt: 0.74, entropy: 0.74 }), false); assert.equal(s({ doubt: 0.74, entropy: 0.8 }), false);
  assert.equal(s({ topP: NaN }), false); assert.equal(s({ entropy: undefined }), false); assert.equal(s({ topP: '0.1' }), false);
  assert.equal(v({ ...good(), shadow: 5 })['C-SHADOW'].pass, false); assert.equal(v({ ...good(), shadow: null })['C-SHADOW'].pass, false);
});

test('hostile input: nothing throws and everything is red', () => {
  for (const m of [null, undefined, 7, 'x', [], {}, { prior: 5 }, { abs: [] }, { read: null }, { shadow: 'a' }, { grid: 3 }, { mix: 9 }, { teacher: 'x' }, { distill: [] }]) {
    const r = evaluateR13(m);
    assert.equal(r.length, 8);
    for (const x of r) assert.equal(x.pass, false, JSON.stringify(m) + ' ' + x.id);
  }
});

test('C-MIX at its exact boundaries, with binary-exact bars (a float bar such as 0.05 cannot be met to the last bit)', () => {
  const bars = { ...R13_BARS, MIX_MACRO: 0.25, MIX_ALL: 0.5 }, g = good();
  const m = (o) => Object.fromEntries(evaluateR13({ ...g, mix: { n: 100, ...o } }, bars).map((x) => [x.id, x]))['C-MIX'];
  assert.equal(m({ balanced: { acc: 0.25, macro: 0.75 }, asTrained: { acc: 0.75, macro: 0.5 } }).pass, true);   // exactly 0.25 on the class-balanced accuracy and exactly 0.5 on the overall: met
  assert.equal(m({ balanced: { acc: 0.25, macro: 0.75 }, asTrained: { acc: 0.5, macro: 0.5 } }).pass, false);   // the overall short by 0.25
  assert.equal(m({ balanced: { acc: 0.25, macro: 0.5 }, asTrained: { acc: 0.75, macro: 0.5 } }).pass, false);   // the class-balanced short by 0.25
  assert.equal(m({ balanced: { acc: 0.25, macro: 0.75 }, asTrained: { acc: 0.75, macro: 0.5 } }).value, 0.25);
});
