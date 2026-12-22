import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as cd from '../src/cd.mjs';

const e = (n, i) => cd.unit(n, i);

test('R and C: the first two rungs', () => {
  assert.deepEqual(cd.mul([3], [4]), [12]);
  assert.deepEqual(cd.mul(e(2, 1), e(2, 1)), [-1, 0]);            // i*i = -1
  assert.deepEqual(cd.mul([1, 2], [3, 4]), [-5, 10]);             // (1+2i)(3+4i)
  assert.deepEqual(cd.mul(e(2, 1), e(2, 1), 1), [1, 0]);          // split: j*j = +1
  assert.deepEqual(cd.mul(e(2, 1), e(2, 1), -1), [-1, 0]);
});

test('H: i*j = k and j*i = -k (commutativity lost)', () => {
  assert.deepEqual(cd.mul(e(4, 1), e(4, 2)), [0, 0, 0, 1]);
  assert.deepEqual(cd.mul(e(4, 2), e(4, 1)), [0, 0, 0, -1]);
  assert.deepEqual(cd.mul(e(4, 2), e(4, 3)), [0, 1, 0, 0]);
  assert.deepEqual(cd.mul(e(4, 3), e(4, 1)), [0, 0, 1, 0]);
  assert.deepEqual(cd.mul(e(4, 1), e(4, 1)), [-1, 0, 0, 0]);
});

test('O and S: units square to -1, and some products are exact signed units', () => {
  for (const n of [8, 16]) for (let i = 1; i < n; i++) assert.deepEqual(cd.mul(e(n, i), e(n, i)), cd.scale(-1, e(n, 0)));
  for (const n of [8, 16]) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const p = cd.mul(e(n, i), e(n, j));
    assert.equal(p.filter((v) => v !== 0).length, 1);
    assert.equal(cd.norm2(p), 1);
  }
});

test('the ordinary unit 1 is the identity on every rung', () => {
  for (const n of [1, 2, 4, 8, 16]) {
    const x = Array.from({ length: n }, (_, i) => i * 3 - 5);
    assert.deepEqual(cd.mul(e(n, 0), x), x);
    assert.deepEqual(cd.mul(x, e(n, 0)), x);
  }
});

test('mul tracks the level signs one by one', () => {
  // top split only: j*j = +1 at the top, i*i = -1 below
  assert.deepEqual(cd.mul(e(4, 2), e(4, 2), [1, -1]), [1, 0, 0, 0]);
  assert.deepEqual(cd.mul(e(4, 1), e(4, 1), [1, -1]), [-1, 0, 0, 0]);
  assert.deepEqual(cd.mul(e(4, 1), e(4, 1), [-1, 1]), [1, 0, 0, 0]);
  assert.deepEqual(cd.mul(e(4, 2), e(4, 2), [-1, 1]), [-1, 0, 0, 0]);
  assert.equal(cd.mul(e(4, 1), e(4, 1), [1]), null);              // wrong length
  assert.equal(cd.mul(e(4, 1), e(4, 1), [1, 1, 1]), null);
  assert.equal(cd.mul(e(4, 1), e(4, 1), [1, 0]), null);           // bad sign
  assert.equal(cd.mul(e(4, 1), e(4, 1), 0), null);
  assert.equal(cd.mul(e(4, 1), e(4, 1), 2), null);
});

test('conjugation, add, sub, scale, norm', () => {
  assert.deepEqual(cd.conj([1, 2, 3, 4]), [1, -2, -3, -4]);
  assert.deepEqual(cd.conj([5]), [5]);
  assert.deepEqual(cd.add([1, 2], [3, 4]), [4, 6]);
  assert.deepEqual(cd.sub([1, 2], [3, 5]), [-2, -3]);
  assert.deepEqual(cd.scale(3, [1, -2]), [3, -6]);
  assert.equal(cd.norm2([1, 2, 3, 4]), 30);
  assert.equal(cd.norm2([0, 0]), 0);
  assert.ok(Object.is(cd.conj([0, 0])[1], 0));                    // no negative zero leaks
  assert.ok(Object.is(cd.mul([0, 0], [1, 1])[0], 0));
  assert.ok(Object.is(cd.scale(0, [1, -1])[1], 0));
  assert.ok(Object.is(cd.add([-0, 0], [-0, 0])[0], 0));
  assert.ok(Object.is(cd.sub([0, 0], [0, 0])[0], 0));
  // x * conj(x) = |x|^2 on the tower up to O
  for (const n of [2, 4, 8]) {
    const x = Array.from({ length: n }, (_, i) => i + 1);
    assert.deepEqual(cd.mul(x, cd.conj(x)), [cd.norm2(x), ...new Array(n - 1).fill(0)]);
  }
});

