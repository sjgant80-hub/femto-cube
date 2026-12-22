import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../src/seam.mjs';
import * as cd from '../src/cd.mjs';
import { zeroProducts } from '../src/zerodiv.mjs';
import { rng } from '../src/rng.mjs';
import { SPLIT_TOP, slmVerdict, combine, verdict, support, conflict } from '../src/value.mjs';

const a0 = cd.sparse(16, [[1, 1], [10, 1]]);
const mm = (A, B) => A.map((r) => B[0].map((_, j) => r.reduce((s, v, k) => s + v * B[k][j], 0)));

test('the shadow projector of every zero-divisor family member is exact, symmetric, idempotent, rank 4', () => {
  const fam = zeroProducts(16);
  const seen = new Set();
  for (const { a } of fam) {
    const key = JSON.stringify(a);
    if (seen.has(key)) continue;
    seen.add(key);
    const A = cd.sparse(16, a), P = S.shadowProjector(A);
    assert.equal(P.rank, 4);
    assert.deepEqual(mm(P.num, P.num), P.num.map((r) => r.map((v) => v * P.den)));          // P^2 = P
    assert.ok(S.isSymmetric(P.num));                                                         // orthogonal
    assert.equal(P.num.reduce((s, r, i) => s + r[i], 0), 4 * P.den);                         // trace = rank
  }
  assert.equal(seen.size, 84);
});

test('a*x = a*lit(x): the shadow is invisible to the gate, the lit part carries everything', () => {
  const P = S.shadowProjector(a0), R = rng(5);
  for (let t = 0; t < 200; t++) {
    const x = Array.from({ length: 16 }, () => Math.floor(R() * 13) - 6);
    const { den, shadow, lit } = S.split(P, x);
    assert.deepEqual(cd.add(shadow, lit), cd.scale(den, x));                                 // completeness
    assert.ok(cd.isZero(cd.mul(a0, shadow)));                                                 // a kills the shadow
    assert.deepEqual(cd.mul(a0, lit), cd.scale(den, cd.mul(a0, x)));                         // a*lit = den * a*x
    assert.equal(shadow.reduce((s, v, i) => s + v * lit[i], 0), 0);                           // shadow . lit = 0
  }
});

test('gateVerdict is algebra: ABSTAIN iff a*x = 0', () => {
  const P = S.shadowProjector(a0), R = rng(9);
  const A = P.num;                                                                            // the range of P is the annihilator
  for (let j = 0; j < 16; j++) {                                                              // x = columns of P: inside the shadow
    const col = A.map((r) => r[j]);
    if (col.some((v) => v !== 0)) { assert.equal(S.gateVerdict(P, col), 'ABSTAIN'); assert.ok(cd.isZero(cd.mul(a0, col))); }
  }
  assert.equal(S.gateVerdict(P, new Array(16).fill(0)), 'ABSTAIN');
  const L = S.leftMatrix(a0);                                                                  // the rows of L_a span Ann(a)'s orthogonal complement
  const row = L.find((r) => r.some((v) => v !== 0));
  assert.equal(S.gateVerdict(P, row), 'ANSWER');                                               // no shadow component: a*x is never zero
  assert.ok(!cd.isZero(cd.mul(a0, row)));
  let answer = 0, partial = 0, abstain = 0;
  for (let t = 0; t < 400; t++) {
    const x = Array.from({ length: 16 }, () => Math.floor(R() * 7) - 3), v = S.gateVerdict(P, x);
    assert.equal(v === 'ABSTAIN', cd.isZero(cd.mul(a0, x)));                                  // the verdict IS the zero-divisor test
    if (v === 'ANSWER') answer++; else if (v === 'PARTIAL') partial++; else abstain++;
  }
  assert.ok(partial > 300);                                                                    // a random vector has both components
  assert.equal(answer + partial + abstain, 400);
  assert.equal(S.gateVerdict(null, [1]), 'ABSTAIN');
  assert.equal(S.gateVerdict(P, [1, 2]), 'ABSTAIN');
  assert.equal(S.gateVerdict(P, 'x'), 'ABSTAIN');
});

test('gateVerdict ANSWER: a vector wholly outside the shadow', () => {
  const P = { num: [[1, 0], [0, 0]], den: 1 };
  assert.equal(S.gateVerdict(P, [0, 5]), 'ANSWER');
  assert.equal(S.gateVerdict(P, [3, 0]), 'ABSTAIN');
  assert.equal(S.gateVerdict(P, [3, 5]), 'PARTIAL');
  assert.deepEqual(S.split(P, [3, 5]), { den: 1, shadow: [3, 0], lit: [0, 5] });
  const half = { num: [[1, 1], [1, 1]], den: 2 };
  assert.deepEqual(S.split(half, [1, 3]), { den: 2, shadow: [4, 4], lit: [-2, 2] });
  assert.equal(S.split(null, [1]), null); assert.equal(S.split(P, [1.5, 2]), null); assert.equal(S.split(P, [1]), null); assert.equal(S.split({ num: 'x' }, [1]), null);
  assert.ok(Object.is(S.split(P, [0, 0]).shadow[0], 0) && Object.is(S.split(P, [0, 0]).lit[0], 0));
  assert.equal(S.shadowProjector(cd.unit(8, 3)).rank, 0);                                      // a unit has no shadow
  assert.equal(S.shadowProjector('x'), null); assert.equal(S.shadowProjector([1, 2, 3]), null);
});

