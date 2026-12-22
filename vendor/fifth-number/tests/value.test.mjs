import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as v from '../src/value.mjs';
import * as cd from '../src/cd.mjs';
import { rng } from '../src/rng.mjs';

const { dv, E1, E2, ONE, ZERO, NULL, J } = v;

test('construction: channels are finite numbers or null, never -0', () => {
  assert.deepEqual({ ...dv(1, 2) }, { l: 1, s: 2 });
  assert.deepEqual({ ...dv(NaN, Infinity) }, { l: null, s: null });
  assert.deepEqual({ ...dv('1', undefined) }, { l: null, s: null });
  assert.ok(Object.is(dv(-0, -0).l, 0) && Object.is(dv(-0, -0).s, 0));
  assert.ok(Object.isFrozen(dv(1, 1)));
  assert.equal(v.isDv(dv(1, 2)), true);
  assert.equal(v.isDv(NULL), true);
  for (const bad of [null, undefined, 1, 'x', [], [1, 2], { l: 1 }, { l: 1, s: 'a' }, { l: NaN, s: 1 }, { l: 1, s: 2, t: 3 }, { l: undefined, s: 1 }]) assert.equal(v.isDv(bad), false);
});

test('the two idempotents: e1^2=e1, e2^2=e2, e1 e2=0, e1+e2=1', () => {
  assert.ok(v.eq(v.mul(E1, E1), E1));
  assert.ok(v.eq(v.mul(E2, E2), E2));
  assert.ok(v.eq(v.mul(E1, E2), ZERO));
  assert.ok(v.eq(v.mul(E2, E1), ZERO));
  assert.ok(v.eq(v.add(E1, E2), ONE));
  assert.ok(v.eq(v.mul(J, J), ONE));                            // j*j = +1 (the split unit)
  assert.ok(v.eq(J, v.sub(E1, E2)));
  const R = rng(4);
  for (let t = 0; t < 200; t++) {                              // completeness: every value is the sum of its two channels
    const x = dv(Math.floor(R() * 21) - 10, Math.floor(R() * 21) - 10);
    const { home, husk } = v.project(x);
    assert.ok(v.eq(v.add(home, husk), x));
    assert.ok(v.eq(v.mul(home, husk), ZERO));                 // orthogonality
    assert.ok(v.eq(v.mul(E1, home), home));                   // idempotency of the projection
    assert.ok(v.eq(v.mul(E2, husk), husk));
    assert.ok(v.eq(v.mul(ONE, x), x));
  }
  assert.equal(v.project('x'), null);
});

test('the value IS the split algebra of the kernel: (p,q) <-> (l,s) preserves the product', () => {
  const R = rng(8);
  for (let t = 0; t < 200; t++) {
    const p = Math.floor(R() * 13) - 6, q = Math.floor(R() * 13) - 6, p2 = Math.floor(R() * 13) - 6, q2 = Math.floor(R() * 13) - 6;
    const viaKernel = cd.mul([p, q], [p2, q2], 1);
    const viaValue = v.toSplit(v.mul(v.fromSplit(p, q), v.fromSplit(p2, q2)));
    assert.deepEqual([viaValue.p, viaValue.q], viaKernel);
  }
  assert.deepEqual(v.toSplit(dv(5, 1)), { p: 3, q: 2 });
  assert.equal(v.toSplit(dv(null, 1)), null);
  assert.equal(v.toSplit(dv(1, null)), null);
  assert.equal(v.toSplit(1), null);
  assert.equal(v.fromSplit(NaN, 1), null);
  assert.equal(v.fromSplit(1, 'a'), null);
  assert.ok(v.eq(v.fromSplit(1, 0), ONE));
  assert.ok(v.eq(v.fromSplit(0, 1), J));
});

test('arithmetic is channelwise and NULL propagates', () => {
  assert.ok(v.eq(v.add(dv(1, 2), dv(3, 4)), dv(4, 6)));
  assert.ok(v.eq(v.sub(dv(1, 2), dv(3, 5)), dv(-2, -3)));
  assert.ok(v.eq(v.mul(dv(2, 3), dv(4, 5)), dv(8, 15)));
  assert.ok(v.eq(v.neg(dv(2, -3)), dv(-2, 3)));
  assert.ok(v.eq(v.neg(dv(null, 2)), dv(null, -2)));
  assert.ok(v.eq(v.neg(dv(2, null)), dv(-2, null)));
  const half = dv(5, null);                                     // lit alive, shadow null
  for (const op of [v.add, v.sub, v.mul]) {
    for (const [x, y] of [[half, dv(2, 3)], [dv(2, 3), half]]) {
      const r = op(x, y);
      assert.equal(r.s, null);                                  // a null channel stays null
      assert.notEqual(r.l, null);                               // the live channel is untouched by the other's null
    }
    const r2 = op(dv(null, 4), dv(1, 2));
    assert.equal(r2.l, null); assert.notEqual(r2.s, null);
    const r3 = op(dv(1, 2), dv(null, 4));
    assert.equal(r3.l, null); assert.notEqual(r3.s, null);
  }
  assert.ok(v.eq(v.mul(NULL, dv(1, 1)), NULL));
  assert.equal(v.add(1, dv(1, 1)), null);
  assert.equal(v.mul(dv(1, 1), 'x'), null);
  assert.equal(v.neg(null), null);
});

