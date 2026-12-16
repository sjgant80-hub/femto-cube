import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateCube, CUBE_BARS } from '../src/claims-cube.mjs';

const base = () => ({ full: { correct: 300, bytes: 44000 }, single: { correct: 280, bytes: 44000 }, vote: { correct: 285, bytes: 44000 }, rotavg: { correct: 283, bytes: 44000 }, teachers: { correct: 290 } });
const by = (m) => Object.fromEntries(evaluateCube(m).map((v) => [v.id, v]));

test('the bars are what CLAIMS.md says', () => {
  assert.equal(CUBE_BARS.MARGIN, 12); assert.equal(CUBE_BARS.BYTES_TOTAL, 48000); assert.equal(CUBE_BARS.BASE_MIN, 0.9); assert.equal(CUBE_BARS.BASE_MAX, 1.15);
  assert.ok(Object.isFrozen(CUBE_BARS));
});
test('C14 beats the same-member vote by at least the margin, not by less', () => {
  const m = base();
  assert.equal(by(m).C14.pass, true); assert.equal(by(m).C14.value, 15);
  m.vote.correct = 289; assert.equal(by(m).C14.pass, false); assert.equal(by(m).C14.value, 11);
  m.vote.correct = 288; assert.equal(by(m).C14.pass, true); assert.equal(by(m).C14.value, 12);
  m.vote.correct = 400; assert.equal(by(m).C14.pass, false);
});
test('C15 beats the best single femto by at least the margin', () => {
  const m = base();
  assert.equal(by(m).C15.pass, true); assert.equal(by(m).C15.value, 20);
  m.single.correct = 289; assert.equal(by(m).C15.pass, false); assert.equal(by(m).C15.value, 11);
  m.single.correct = 288; assert.equal(by(m).C15.pass, true);
});
test('C16 beats round 7\'s rotation-average by at least the margin', () => {
  const m = base();
  assert.equal(by(m).C16.pass, true); assert.equal(by(m).C16.value, 17);
  m.rotavg.correct = 289; assert.equal(by(m).C16.pass, false); assert.equal(by(m).C16.value, 11);
  m.rotavg.correct = 288; assert.equal(by(m).C16.pass, true);
});
test('C17 must beat the teachers, a tie is red', () => {
  const m = base();
  assert.equal(by(m).C17.pass, true); assert.equal(by(m).C17.value, 10);
  m.teachers.correct = 300; assert.equal(by(m).C17.pass, false); assert.equal(by(m).C17.value, 0);
  m.teachers.correct = 299; assert.equal(by(m).C17.pass, true);
  m.teachers.correct = 320; assert.equal(by(m).C17.pass, false); assert.equal(by(m).C17.value, -20);
});
test('C18: equal-bytes fairness, each edge of each baseline on its own', () => {
  assert.equal(by(base()).C18.pass, true);
  const m = base(); m.full.bytes = 48000; for (const k of ['single', 'vote', 'rotavg']) m[k].bytes = 48000; assert.equal(by(m).C18.pass, true); // exactly the total
  m.full.bytes = 48001; for (const k of ['single', 'vote', 'rotavg']) m[k].bytes = 48001; assert.equal(by(m).C18.pass, false); // one more byte is not
  for (const k of ['single', 'vote', 'rotavg']) {
    const v = base(); v.full.bytes = 40000; for (const q of ['single', 'vote', 'rotavg']) v[q].bytes = 40000;
    v[k].bytes = 36000; assert.equal(by(v).C18.pass, true, k + ' 90%'); v[k].bytes = 35999; assert.equal(by(v).C18.pass, false, k + ' <90%');
    v[k].bytes = 46000; assert.equal(by(v).C18.pass, true, k + ' 115%'); v[k].bytes = 46001; assert.equal(by(v).C18.pass, false, k + ' >115%');
  }
  const w = base(); w.full.bytes = 40000; for (const k of ['single', 'vote', 'rotavg']) w[k].bytes = 40000; w.single.bytes = 46000; assert.equal(by(w).C18.pass, true); w.single.bytes = 46001; assert.equal(by(w).C18.pass, false); // exactly 115%
  const z = base(); z.full.bytes = 0; for (const k of ['single', 'vote', 'rotavg']) z[k].bytes = 0; assert.equal(by(z).C18.pass, false); // a swarm with no bytes is not a swarm
});
test('missing or broken input never passes and never throws', () => {
  const ok = { bytes: 1, correct: 1 };
  for (const bad of [null, undefined, 5, 'x', [], {}, { full: {} }, { full: { correct: NaN, bytes: 1 }, single: ok, vote: ok, rotavg: ok, teachers: ok }, { full: { correct: '300', bytes: 1 }, single: ok, vote: ok, rotavg: ok, teachers: ok }, { full: { correct: Infinity, bytes: 1 }, single: ok, vote: ok, rotavg: ok, teachers: ok }]) {
    const r = evaluateCube(bad);
    assert.deepEqual(r.map((v) => v.id), ['C14', 'C15', 'C16', 'C17', 'C18']);
    assert.ok(r.slice(0, 4).every((v) => v.pass === false)); // no decision counts: none of the four comparisons can pass
  }
  for (const bad of [null, {}, { full: { correct: 300 } }, { full: { correct: 300, bytes: NaN }, single: { bytes: 1 }, vote: { bytes: 1 }, rotavg: { bytes: 1 } }, { full: { correct: 300, bytes: 1 }, single: { bytes: 1 }, vote: { bytes: 1 } }, { full: { correct: 300, bytes: 1 }, single: { bytes: Infinity }, vote: { bytes: 1 }, rotavg: { bytes: 1 } }]) assert.equal(evaluateCube(bad)[4].pass, false); // fairness needs every byte count
});
test('every verdict carries its claim text and bar', () => { for (const v of evaluateCube(base())) { assert.ok(v.claim.length > 20); assert.equal(typeof v.bar, 'number'); } });
