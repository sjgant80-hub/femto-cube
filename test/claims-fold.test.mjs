import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateFold, FOLD_BARS } from '../src/claims-fold.mjs';

const base = () => ({ composed: { correct: 260, bytes: 40000 }, vote: { correct: 245, bytes: 40000 }, single: { correct: 240, bytes: 44000 }, teachers: { correct: 255 } });
const by = (m) => Object.fromEntries(evaluateFold(m).map((v) => [v.id, v]));

test('the bars are what CLAIMS.md says', () => {
  assert.equal(FOLD_BARS.MARGIN, 12); assert.equal(FOLD_BARS.BYTES_UNDER, 1.0); assert.equal(FOLD_BARS.VOTE_MIN, 0.9); assert.equal(FOLD_BARS.VOTE_MAX, 1.15);
  assert.ok(Object.isFrozen(FOLD_BARS));
});
test('C8 beats the vote baseline by at least the margin, not by less', () => {
  const m = base();
  assert.equal(by(m).C8.pass, true); assert.equal(by(m).C8.value, 15);
  m.vote.correct = 249; assert.equal(by(m).C8.pass, false); assert.equal(by(m).C8.value, 11);
  m.vote.correct = 248; assert.equal(by(m).C8.pass, true); assert.equal(by(m).C8.value, 12);
  m.vote.correct = 300; assert.equal(by(m).C8.pass, false);
});
test('C9 beats the best single swarm by at least the margin', () => {
  const m = base();
  assert.equal(by(m).C9.pass, true); assert.equal(by(m).C9.value, 20);
  m.single.correct = 249; assert.equal(by(m).C9.pass, false); assert.equal(by(m).C9.value, 11);
  m.single.correct = 248; assert.equal(by(m).C9.pass, true);
});
test('C10 must beat the teachers, a tie is red', () => {
  const m = base();
  assert.equal(by(m).C10.pass, true); assert.equal(by(m).C10.value, 5);
  m.teachers.correct = 260; assert.equal(by(m).C10.pass, false); assert.equal(by(m).C10.value, 0);
  m.teachers.correct = 259; assert.equal(by(m).C10.pass, true);
  m.teachers.correct = 270; assert.equal(by(m).C10.pass, false); assert.equal(by(m).C10.value, -10);
});
test('C11: equal-bytes fairness, each edge on its own', () => {
  const m = base();
  assert.equal(by(m).C11.pass, true);
  m.composed.bytes = 44000; assert.equal(by(m).C11.pass, true); // exactly as many bytes as the single swarm is allowed
  m.composed.bytes = 44001; m.vote.bytes = 44001; assert.equal(by(m).C11.pass, false); // one more byte is not
  const v = base();
  v.vote.bytes = 36000; assert.equal(by(v).C11.pass, true); // exactly 90%
  v.vote.bytes = 35999; assert.equal(by(v).C11.pass, false);
  v.vote.bytes = 46000; assert.equal(by(v).C11.pass, true); // exactly 115%
  v.vote.bytes = 46001; assert.equal(by(v).C11.pass, false);
  const z = base(); z.composed.bytes = 0; z.vote.bytes = 0; assert.equal(by(z).C11.pass, false); // a swarm with no bytes is not a swarm
});
test('missing or broken input never passes and never throws', () => {
  for (const bad of [null, undefined, 5, 'x', [], {}, { composed: {} }, { composed: { correct: NaN, bytes: 1 }, vote: { correct: 1 }, single: { correct: 1 }, teachers: { correct: 1 } },
    { composed: { correct: '260', bytes: 1 }, vote: { correct: 1 }, single: { correct: 1 }, teachers: { correct: 1 } }, { composed: { correct: Infinity, bytes: 1 }, vote: { correct: 1 }, single: { correct: 1 }, teachers: { correct: 1 } }]) {
    const r = evaluateFold(bad);
    assert.deepEqual(r.map((v) => v.id), ['C8', 'C9', 'C10', 'C11']);
    assert.ok(r.every((v) => v.pass === false));
  }
});
test('every verdict carries its claim text and bar', () => {
  for (const v of evaluateFold(base())) { assert.ok(v.claim.length > 20); assert.ok(typeof v.bar === 'number'); }
});