test('boundaries: shape, integer-ness, LIM', () => {
  const L = cd.LIM;
  assert.deepEqual(cd.add([L], [L]), [2 * L]);
  assert.deepEqual(cd.add([-L], [-L]), [-2 * L]);
  assert.equal(cd.add([L + 1], [0]), null);
  assert.equal(cd.add([-L - 1], [0]), null);
  assert.equal(cd.add([0], [L + 1]), null);
  assert.equal(cd.add([1.5], [1]), null);
  assert.equal(cd.add([1], [2, 3]), null);
  assert.equal(cd.add([1, 2], [1]), null);
  assert.equal(cd.sub([1], [1, 2]), null);
  assert.equal(cd.sub([1.5], [1]), null);
  assert.equal(cd.sub([1], [1.5]), null);
  assert.equal(cd.sub(null, [1]), null);
  assert.equal(cd.mul([1, 2, 3], [1, 2, 3]), null);              // length 3: not a power of two
  assert.equal(cd.mul([], []), null);
  assert.equal(cd.mul(new Array(64).fill(0), new Array(64).fill(0)), null);
  assert.equal(cd.mul(new Array(32).fill(0), new Array(32).fill(0)).length, 32);
  assert.equal(cd.mul(new Array(33).fill(0), new Array(33).fill(0)), null);
  assert.equal(cd.mul([1, 2], [1, 2, 3, 4]), null);
  assert.equal(cd.mul([1, 2, 3, 4], [1, 2]), null);
  assert.equal(cd.mul([NaN], [1]), null);
  assert.equal(cd.mul([1], [NaN]), null);
  assert.equal(cd.mul([2 ** 53], [1]), null);
  assert.equal(cd.mul('a', [1]), null);
  assert.equal(cd.mul([1], 'a'), null);
  assert.equal(cd.conj('x'), null);
  assert.equal(cd.conj([1, 2, 3]), null);
  assert.equal(cd.norm2([1.5]), null);
  assert.equal(cd.isZero([0, 0]), true);
  assert.equal(cd.isZero([0, 1]), false);
  assert.equal(cd.isZero([0, 0, 0]), false);                     // invalid shape is not "zero"
  assert.equal(cd.isZero(null), false);
  assert.equal(cd.scale(1.5, [1]), null);
  assert.equal(cd.scale(L + 1, [1]), null);
  assert.equal(cd.scale(L, [1])[0], L);
  assert.equal(cd.scale(-L - 1, [1]), null);
  assert.equal(cd.scale(-L, [1])[0], -L);
  assert.equal(cd.scale(2, [1.5]), null);
  assert.equal(cd.scale(2, [L + 1]), null);
});

test('zero, unit, sparse', () => {
  assert.equal(cd.zero(1).length, 1);
  assert.equal(cd.zero(32).length, 32);
  assert.equal(cd.zero(0), null);
  assert.equal(cd.zero(3), null);
  assert.equal(cd.zero(64), null);
  assert.equal(cd.zero(1.5), null);
  assert.equal(cd.zero(2.0).length, 2);
  assert.deepEqual(cd.unit(4, 0), [1, 0, 0, 0]);
  assert.deepEqual(cd.unit(4, 3), [0, 0, 0, 1]);
  assert.equal(cd.unit(4, 4), null);
  assert.equal(cd.unit(4, -1), null);
  assert.equal(cd.unit(4, 1.5), null);
  assert.equal(cd.unit(3, 0), null);
  assert.deepEqual(cd.sparse(4, [[1, 2], [1, 3], [3, -1]]), [0, 5, 0, -1]);
  assert.equal(cd.sparse(4, [[4, 1]]), null);
  assert.equal(cd.sparse(4, [[-1, 1]]), null);
  assert.equal(cd.sparse(4, [[1.5, 1]]), null);
  assert.equal(cd.sparse(4, [[1, 1.5]]), null);
  assert.equal(cd.sparse(4, [1]), null);
  assert.equal(cd.sparse(4, 'x'), null);
  assert.equal(cd.sparse(3, []), null);
  assert.equal(cd.sparse(4, [[0, cd.LIM + 1]]), null);
  assert.deepEqual(cd.sparse(4, [[0, cd.LIM]]), [cd.LIM, 0, 0, 0]);
  assert.deepEqual(cd.sparse(4, []), [0, 0, 0, 0]);
  assert.equal(cd.sparse(1, [[1, 1]]), null);                     // index == n would grow [0] into a valid [0,1]
  assert.deepEqual(cd.sparse(1, [[0, 7]]), [7]);
  assert.equal(cd.sparse(3, [[0, 1]]), null);                     // bad dimension with real terms must not throw
  assert.equal(cd.sparse(4, [{ 0: 1, 1: 1 }]), null);            // array-like but not an array
});

test('TOWER names the five rungs', () => {
  assert.deepEqual(cd.TOWER.map((r) => r.name).join(''), 'RCHOS');
  assert.deepEqual(cd.TOWER.map((r) => r.dim), [1, 2, 4, 8, 16]);
  assert.equal(cd.STANDARD, -1);
});