test('the definite zero-divisor shadow is an orthogonal projector but NOT an idempotent of the algebra; the split e1/e2 are both', () => {
  const L = S.leftMatrix(a0);
  assert.equal(L.length, 16);
  assert.ok(!S.isSymmetric(L));                                                                // a's multiplication is not self-adjoint
  const { home2, husk2 } = S.splitOperators(SPLIT_TOP);
  assert.ok(S.isSymmetric(home2) && S.isSymmetric(husk2));                                     // 2e1, 2e2 are orthogonal projectors (x2)
  assert.deepEqual(mm(home2, home2), home2.map((r) => r.map((v) => 2 * v)));                    // (2e1)^2 = 2 (2e1)
  assert.deepEqual(mm(home2, husk2), home2.map((r) => r.map(() => 0)));
  assert.equal(home2.reduce((s, r, i) => s + r[i], 0), 16);                                    // trace(2e1) = 16 -> rank 8
  assert.equal(S.splitOperators('x'), null); assert.equal(S.splitOperators([1, 2]), null); assert.equal(S.splitOperators(null), null);
  assert.equal(S.leftMatrix(null), null); assert.equal(S.leftMatrix([1, 2, 3]), null);
  assert.equal(S.isSymmetric([[1, 2], [3, 4]]), false); assert.equal(S.isSymmetric([[1, 2], [2, 4]]), true);
  assert.equal(S.isSymmetric('x'), false); assert.equal(S.isSymmetric([[1, 2]]), false); assert.equal(S.isSymmetric([1, 2]), false);
});

test('the seam is the Value\'s channel source: the Value algebra reproduces the zero-divisor test', () => {
  const a = a0, b = cd.sparse(16, zeroProducts(16)[200].a);
  const Pa = S.shadowProjector(a), Pb = S.shadowProjector(b);
  assert.ok(Pb.rank === 4 || Pb.rank === 0);
  const R = rng(31);
  let both = 0, onlyA = 0, neither = 0;
  for (let t = 0; t < 600; t++) {
    const x = Array.from({ length: 16 }, () => (R() < 0.9 ? 0 : Math.floor(R() * 5) - 2));
    const va = S.toValue(Pa, x), vb = S.toValue(Pb, x);
    assert.equal(slmVerdict(va) === 'ANSWER', !cd.isZero(cd.mul(a, x)));                      // the Value says what the algebra says
    assert.equal(slmVerdict(vb) === 'ANSWER', !cd.isZero(cd.mul(b, x)));
    const comb = combine([va, vb]);
    const gatesBoth = !cd.isZero(cd.mul(a, x)) && !cd.isZero(cd.mul(b, x));
    assert.equal(support(comb).lit, gatesBoth);                                                 // the product answers iff both gates do
    if (gatesBoth) both++; else if (!cd.isZero(cd.mul(a, x)) || !cd.isZero(cd.mul(b, x))) onlyA++; else neither++;
  }
  for (let j = 0; j < 16; j++) {                                                              // vectors in a's shadow: a answers nothing, b may
    const col = Pa.num.map((r) => r[j]);
    if (!col.some((v) => v !== 0)) continue;
    const comb = combine([S.toValue(Pa, col), S.toValue(Pb, col)]);
    assert.equal(support(comb).lit, false);                                                     // one abstaining gate abstains the product
    if (!cd.isZero(cd.mul(b, col))) onlyA++;
  }
  assert.ok(both > 50 && onlyA > 0 && neither > 0);                                            // all three regimes occur
  const j1 = Pa.num[0].findIndex((_, j) => Pa.num.some((r) => r[j] !== 0));
  const inShadow = Pa.num.map((r) => r[j1]);
  const v0 = S.toValue(Pa, inShadow);
  assert.equal(v0.l, 0); assert.ok(v0.s > 0); assert.equal(verdict(v0), 'SHADOW');
  const vx = S.toValue(Pa, cd.unit(16, 0));
  assert.ok(vx.l > 0);
  assert.equal(conflict(v0, vx), vx.s === 0 ? true : false);                                    // a vector with no shadow cannot be in conflict through the shadow channel
  assert.equal(S.toValue(null, [1]), null); assert.equal(S.toValue(Pa, [1, 2]), null);
  const zero = S.toValue(Pa, new Array(16).fill(0));
  assert.deepEqual({ ...zero }, { l: 0, s: 0 });
  // exact energy split: |lit|^2 + |shadow|^2 = |x|^2 (the projector is orthogonal)
  const x2 = Array.from({ length: 16 }, (_, i) => i - 7), v2 = S.toValue(Pa, x2);
  assert.ok(Math.abs(v2.l + v2.s - cd.norm2(x2)) < 1e-9);
});
