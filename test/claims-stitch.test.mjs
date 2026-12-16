import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateStitch, STITCH_BARS } from '../src/claims-stitch.mjs';

const base = () => ({ stitch: { correct: 260, bytes: 40000 }, voteViews: { correct: 245, bytes: 40000 }, identity: { correct: 240, bytes: 40000 } });
const by = (m) => Object.fromEntries(evaluateStitch(m).map((v) => [v.id, v]));

test('the bars are what CLAIMS.md says', () => {
  assert.equal(STITCH_BARS.MARGIN, 12); assert.equal(STITCH_BARS.CTRL_MIN, 0.9); assert.equal(STITCH_BARS.CTRL_MAX, 1.15);
  assert.ok(Object.isFrozen(STITCH_BARS));
});
test('C12 beats the commit-lane vote of the same members by at least the margin, not by less', () => {
  const m = base();
  assert.equal(by(m).C12.pass, true); assert.equal(by(m).C12.value, 15);
  m.voteViews.correct = 249; assert.equal(by(m).C12.pass, false); assert.equal(by(m).C12.value, 11);
  m.voteViews.correct = 248; assert.equal(by(m).C12.pass, true); assert.equal(by(m).C12.value, 12);
  m.voteViews.correct = 300; assert.equal(by(m).C12.pass, false);
});
test('C13 beats the identity-map shared latent by at least the margin, not by less', () => {
  const m = base();
  assert.equal(by(m).C13.pass, true); assert.equal(by(m).C13.value, 20);
  m.identity.correct = 249; assert.equal(by(m).C13.pass, false); assert.equal(by(m).C13.value, 11);
  m.identity.correct = 248; assert.equal(by(m).C13.pass, true);
});
test('equal-bytes fairness, each edge of each control on its own', () => {
  for (const [id, key] of [['C12', 'voteViews'], ['C13', 'identity']]) {
    const m = base();
    m[key].bytes = 36000; assert.equal(by(m)[id].pass, true); // exactly 90%
    m[key].bytes = 35999; assert.equal(by(m)[id].pass, false);
    m[key].bytes = 46000; assert.equal(by(m)[id].pass, true); // exactly 115%
    m[key].bytes = 46001; assert.equal(by(m)[id].pass, false);
    const z = base(); z.stitch.bytes = 0; z[key].bytes = 0; assert.equal(by(z)[id].pass, false); // a stitch with no bytes is not a stitch
  }
});
test('the two verdicts are independent of each other', () => {
  const m = base(); m.voteViews.correct = 300;
  assert.equal(by(m).C12.pass, false); assert.equal(by(m).C13.pass, true);
});
test('missing or broken input never passes and never throws', () => {
  for (const bad of [null, undefined, 5, 'x', [], {}, { stitch: {} }, { stitch: { correct: NaN, bytes: 1 }, voteViews: { correct: 1, bytes: 1 }, identity: { correct: 1, bytes: 1 } },
    { stitch: { correct: '260', bytes: 1 }, voteViews: { correct: 1, bytes: 1 }, identity: { correct: 1, bytes: 1 } }, { stitch: { correct: Infinity, bytes: 1 }, voteViews: { correct: 1, bytes: 1 }, identity: { correct: 1, bytes: 1 } },
    { stitch: { correct: 300, bytes: Infinity }, voteViews: { correct: 1, bytes: Infinity }, identity: { correct: 1, bytes: Infinity } }]) {
    const r = evaluateStitch(bad);
    assert.deepEqual(r.map((v) => v.id), ['C12', 'C13']);
    assert.ok(r.every((v) => v.pass === false));
  }
});
test('every verdict carries its claim text and bar', () => {
  for (const v of evaluateStitch(base())) { assert.ok(v.claim.length > 20); assert.equal(typeof v.bar, 'number'); }
});