test('inverse exists only on a unit; a zero-divisor inverts on ONE channel and abstains on the other', () => {
  assert.ok(v.eq(v.inv(dv(2, 4)), dv(0.5, 0.25)));
  assert.ok(v.eq(v.mul(dv(2, 4), v.inv(dv(2, 4))), ONE));
  assert.ok(v.eq(v.inv(E1), dv(1, null)));
  assert.ok(v.eq(v.inv(E2), dv(null, 1)));
  assert.ok(v.eq(v.inv(ZERO), NULL));
  assert.ok(v.eq(v.inv(dv(0, 5)), dv(null, 0.2)));
  assert.ok(v.eq(v.inv(dv(null, 5)), dv(null, 0.2)));
  assert.ok(v.eq(v.inv(dv(5, null)), dv(0.2, null)));
  assert.equal(v.inv(7), null);
});

test('eq', () => {
  assert.equal(v.eq(dv(1, 2), dv(1, 2)), true);
  assert.equal(v.eq(dv(1, 2), dv(1, 3)), false);
  assert.equal(v.eq(dv(1, 2), dv(2, 2)), false);
  assert.equal(v.eq(1, dv(1, 2)), false);
  assert.equal(v.eq(dv(1, 2), 1), false);
  assert.equal(v.eq(NULL, NULL), true);
});

test('verdict: predict-or-abstain is invertibility, with no threshold', () => {
  assert.equal(v.verdict(dv(3, 4)), 'ANSWER');
  assert.equal(v.verdict(dv(-3, 0.001)), 'ANSWER');
  assert.equal(v.verdict(E1), 'LIT');
  assert.equal(v.verdict(E2), 'SHADOW');
  assert.equal(v.verdict(ZERO), 'ABSTAIN');
  assert.equal(v.verdict(NULL), 'ABSTAIN');
  assert.equal(v.verdict(dv(null, 3)), 'SHADOW');
  assert.equal(v.verdict(dv(3, null)), 'LIT');
  assert.equal(v.verdict('x'), 'ABSTAIN');
  assert.deepEqual(v.support(dv(1, 0)), { lit: true, shadow: false });
  assert.deepEqual(v.support(dv(0, 1)), { lit: false, shadow: true });
  assert.deepEqual(v.support(dv(null, null)), { lit: false, shadow: false });
  assert.deepEqual(v.support(7), { lit: false, shadow: false });
  assert.equal(v.isSeam(E1), true);
  assert.equal(v.isSeam(ZERO), true);
  assert.equal(v.isSeam(NULL), true);
  assert.equal(v.isSeam(ONE), false);
  assert.equal(v.isSeam('x'), false);
  // x has an inverse <=> x answers: exhaustive over a small grid including zeros and nulls
  const vals = [null, 0, 1, -2, 0.5];
  for (const l of vals) for (const s of vals) {
    const x = dv(l, s), i = v.inv(x);
    assert.equal(v.verdict(x) === 'ANSWER', i.l !== null && i.s !== null);
    assert.equal(v.verdict(x) === 'ANSWER', v.eq(v.mul(x, i), ONE));
  }
});

test('combine: independent sources multiply; the product answers iff the supports intersect', () => {
  const atoms = [ZERO, E1, E2, ONE];
  const sup = (a) => ({ lit: v.support(a).lit, shadow: v.support(a).shadow });
  let seen = 0;
  const walk = (k, pick) => {
    if (k === 0) {
      const p = v.combine(pick);
      const lit = pick.every((a) => sup(a).lit), shadow = pick.every((a) => sup(a).shadow);
      const want = lit && shadow ? 'ANSWER' : lit ? 'LIT' : shadow ? 'SHADOW' : 'ABSTAIN';
      assert.equal(v.verdict(p), want);
      seen++;
      return;
    }
    for (const a of atoms) walk(k - 1, [...pick, a]);
  };
  for (let k = 1; k <= 4; k++) walk(k, []);
  assert.equal(seen, 4 + 16 + 64 + 256);
  assert.equal(v.combine([]), null);
  assert.equal(v.combine('x'), null);
  assert.equal(v.combine([E1, 3]), null);
  assert.equal(v.combine(new Array(1025).fill(ONE)), null);
  assert.ok(v.eq(v.combine(new Array(1024).fill(ONE)), ONE));
  assert.ok(v.eq(v.combine([dv(2, 3)]), dv(2, 3)));
});

test('conflict: two live sources whose product is nothing — disagreement with no threshold', () => {
  assert.equal(v.conflict(E1, E2), true);                       // lit-only vs shadow-only
  assert.equal(v.conflict(E2, E1), true);
  assert.equal(v.conflict(E1, E1), false);                      // agree
  assert.equal(v.conflict(ONE, E1), false);
  assert.equal(v.conflict(ZERO, E1), false);                    // an abstaining source is not a disagreement
  assert.equal(v.conflict(E1, ZERO), false);
  assert.equal(v.conflict(E1, 'x'), false);
  assert.equal(v.conflict(dv(2, 3), dv(4, 5)), false);
});

