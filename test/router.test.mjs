import test from 'node:test';
import assert from 'node:assert/strict';
import { VERTICES, EDGES, isCubeEdge, topology, carry } from '../src/router.mjs';

test('eight vertices, twelve distinct cube edges', () => {
  assert.equal(VERTICES.length, 8); assert.equal(EDGES.length, 12);
  assert.deepEqual(topology(), { ok: true, why: 'ok' });
  assert.equal(new Set(VERTICES).size, 8);
  const deg = new Array(8).fill(0);
  for (const [a, b] of EDGES) { deg[a]++; deg[b]++; assert.ok(isCubeEdge(a, b)); }
  assert.ok(deg.every((d) => d >= 3), 'every vertex has its three wires: ' + deg);
  assert.deepEqual(deg, [3, 3, 3, 3, 3, 3, 3, 3]);
});
test('isCubeEdge', () => {
  assert.ok(isCubeEdge(0, 1) && isCubeEdge(1, 0) && isCubeEdge(3, 7) && isCubeEdge(6, 7) && isCubeEdge(2, 6) && isCubeEdge(0, 4));
  for (const [a, b] of [[0, 0], [0, 3], [0, 7], [1, 2], [3, 4], [5, 6], [-1, 0], [0, 8], [8, 0], [7, 8], [1.5, 0], ['0', 1], [null, 1]]) assert.equal(isCubeEdge(a, b), false, a + ',' + b);
});
test('each edge carries only its own kind', () => {
  const good = { 0: ['a'], 1: 'a', 2: 'a', 3: ['feat'], 4: ['feat'], 5: 'node-lib', 6: 'node-lib', 7: 'ok', 8: 'ok', 9: [{ path: 'a' }], 10: { bump: 'minor', changelog: '' }, 11: { status: 'valid', file: 'package.json' } };
  for (let e = 0; e < 12; e++) {
    const r = carry(e, good[e]);
    assert.equal(r.ok, true, 'edge ' + e);
    assert.equal(r.edge, VERTICES[EDGES[e][0]] + '>' + VERTICES[EDGES[e][1]]);
  }
  const bad = { 0: ['', 'a'], 1: '', 2: 5, 3: [], 4: [3], 5: '', 6: ['x'], 7: '', 8: null, 9: [{ path: '' }], 10: { bump: '', changelog: '' }, 11: { status: 'valid' } };
  for (let e = 0; e < 12; e++) assert.equal(carry(e, bad[e]).ok, false, 'edge ' + e);
  assert.equal(carry(0, []).ok, false); assert.equal(carry(0, 'a').ok, false); assert.equal(carry(0, [null]).ok, false);
  assert.equal(carry(9, []).ok, false); assert.equal(carry(9, [null]).ok, false); assert.equal(carry(9, [{}]).ok, false);
  assert.equal(carry(10, null).ok, false); assert.equal(carry(10, { bump: 'x' }).ok, false); assert.equal(carry(10, { bump: 'x', changelog: 5 }).ok, false);
  assert.equal(carry(10, 'x').ok, false); assert.equal(carry(10, { bump: 'x', changelog: 'y' }).ok, true);
  assert.equal(carry(11, null).ok, false); assert.equal(carry(11, { file: 'a' }).ok, false); assert.equal(carry(11, { status: 'a' }).ok, false); assert.equal(carry(11, 'x').ok, false);
  assert.equal(carry(3, ['a', '']).ok, false); assert.equal(carry(3, 'a').ok, false);
  assert.match(carry(1, 5).why, /edge 1 carries text/);
  for (const e of [-1, 12, 1.5, '1', null, undefined]) assert.deepEqual(carry(e, 'a'), { ok: false, why: 'no such edge' });
});
