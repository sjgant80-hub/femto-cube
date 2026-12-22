import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rank, nullspace } from '../src/rat.mjs';

const matvec = (M, x) => M.map((r) => r.reduce((s, v, i) => s + v * x[i], 0));

test('rank', () => {
  assert.equal(rank([[1, 0], [0, 1]]), 2);
  assert.equal(rank([[1, 2], [2, 4]]), 1);
  assert.equal(rank([[0, 0], [0, 0]]), 0);
  assert.equal(rank([[0, 1], [1, 0]]), 2);                       // needs a row swap
  assert.equal(rank([[2, 4, 6], [1, 2, 3], [3, 6, 9]]), 1);
  assert.equal(rank([[1, 2, 3], [4, 5, 6], [7, 8, 10]]), 3);
  assert.equal(rank([[1, 2, 3], [4, 5, 6], [7, 8, 9]]), 2);
  assert.equal(rank([[-3, 6], [2, -4]]), 1);                      // negative pivots
  assert.equal(rank([[5]]), 1);
  assert.equal(rank([[0]]), 0);
});

test('nullspace: integer basis, every vector annihilated, dimension = cols - rank', () => {
  const cases = [
    [[1, 2], [2, 4]], [[1, 0], [0, 1]], [[0, 0, 0]], [[1, 2, 3], [4, 5, 6], [7, 8, 9]],
    [[2, 4, 6], [1, 2, 3]], [[-3, 6, 9], [2, -4, 1]], [[3, 0, 0, 1], [0, 2, 0, 1]], [[6, 4], [3, 2]],
  ];
  for (const M of cases) {
    const N = nullspace(M);
    assert.equal(N.length, M[0].length - rank(M));
    for (const x of N) {
      assert.ok(x.every(Number.isInteger));
      assert.ok(x.some((v) => v !== 0));
      assert.deepEqual(matvec(M, x).map((v) => v + 0), M.map(() => 0));
    }
  }
  assert.deepEqual(nullspace([[1, 2], [2, 4]]), [[-2, 1]]);      // primitive vector (gcd reduced)
  assert.deepEqual(nullspace([[6, 4], [3, 2]]), [[-2, 3]]);
});

test('malformed matrices are null', () => {
  for (const bad of [null, [], [[]], [[1], [1, 2]], [[1.5]], 'x', [['a']], [[NaN]], [1, 2]]) {
    assert.equal(rank(bad), null);
    assert.equal(nullspace(bad), null);
  }
  assert.equal(rank(new Array(65).fill([1])), null);
  assert.equal(rank([new Array(65).fill(1)]), null);
  assert.equal(rank(new Array(64).fill([1])), 1);
  assert.equal(rank([new Array(64).fill(1)]), 1);
});

import { projectorOnto } from '../src/rat.mjs';

const mm = (A, B) => A.map((r) => B[0].map((_, j) => r.reduce((s, v, k) => s + v * B[k][j], 0)));

test('projectorOnto: exact orthogonal projector, P^2 = P, P = P^T, trace = rank', () => {
  assert.deepEqual(projectorOnto([[1, 1]], 2), { num: [[1, 1], [1, 1]], den: 2 });
  assert.deepEqual(projectorOnto([[1, 0]], 2), { num: [[1, 0], [0, 0]], den: 1 });
  assert.deepEqual(projectorOnto([[0, 3]], 2), { num: [[0, 0], [0, 1]], den: 1 });
  assert.deepEqual(projectorOnto([[1, 0], [0, 1]], 2), { num: [[1, 0], [0, 1]], den: 1 });
  assert.deepEqual(projectorOnto([], 3), { num: [[0, 0, 0], [0, 0, 0], [0, 0, 0]], den: 1 });
  assert.deepEqual(projectorOnto([[-2, 1]], 2), { num: [[4, -2], [-2, 1]], den: 5 });   // negative entries, a sign-normalised denominator
  const cases = [[[1, 2, 3], [0, 1, -1]], [[2, -1, 0, 1], [1, 1, 1, 1], [0, 3, -2, 5]], [[5, 0, 0, 0, 1], [0, 1, 0, 0, -1], [0, 0, 7, 0, 1], [3, 1, 4, 1, 5]]];
  for (const basis of cases) {
    const n = basis[0].length, { num, den } = projectorOnto(basis, n);
    assert.ok(den > 0);
    assert.deepEqual(mm(num, num), num.map((r) => r.map((v) => v * den)));          // P^2 = P  <=>  N^2 = den N
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) assert.equal(num[i][j], num[j][i]);
    assert.equal(num.reduce((s, r, i) => s + r[i], 0), den * basis.length);          // trace = rank
    for (const v of basis) assert.deepEqual(num.map((r) => r.reduce((s, c, k) => s + c * v[k], 0)), v.map((c) => c * den));   // P v = v
  }
});

test('projectorOnto: malformed or dependent input is null', () => {
  assert.equal(projectorOnto([[1, 2], [2, 4]], 2), null);                      // dependent
  assert.equal(projectorOnto([[0, 0]], 2), null);
  assert.equal(projectorOnto([[1, 2]], 3), null); assert.equal(projectorOnto([[1.5, 2]], 2), null); assert.equal(projectorOnto('x', 2), null);
  assert.equal(projectorOnto([], 0), null); assert.equal(projectorOnto([], 1.5), null); assert.equal(projectorOnto([], 65), null); assert.equal(projectorOnto([], -1), null);
  assert.equal(projectorOnto({ length: 1, 0: [1, 0] }, 2), null);
  assert.equal(projectorOnto([[1, 2]], 0), null); assert.equal(projectorOnto([[1, 2]], 65), null); assert.equal(projectorOnto([[1]], 1.5), null);
  assert.equal(projectorOnto([1, 2], 2), null);
  assert.equal(projectorOnto(new Array(7).fill([1, 0]), 2), null);
  assert.ok(projectorOnto([[1, 0], [0, 1], [0, 0]].slice(0, 2).concat([[1, 1]]).slice(0, 2), 2) !== null);
  assert.ok(projectorOnto([[1]], 1) !== null);
  assert.equal(projectorOnto([[3037000500, 1]], 2), null);                     // entries beyond 2^53 are refused, not rounded
  assert.deepEqual(projectorOnto([[94906265, 1]], 2).num[0], [9007199136250225, 94906265]);   // the largest that still fits
  assert.equal(projectorOnto([[94906266, 1]], 2), null);                       // one more does not
  const e64 = new Array(64).fill(0); e64[0] = 1;
  assert.equal(projectorOnto([e64], 64).den, 1); assert.equal(projectorOnto([e64], 65), null);
  const six = Array.from({ length: 6 }, (_, i) => Array.from({ length: 8 }, (__, j) => (i === j ? 1 : 0)));
  assert.equal(projectorOnto(six, 8).den, 1); assert.equal(projectorOnto(six.concat([[0, 0, 0, 0, 0, 0, 1, 0]]), 8), null);
  assert.deepEqual(projectorOnto([[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16], ], 16).den, 1496);
});