test('mapping to konomi-slm: the cut-off lives only in the embedding of evidence', () => {
  assert.equal(v.ROUTE_MIN, 0.35);
  assert.ok(v.eq(v.evidence(0.9), dv(0.9, 0)));
  assert.ok(v.eq(v.evidence(0.35), dv(0.35, 0)));              // at the cut-off: answers (>=)
  assert.ok(v.eq(v.evidence(0.34), dv(0, 1 - 0.34)));
  assert.ok(v.eq(v.evidence(0.2, 0.1), dv(0.2, 0)));
  assert.ok(v.eq(v.evidence(0.2, 0.5), dv(0, 0.8)));
  assert.ok(v.eq(v.evidence(0.2, NaN), dv(0, 0.8)));            // bad min -> the default cut-off
  assert.ok(v.eq(v.evidence(NaN), NULL));
  assert.ok(v.eq(v.evidence('x'), NULL));
  assert.equal(v.slmVerdict(v.evidence(0.9)), 'ANSWER');
  assert.equal(v.slmVerdict(v.evidence(0.1)), 'ABSTAIN');
  assert.equal(v.slmVerdict(v.evidence(NaN)), 'ABSTAIN');
  assert.equal(v.slmVerdict(ONE), 'ANSWER');
  assert.equal(v.slmVerdict(E2), 'ABSTAIN');
  // two sources evidence-combine: both confident -> answer; one confident, one OOD -> abstain; both OOD -> abstain
  assert.equal(v.slmVerdict(v.combine([v.evidence(0.9), v.evidence(0.8)])), 'ANSWER');
  assert.equal(v.slmVerdict(v.combine([v.evidence(0.9), v.evidence(0.1)])), 'ABSTAIN');
  assert.equal(v.conflict(v.evidence(0.9), v.evidence(0.1)), true);
  assert.equal(v.slmVerdict(v.combine([v.evidence(0.1), v.evidence(0.2)])), 'ABSTAIN');
});

test('the 16-D lift: e1, e2 are real idempotent operators on the split-top sedenions', () => {
  const j = v.jTop();
  assert.deepEqual(cd.mul(j, j, v.SPLIT_TOP), cd.unit(16, 0));   // j*j = +1
  assert.deepEqual(v.SPLIT_TOP, [1, -1, -1, -1]);
  const one = cd.unit(16, 0), opHome = cd.add(one, j), opHusk = cd.sub(one, j);   // 2 e1, 2 e2
  assert.ok(cd.isZero(cd.mul(opHome, opHusk, v.SPLIT_TOP)));
  assert.ok(cd.isZero(cd.mul(opHusk, opHome, v.SPLIT_TOP)));
  assert.deepEqual(cd.mul(opHome, opHome, v.SPLIT_TOP), cd.scale(2, opHome));   // (2e1)^2 = 2 (2e1)
  assert.deepEqual(cd.mul(opHusk, opHusk, v.SPLIT_TOP), cd.scale(2, opHusk));
  const R = rng(21);
  for (let t = 0; t < 300; t++) {
    const x = Array.from({ length: 16 }, () => Math.floor(R() * 17) - 8);
    const { home2, husk2 } = v.lift(x);
    assert.deepEqual(cd.add(home2, husk2), cd.scale(2, x));                      // completeness
    assert.ok(cd.isZero(cd.mul(opHusk, home2, v.SPLIT_TOP)));                    // orthogonality: husk-op kills home part
    assert.ok(cd.isZero(cd.mul(opHome, husk2, v.SPLIT_TOP)));
    assert.deepEqual(cd.mul(opHome, home2, v.SPLIT_TOP), cd.scale(2, home2));    // idempotency on all of S
    assert.deepEqual(cd.mul(opHusk, husk2, v.SPLIT_TOP), cd.scale(2, husk2));
    assert.ok(!cd.isZero(home2) || cd.isZero(x) || !cd.isZero(husk2));
  }
  assert.equal(v.lift('x'), null);
  assert.equal(v.lift([1, 2]), null);
});

test('the definite sedenions have NO nontrivial idempotent: x^2 = x forces |v|^2 = -1/4', () => {
  const R = rng(2);
  for (let t = 0; t < 300; t++) {
    const x = Array.from({ length: 16 }, () => Math.floor(R() * 9) - 4);
    const r = x[0], imag = x.slice(1), n2 = imag.reduce((s, c) => s + c * c, 0);
    const sq = cd.mul(x, x);
    assert.equal(sq[0], r * r - n2);                            // real part of x^2
    assert.deepEqual(sq.slice(1), imag.map((c) => 2 * r * c + 0));   // imaginary part of x^2 = 2 r v
  }
  // x^2 = x => (r = 1/2 or v = 0) and r^2 - |v|^2 = r : the real equation r^2 - r = |v|^2 >= 0 forces r<=0 or r>=1; with r = 1/2 impossible.
});
