import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as cd from '../src/cd.mjs';
import * as z from '../src/zerodiv.mjs';

test('basisTable agrees with the kernel on every pair', () => {
  const T = z.basisTable(4);
  assert.equal(T.n, 4);
  assert.equal(T.k[1][2], 3); assert.equal(T.s[1][2], 1);
  assert.equal(T.k[2][1], 3); assert.equal(T.s[2][1], -1);
  assert.equal(T.k[1][1], 0); assert.equal(T.s[1][1], -1);
  for (const n of [2, 8, 16]) {
    const U = z.basisTable(n);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const p = cd.mul(cd.unit(n, i), cd.unit(n, j));
      assert.equal(p[U.k[i][j]], U.s[i][j]);
    }
  }
  assert.equal(z.basisTable(3), null);
  assert.equal(z.basisTable(4, 7), null);
  assert.equal(z.basisTable(null), null);
  assert.equal(z.basisTable(2, 1).s[1][1], 1);                 // split: j*j = +1
});

test('mulTerms multiplies sparse vectors', () => {
  const T = z.basisTable(4);
  assert.deepEqual(z.mulTerms(T, [[1, 1], [2, 1]], [[1, 1], [2, 1]]), [-2, 0, 0, 0 + 0]);  // (i+j)^2 = -2 + (ij+ji) = -2
  assert.deepEqual(z.mulTerms(T, [[1, 3]], [[2, 2]]), [0, 0, 0, 6]);
  assert.ok(Object.is(z.mulTerms(T, [[1, 1]], [[1, 0]])[0], 0));
});

test('twoTerm: 2*C(n,2) vectors', () => {
  assert.equal(z.twoTerm(16).length, 240);
  assert.equal(z.twoTerm(8).length, 56);
  assert.equal(z.twoTerm(2).length, 2);
  assert.deepEqual(z.twoTerm(1), []);
  assert.deepEqual(z.twoTerm(3), []);
  assert.deepEqual(z.twoTerm(2), [[[0, 1], [1, 1]], [[0, 1], [1, -1]]]);
});

test('NO zero-divisors through the octonions; a real family at the sedenions', () => {
  for (const n of [2, 4, 8]) assert.deepEqual(z.zeroProducts(n), []);
  const Z = z.zeroProducts(16);
  assert.equal(Z.length, 336);
  assert.deepEqual(Z[0], { a: [[1, 1], [10, 1]], b: [[4, 1], [15, -1]] });
  for (const { a, b } of Z) {                                  // independent re-verification through the kernel
    const A = cd.sparse(16, a), B = cd.sparse(16, b);
    assert.ok(!cd.isZero(A) && !cd.isZero(B));
    assert.ok(cd.isZero(cd.mul(A, B)));
  }
  assert.equal(z.zeroProducts(3), null);
});

test('the split tower has its seam from the second rung', () => {
  assert.equal(z.zeroProducts(2, 1).length, 2);                // (1+j)(1-j) = 0 and (1-j)(1+j) = 0
  assert.equal(z.zeroProducts(4, 1).length, 16);
});

test('familyStats', () => {
  const f = z.familyStats(16);
  assert.equal(f.dim, 16); assert.equal(f.vectors, 240);
  assert.equal(f.orderedPairs, 336); assert.equal(f.distinctLeft, 84); assert.equal(f.distinctRight, 84);
  assert.equal(f.unitsUsed, 14);
  assert.deepEqual(f.firstPair.a, [[1, 1], [10, 1]]);
  const g = z.familyStats(8);
  assert.equal(g.orderedPairs, 0); assert.equal(g.firstPair, null); assert.equal(g.unitsUsed, 0);
  assert.equal(z.familyStats(5), null);
});

test('the property taxes', () => {
  assert.equal(z.noncommutative(1), null);
  assert.equal(z.noncommutative(2), null);                     // C is commutative
  const nc = z.noncommutative(4);
  assert.deepEqual(nc.ab, [0, 0, 0, 1]); assert.deepEqual(nc.ba, [0, 0, 0, -1]);
  assert.equal(z.nonassociative(2), null);
  assert.equal(z.nonassociative(4), null);                     // H is associative
  const na = z.nonassociative(8);
  assert.notDeepEqual(na.l, na.r);
  assert.deepEqual(na.l.map(Math.abs), na.r.map(Math.abs));    // same magnitude, opposite sign
  assert.equal(z.nonassociative(3), null);
  assert.equal(z.noncommutative(3), null);
});

test('norm multiplicativity: holds on R,C,H,O; breaks on S', () => {
  for (const n of [1, 2, 4, 8]) {
    const t = z.normTest(n, 300, 11);
    assert.equal(t.failures, 0); assert.equal(t.firstFailure, null); assert.equal(t.tested, 300);
  }
  const s = z.normTest(16, 300, 11);
  assert.equal(s.failures, 300);
  assert.notEqual(s.firstFailure.lhs, s.firstFailure.rhs);
  assert.equal(z.normTest(16, 0, 1), null);
  assert.equal(z.normTest(16, 1, 1).tested, 1);
  assert.equal(z.normTest(16, 100000, 1).tested, 100000);
  assert.equal(z.normTest(16, 100001, 1), null);
  assert.equal(z.normTest(16, 1.5, 1), null);
  assert.equal(z.normTest(5, 10, 1), null);
  assert.deepEqual(z.normTest(8, 50, 3), z.normTest(8, 50, 3));
});

test('the norm breaks AT the seam: |a|^2|b|^2 > 0 = |ab|^2', () => {
  const b = z.seamNormBreak(16);
  assert.equal(b.normA2, 2); assert.equal(b.normB2, 2); assert.equal(b.normProduct2, 0);
  assert.ok(cd.isZero(b.product));
  assert.equal(z.seamNormBreak(8), null);
  assert.equal(z.seamNormBreak(7), null);
  assert.ok(z.seamNormBreak(2, 1).normProduct2 === 0);        // the split tower breaks at rung 2
});

test('the annihilator of a zero-divisor is a 4-D subspace (the shadow channel)', () => {
  const a = cd.sparse(16, [[1, 1], [10, 1]]);
  const A = z.annihilator(a);
  assert.equal(A.dim, 4); assert.ok(A.verified);
  assert.equal(A.basis.length, 4);
  assert.ok(A.basis.some((x) => cd.mul(a, x).every((v) => v === 0)));
  for (const x of A.basis) assert.ok(cd.isZero(cd.mul(a, x)));
  assert.equal(z.annihilator(cd.unit(8, 3)).dim, 0);           // a unit of O annihilates nothing
  assert.equal(z.annihilator(cd.unit(16, 5)).dim, 0);
  assert.equal(z.annihilator(null), null);
  assert.equal(z.annihilator([1, 2, 3]), null);
  assert.equal(z.annihilator('x'), null);
  const all = z.zeroProducts(16).map((p) => z.annihilator(cd.sparse(16, p.a)).dim);
  assert.ok(all.every((d) => d === 4));
});
