import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rng } from '../src/rng.mjs';

test('deterministic, in [0,1), seed-sensitive', () => {
  const a = rng(1), b = rng(1), c = rng(2);
  const xa = Array.from({ length: 50 }, a), xb = Array.from({ length: 50 }, b), xc = Array.from({ length: 50 }, c);
  assert.deepEqual(xa, xb);
  assert.notDeepEqual(xa, xc);
  assert.ok(xa.every((v) => v >= 0 && v < 1));
  assert.equal(xa[0], 0.6270739405881613);                       // pinned: mulberry32(1)
});

test('a bad seed is the zero seed, and never throws', () => {
  const z = rng(0)();
  for (const bad of [NaN, Infinity, undefined, null, 'x', {}]) assert.equal(rng(bad)(), z);
  assert.notEqual(rng(3)(), z);
});
