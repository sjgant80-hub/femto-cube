import test from 'node:test';
import assert from 'node:assert/strict';
import * as cd from '../vendor/fifth-number/src/cd.mjs';
import { leftMatrix } from '../vendor/fifth-number/src/seam.mjs';
import { pack8, unpack8, inspect8, predict8, readerOf, goldenSlots, roleMap, MAGIC8, H8, HEADER8, DEFAULT_A, MAXTEXT, DOUBT_N, BODYMAX } from '../src/sedenion.mjs';
import * as light from '../vendor/light/codec.mjs';
import { N_VIEWS } from '../src/featurize.mjs';
import { ref } from '../tools/ref8.mjs';

let seed = 20261221;
const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
const rv = (n) => Int8Array.from({ length: n }, () => Math.floor(rnd() * 256) - 128);
const rz = (n) => new Int8Array(n);
const leaf = (view, D, o = {}) => { const h = o.h ?? H8; const { h: _h, ...rest } = o; return { view, D, s1: Math.fround(0.01 + rnd() * 0.04), b1: rv(h), w1: rv(D * h), ...rest }; };
const headOf = (K, o = {}) => ({ K, D: H8, scale: Math.fround(0.01 + rnd() * 0.04), bias: rv(K), w: rv(K * H8), ...o });
const base = (o = {}) => { const K = o.K ?? 4; return { sed: 1, mode: 1, K, H: 16, topo: 1, beta: 4, gamma: 2, coast: 0.05, S: 32, seam: 1, packed: 0, tol: 5, a: Int8Array.from(DEFAULT_A), nodes: [leaf(0, 6), leaf(1, 5), leaf(2, 4)], head: headOf(K), ...o }; };
const eq = (a, b) => assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)));
const close = (a, b, eps = 1e-9) => { assert.equal(a.length, b.length); a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= eps, `${v} vs ${b[i]}`)); };
const TEXTS = ['fix: handle a null pointer in the parser ␟ files: src/parser.js', 'feat(ui): add dark mode ␟ body: a toggle in settings', 'perf: cache the compiled regex ␟ dshape: a=8 d=1 mv=0 ws=0', '', 'chore: bump deps', 'Revert "docs: update readme"'];

test('the constants are pinned', () => {
  assert.deepEqual([...MAGIC8], [0x46, 0x4d, 0x54, 0x38]);
  assert.equal(H8, 16); assert.equal(HEADER8, 34);
  assert.deepEqual([...DEFAULT_A], [0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0]);
  assert.ok(Object.isFrozen(MAGIC8) && Object.isFrozen(DEFAULT_A));
});

test('the reader: e1 + e10 is a zero-divisor with a four-dimensional annihilator, and its matrix is a . e_j', () => {
  const R = readerOf(DEFAULT_A);
  assert.equal(R.rank, 4);
  assert.deepEqual(R.M, leftMatrix(Array.from(DEFAULT_A)));
  assert.deepEqual(R.a, Array.from(DEFAULT_A));
  assert.equal(R.P.den, 2);
  assert.equal(readerOf(DEFAULT_A), R); // cached
  assert.equal(readerOf(Int8Array.from(DEFAULT_A)), R);
  // every column is the product a . e_j (cd.mul), and the annihilator vectors give a . x = 0
  for (let j = 0; j < 16; j++) assert.deepEqual(R.M.map((row) => row[j]), cd.mul(Array.from(DEFAULT_A), cd.unit(16, j)));
  for (const u of [[7, 12, 1], [6, 13, -1], [5, 14, 1], [4, 15, -1]]) assert.ok(cd.isZero(cd.mul(Array.from(DEFAULT_A), cd.sparse(16, [[u[0], u[2] === 1 ? 1 : -1], [u[1], 1]]))));
});

test('the reader refuses what is not a zero-divisor of sixteen small integers', () => {
  const z = new Array(16).fill(0), one = (k, v) => { const a = z.slice(); a[k] = v; return a; };
  assert.equal(readerOf(z), null); // the zero vector: its annihilator is everything
  assert.equal(readerOf(one(0, 1)), null); // a unit: invertible, no annihilator
  assert.equal(readerOf(one(3, 5)), null); // a multiple of a basis unit
  assert.equal(readerOf(DEFAULT_A.slice(0, 15)), null);
  assert.equal(readerOf([...DEFAULT_A, 0]), null);
  assert.equal(readerOf(null), null); assert.equal(readerOf(undefined), null); assert.equal(readerOf('a'), null); assert.equal(readerOf(7), null); assert.equal(readerOf({}), null);
  assert.equal(readerOf(DEFAULT_A.map((v) => (v === 1 ? 1.5 : v))), null);
  assert.equal(readerOf(DEFAULT_A.map((v) => (v === 1 ? 128 : v))), null);
  assert.equal(readerOf(DEFAULT_A.map((v) => (v === 1 ? -128 : v))), null);
  assert.ok(readerOf(DEFAULT_A.map((v) => v * 2)) !== null); // a multiple of a zero-divisor is one
  assert.ok(readerOf(DEFAULT_A.map((v) => v * -3)).rank === 4);
  assert.equal(readerOf([0, 1, 0, 0, 0, 0, 0, 0, 0, 0, -1, 0, 0, 0, 0, 0]).rank, 4); // e1 - e10 is another
  assert.equal(readerOf([0, 127, 0, 0, 0, 0, 0, 0, 0, 0, 127, 0, 0, 0, 0, 0]).rank, 4); // 127 is in range
  assert.equal(readerOf([0, -127, 0, 0, 0, 0, 0, 0, 0, 0, 127, 0, 0, 0, 0, 0]).rank, 4); // -127 is in range, -128 is not
  assert.equal(readerOf([0, -128, 0, 0, 0, 0, 0, 0, 0, 0, 128 - 256, 0, 0, 0, 0, 0]), null);
  // the last reader is kept (the same object while the same a is asked for) and no more than that: asking for another a drops it
  const R0 = readerOf(DEFAULT_A);
  assert.equal(readerOf(DEFAULT_A), R0); assert.equal(readerOf(Int8Array.from(DEFAULT_A)), R0);
  const other = readerOf([0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0]);
  assert.notEqual(other, R0); assert.equal(other.rank, 4);
  assert.notEqual(readerOf(DEFAULT_A), R0); assert.deepEqual(readerOf(DEFAULT_A), R0);
  assert.equal(readerOf(z), null); assert.equal(readerOf(z), null); // a refusal is remembered too
  for (let t = 1; t <= 70; t++) { const a = z.slice(); a[1] = t; a[10] = t; assert.equal(readerOf(a).rank, 4); }
});

test('golden slots: the first leaves of a cube get distinct basis units, taken from the golden sequence {n phi}', () => {
  const s8 = goldenSlots(8);
  assert.deepEqual(s8.map((x) => x.k), [10, 4, 13, 8, 2, 11, 5, 15]);
  assert.deepEqual(s8.map((x) => x.s), [1, -1, 1, -1, -1, 1, -1, 1]);
  const s15 = goldenSlots(15);
  assert.deepEqual(s15.map((x) => x.k), [10, 4, 13, 8, 2, 11, 5, 15, 9, 3, 12, 7, 1, 14, 6]); // the 14th leaf's slot (9) and the 15th's (4) were taken: each moves on to the next free slot
  assert.deepEqual(s15.map((x) => x.s), [1, -1, 1, -1, -1, 1, -1, 1, -1, -1, 1, -1, -1, 1, -1]);
  for (let n = 1; n <= 15; n++) { const s = goldenSlots(n); assert.equal(s.length, n); assert.equal(new Set(s.map((x) => x.k)).size, n, 'no two leaves share a slot'); assert.ok(s.every((x) => x.k >= 1 && x.k <= 15 && (x.s === 1 || x.s === -1))); assert.deepEqual(s, s15.slice(0, n)); }
  for (const bad of [0, 16, -1, 2.5, '3', NaN, null, undefined, Infinity, [8]]) assert.equal(goldenSlots(bad), null);
});

test('a role is the product e_k . v: a signed permutation, an isometry, different for every slot', () => {
  const maps = new Set();
  for (let k = 1; k <= 15; k++) for (const s of [1, -1]) {
    const rm = roleMap({ k, s });
    assert.equal(new Set(rm.to).size, 16);
    for (let t = 0; t < 4; t++) {
      const v = Array.from({ length: 16 }, () => Math.floor(rnd() * 21) - 10), out = new Array(16).fill(0);
      for (let j = 0; j < 16; j++) out[rm.to[j]] = rm.sg[j] * v[j] + 0;
      assert.deepEqual(out, cd.mul(cd.sparse(16, [[k, s]]), v));
      assert.equal(cd.norm2(out), cd.norm2(v));
    }
    maps.add(rm.to.join(',') + '/' + rm.sg.join(','));
  }
  assert.equal(maps.size, 30);
});

test('pack8 and unpack8 round-trip every shape of model, byte for byte', () => {
  const shapes = [
    base(),
    base({ mode: 0, topo: 0, seam: 0, tol: 0 }),
    base({ nodes: [leaf(0, 3)] }),
    base({ nodes: [leaf(0, 6), { nodes: [leaf(3, 4), leaf(5, 2), leaf(4, 3)] }, leaf(2, 4)], packed: 1 }),
    base({ nodes: [{ nodes: [leaf(1, 2)] }, { nodes: [leaf(2, 2), leaf(3, 2)] }], packed: 0, seam: 1, tol: 65536 }),
    base({ K: 8, nodes: Array.from({ length: 8 }, (_, i) => leaf(i, 3 + i)), beta: 255 / 8, gamma: 0, coast: 1, S: 255 }),
    base({ K: 2, S: 1, coast: 0, beta: 0, nodes: [leaf(N_VIEWS - 1, 1)] }),
  ];
  for (const m of shapes) {
    const b = pack8(m);
    assert.ok(b instanceof Uint8Array);
    const leaves = m.nodes.reduce((a, v) => a + (v.nodes ? v.nodes.length : 1), 0), dsum = m.nodes.reduce((a, v) => a + (v.nodes ? v.nodes.reduce((s, l) => s + l.D, 0) : v.D), 0);
    assert.equal(b.length, HEADER8 + m.nodes.length + leaves * (7 + 16) + dsum * 16 + 4 + 11 + m.K + m.K * 16);
    assert.deepEqual([...b.subarray(0, 4)], [...MAGIC8]);
    const u = unpack8(b);
    assert.ok(u, 'unpacks');
    assert.deepEqual([...pack8(u)], [...b]);
    for (const t of TEXTS) { const x = inspect8(m, t), y = inspect8(u, t); assert.deepEqual(y.probs, x.probs); assert.equal(y.abstain, x.abstain); assert.equal(y.y2, x.y2); }
    for (const k of ['mode', 'K', 'H', 'topo', 'beta', 'gamma', 'coast', 'S', 'seam', 'packed', 'tol']) assert.equal(u[k], m[k], k);
    assert.deepEqual([...u.a], [...m.a]);
  }
  // the sizes of the shipped shapes
  assert.equal(pack8(base({ nodes: [leaf(0, 1)] })).length, 34 + 1 + 7 + 16 + 16 + 4 + 11 + 4 + 64);
});

test('the header: every byte means what it says', () => {
  const m = base({ mode: 0, K: 5, topo: 0, beta: 1.5, gamma: 0.375, coast: 0.25, S: 77, seam: 1, packed: 1, tol: 0x0102, nodes: [leaf(7, 3), leaf(8, 2)] }), b = pack8(m);
  assert.deepEqual([...b.subarray(4, 14)], [0, 5, 16, 0, 12, 3, 25, 2, 77, 3]);
  assert.deepEqual([...b.subarray(14, 18)], [2, 1, 0, 0]); // tol, little-endian
  assert.deepEqual([...b.subarray(18, 34)], [...DEFAULT_A]);
  assert.deepEqual([...pack8({ ...m, seam: 0, packed: 0 }).subarray(13, 14)], [0]);
  assert.deepEqual([...pack8({ ...m, seam: 0, packed: 1 }).subarray(13, 14)], [2]);
  assert.deepEqual([...pack8({ ...m, seam: 1, packed: 0 }).subarray(13, 14)], [1]);
  const u = unpack8(b);
  assert.equal(u.beta, 1.5); assert.equal(u.gamma, 0.375); assert.equal(u.coast, 0.25); assert.equal(u.tol, 0x0102);
});

test('pack8 refuses each bad model on its own', () => {
  const ok = (x) => assert.ok(pack8(x) !== null);
  const no = (x, why) => { assert.equal(pack8(x), null, why); assert.equal(inspect8(x, 'fix: a'), null, why); };
  no(null, 'null'); no(undefined, 'undefined'); no('m', 'string'); no({}, 'empty');
  no(base({ sed: 2 })); no(base({ sed: undefined })); no(base({ mode: 2 })); no(base({ mode: -1 })); no(base({ mode: '1' }));
  no(base({ H: 8 })); no(base({ H: 17 })); no(base({ topo: 2 })); no(base({ topo: -1 }));
  no(base({ beta: -0.125 })); no(base({ beta: 0.1 })); no(base({ beta: 32 })); ok(base({ beta: 255 / 8 })); no(base({ beta: 256 / 8 })); no(base({ beta: '1' })); no(base({ beta: NaN }));
  no(base({ gamma: -0.125 })); no(base({ gamma: 0.3 })); no(base({ gamma: 32 })); ok(base({ gamma: 255 / 8 })); no(base({ gamma: NaN }));
  no(base({ coast: -0.01 })); no(base({ coast: 1.01 })); ok(base({ coast: 1 })); ok(base({ coast: 0 })); no(base({ coast: 0.155 })); no(base({ coast: NaN })); no(base({ coast: '0.1' }));
  no(base({ S: 0 })); ok(base({ S: 1 })); ok(base({ S: 255 })); no(base({ S: 256 })); no(base({ S: 1.5 })); no(base({ S: '32' })); no(base({ S: NaN }));
  no(base({ seam: 2 })); no(base({ seam: -1 })); no(base({ seam: true })); no(base({ packed: 2 })); no(base({ packed: -1 })); no(base({ packed: false }));
  no(base({ tol: -1 })); ok(base({ tol: 0 })); ok(base({ tol: 65536 })); no(base({ tol: 65537 })); no(base({ tol: 4294967295 })); no(base({ tol: 1.5 })); no(base({ tol: '5' })); no(base({ tol: NaN }));
  no(base({ a: new Int8Array(16) })); no(base({ a: Int8Array.from([1, ...new Array(15).fill(0)]) })); no(base({ a: DEFAULT_A.slice(0, 15) })); no(base({ a: null })); no(base({ a: undefined }));
  no(base({ nodes: [] })); no(base({ nodes: null })); no(base({ nodes: 'x' })); no(base({ nodes: [leaf(0, 3), null] })); ok(base({ nodes: Array.from({ length: 255 }, () => leaf(0, 1)) })); no(base({ nodes: Array.from({ length: 256 }, () => leaf(0, 1)) }));
  no(base({ nodes: [leaf(-1, 3)] })); no(base({ nodes: [leaf(1.5, 3)] })); no(base({ nodes: [leaf(N_VIEWS, 3)] })); ok(base({ nodes: [leaf(N_VIEWS - 1, 3)] })); ok(base({ nodes: [leaf(0, 3)] }));
  no(base({ nodes: [leaf(0, 0)] })); no(base({ nodes: [leaf(0, 2.5)] })); ok(base({ nodes: [leaf(0, 1)] })); ok(base({ nodes: [leaf(0, 65535)] })); no(base({ nodes: [leaf(0, 65536, { w1: new Int8Array(0) })] }));
  no(base({ nodes: [leaf(0, 3, { s1: 0 })] })); no(base({ nodes: [leaf(0, 3, { s1: -1 })] })); no(base({ nodes: [leaf(0, 3, { s1: NaN })] })); no(base({ nodes: [leaf(0, 3, { s1: Infinity })] })); no(base({ nodes: [leaf(0, 3, { s1: '1' })] }));
  no(base({ nodes: [leaf(0, 3, { b1: new Int8Array(15) })] })); no(base({ nodes: [leaf(0, 3, { b1: new Int8Array(17) })] })); no(base({ nodes: [leaf(0, 3, { b1: null })] })); no(base({ nodes: [leaf(0, 3, { w1: new Int8Array(3 * 16 - 1) })] })); no(base({ nodes: [leaf(0, 3, { w1: new Int8Array(3 * 16 + 1) })] })); no(base({ nodes: [leaf(0, 3, { w1: null })] }));
  no(base({ nodes: [leaf(0, 3), { nodes: [] }] })); no(base({ nodes: [leaf(0, 3), { nodes: null }] })); no(base({ nodes: [leaf(0, 3), { nodes: [leaf(0, 3), null] }] })); no(base({ nodes: [leaf(0, 3), { nodes: [leaf(0, 0)] }] })); no(base({ nodes: [leaf(0, 3), { nodes: [{ nodes: [leaf(0, 3)] }] }] }));
  ok(base({ nodes: [leaf(0, 3), { nodes: Array.from({ length: 255 }, () => leaf(0, 1)) }], packed: 0 })); no(base({ nodes: [leaf(0, 3), { nodes: Array.from({ length: 256 }, () => leaf(0, 1)) }], packed: 0 }));
  ok(base({ nodes: [leaf(0, 3), { nodes: Array.from({ length: 15 }, () => leaf(0, 1)) }], packed: 1 })); no(base({ nodes: [leaf(0, 3), { nodes: Array.from({ length: 16 }, () => leaf(0, 1)) }], packed: 1 }));
  no(base({ head: null })); no(base({ head: headOf(4, { K: 5 }) })); no(base({ head: headOf(4, { D: 8 }) })); no(base({ head: headOf(4, { D: 17 }) })); no(base({ head: headOf(4, { scale: 0 }) })); no(base({ head: headOf(4, { scale: -1 }) })); no(base({ head: headOf(4, { scale: NaN }) }));
  no(base({ head: headOf(4, { bias: new Int8Array(3) }) })); no(base({ head: headOf(4, { bias: null }) })); no(base({ head: headOf(4, { w: new Int8Array(4 * 16 - 1) }) })); no(base({ head: headOf(4, { w: new Int8Array(4 * 16 + 1) }) })); no(base({ head: headOf(4, { w: null }) }));
  no(base({ K: 1, head: headOf(1) })); ok(base({ K: 2, head: headOf(2) })); ok(base({ K: 255, head: headOf(255) })); no(base({ K: 256, head: headOf(256) }));
  ok(base());
});

test('unpack8 refuses each bad byte string on its own and never throws', () => {
  const m = base({ nodes: [leaf(0, 3), { nodes: [leaf(1, 2), leaf(2, 2)] }], packed: 1 }), b = pack8(m), at = (i, v) => { const c = b.slice(); c[i] = v; return c; };
  const lenAt = b.length - 4 - (11 + 4 + 4 * 16); // the head's length field; the head's own bytes follow it
  assert.ok(unpack8(b));
  for (let i = 0; i < 4; i++) assert.equal(unpack8(at(i, b[i] ^ 1)), null, 'magic ' + i);
  for (const bad of [null, undefined, 'x', [], {}, 7, new Uint16Array(40)]) assert.equal(unpack8(bad), null);
  assert.equal(unpack8(new Uint8Array(0)), null); assert.equal(unpack8(Uint8Array.from(MAGIC8)), null);
  for (let n = 0; n < b.length; n++) assert.equal(unpack8(b.subarray(0, n)), null, 'truncated at ' + n);
  assert.equal(unpack8(Uint8Array.from([...b, 0])), null);
  assert.equal(unpack8(at(4, 2)), null); // mode
  assert.equal(unpack8(at(5, 3)), null); // K: the head says 4
  assert.equal(unpack8(at(6, 8)), null); // H
  assert.equal(unpack8(at(7, 2)), null); // topo
  assert.ok(unpack8(at(8, 255))); assert.equal(unpack8(at(8, 255)).beta, 255 / 8); // beta: any eighth up to 255/8
  assert.equal(unpack8(at(10, 101)), null); // coast 1.01
  assert.ok(unpack8(at(10, 100))); assert.equal(unpack8(at(10, 100)).coast, 1);
  assert.equal(unpack8(at(11, 0)), null); // no vertices
  assert.equal(unpack8(at(11, 3)), null); // a vertex too many: the bytes no longer add up
  assert.equal(unpack8(at(12, 0)), null); // S
  assert.ok(unpack8(at(12, 1))); assert.ok(unpack8(at(12, 255)));
  assert.equal(unpack8(at(13, 32)), null); assert.equal(unpack8(at(13, 33)), null); assert.equal(unpack8(at(13, 255)), null); // flags past the five bits
  assert.equal(unpack8(at(13, 16)), null); assert.equal(unpack8(at(13, 8)), null); // the doubt flag with no doubt head behind it; the coded flag on a body that is not a LIGHT stream
  for (const f of [0, 1, 2, 3, 4, 5, 6, 7]) { const u = unpack8(at(13, f)); assert.equal(u.seam, f & 1); assert.equal(u.packed, (f >> 1) & 1); assert.equal(u.lift, f >> 2); assert.equal(u.coded, 0); assert.equal(u.doubt, null); } // lift (bit 2) on three vertices is a valid model
  const zeroA = b.slice(); zeroA.fill(0, 18, 34); assert.equal(unpack8(zeroA), null); // the reader is the zero vector
  const unit = b.slice(); unit.fill(0, 18, 34); unit[18] = 1; assert.equal(unpack8(unit), null); // the reader is the unit 1
  const ra = b.slice(); ra[19] = 2; ra[28] = 2; assert.equal(unpack8(ra).a[1], 2); // 2 (e1 + e10) is a zero-divisor too
  const rb = b.slice(); rb[19] = 2; assert.equal(unpack8(rb), null); // 2 e1 + e10 is not
  assert.equal(unpack8(Uint8Array.from([...b.subarray(0, lenAt), 0xff, 0xff, 0xff, 0xff, ...b.subarray(lenAt + 4)])), null); // a head length past the end
  const hm = (i, v) => { const c = b.slice(); c[lenAt + 4 + i] = v; return c; };
  assert.equal(unpack8(hm(0, 0x47)), null); // the head's magic
  assert.equal(unpack8(hm(4, 5)), null); // the head's K
  assert.equal(unpack8(hm(5, 8)), null); // the head's D
  const hs = b.slice(); new DataView(hs.buffer).setFloat32(lenAt + 4 + 7, 0, true); assert.equal(unpack8(hs), null); // a head scale of 0
  const ls = b.slice(); new DataView(ls.buffer).setFloat32(HEADER8 + 1 + 1 + 2, 0, true); assert.equal(unpack8(ls), null); // a leaf scale of 0
  const lv = b.slice(); lv[HEADER8 + 1] = N_VIEWS; assert.equal(unpack8(lv), null); // a view past the last
  const dd = b.slice(); new DataView(dd.buffer).setUint16(HEADER8 + 2, 0, true); assert.equal(unpack8(dd), null); // D = 0
  const q16 = b.slice(); q16[HEADER8 + 1 + 7 + 16 + 3 * 16] = 16; assert.equal(unpack8(q16), null); // a sub-cube that claims 16 leaves: the bytes no longer add up
  const q0 = b.slice(); q0[HEADER8 + 1 + 7 + 16 + 3 * 16] = 0; assert.equal(unpack8(q0), null); // ... or none: it reads as a leaf
  // garbage never throws
  // (the coded flag is masked out of the fuzz: a LIGHT stream of garbage that claims a long body is decoded for as long as it claims, so the coded cases have their own test with a short claim)
  for (let t = 0; t < 300; t++) { const g = Uint8Array.from({ length: Math.floor(rnd() * 600) }, () => Math.floor(rnd() * 256)); if (t % 2 && g.length >= 14) { g.set(MAGIC8, 0); g[13] &= 0xf7; } assert.doesNotThrow(() => unpack8(g)); }
  for (let t = 0; t < 200; t++) { const c = b.slice(); c[Math.floor(rnd() * c.length)] = Math.floor(rnd() * 256); c[13] &= 0xf7; assert.doesNotThrow(() => { const u = unpack8(c); if (u) inspect8(u, TEXTS[0]); }); }
});

test('inspect8 equals the independent reference on random models: MEAN and GEP, both topologies, packed or not, sub-cubes, the seam on and off', () => {
  let trial = 0;
  const shapes = [
    [0, 8, 0, 0, 0, 0, 0, 0], [0, 3], [0, 3, 0, 2], [0, 0, 8], [8, 0, 0, 0, 0, 0, 0, 0], [1], [0, 5, 0, 0, 0, 0, 0, 0], [0, 2, 0, 0, 3, 0, 0, 0],
  ];
  for (const [mode, topo] of [[1, 1], [1, 0], [0, 1], [0, 0]]) for (const shape of shapes) for (const packed of [0, 1]) {
    trial++;
    const K = 2 + Math.floor(rnd() * 7), sub = (n) => ({ nodes: Array.from({ length: n }, () => leaf(Math.floor(rnd() * N_VIEWS), 2 + Math.floor(rnd() * 12))) });
    const nodes = shape.map((S) => (S === 0 ? leaf(Math.floor(rnd() * N_VIEWS), 2 + Math.floor(rnd() * 12)) : sub(S)));
    const m = base({ mode, topo, packed, K, nodes, beta: Math.floor(rnd() * 30) / 8, gamma: Math.floor(rnd() * 30) / 8, coast: Math.floor(rnd() * 30) / 100, S: 1 + Math.floor(rnd() * 60), seam: trial % 2, tol: Math.floor(rnd() * 65537), head: headOf(K) });
    const u = unpack8(pack8(m));
    assert.ok(u);
    for (const t of TEXTS) {
      const r = inspect8(u, t), e = ref(m, t);
      close(r.probs, e.probs, 1e-9);
      assert.equal(r.top, e.top); assert.equal(r.y2, e.y2); assert.deepEqual(r.X, e.X); assert.equal(r.abstain, e.abstain);
      assert.ok(Math.abs(r.shadow2 - e.shadow2) < 1e-9 * (1 + e.shadow2)); assert.ok(Math.abs(r.lit2 - e.lit2) < 1e-9 * (1 + e.lit2));
      assert.ok(Math.abs(r.p - r.probs[r.top]) < 1e-15);
      assert.ok(Math.abs(r.probs.reduce((a, c) => a + c, 0) - 1) < 1e-12);
      const second = Math.max(...r.probs.filter((_, k) => k !== r.top));
      assert.equal(r.margin, r.probs[r.top] - second);
      const pr = predict8(u, t);
      if (r.abstain) assert.equal(pr, null); else { assert.deepEqual(pr.probs, r.probs); assert.equal(pr.top, r.top); assert.equal(pr.p, r.p); assert.equal(pr.margin, r.margin); }
    }
  }
  assert.ok(trial >= 60);
});

test('packing changes the answer of a sub-cube and nothing else: the same model with packed 0 and 1', () => {
  const nodes = [leaf(0, 6), { nodes: [leaf(1, 5), leaf(2, 5), leaf(3, 5), leaf(4, 5)] }, leaf(5, 4)], K = 4, head = headOf(K);
  const a = base({ nodes, packed: 0, head, seam: 0 }), b = base({ nodes, packed: 1, head, seam: 0 });
  let differ = 0;
  for (const t of TEXTS) { const x = inspect8(a, t), y = inspect8(b, t); if (JSON.stringify(x.X) !== JSON.stringify(y.X)) differ++; }
  assert.ok(differ >= 2);
  // a model with no sub-cube is the same either way
  const flat = [leaf(0, 6), leaf(1, 5)], c = base({ nodes: flat, packed: 0, head, seam: 0 }), d = base({ nodes: flat, packed: 1, head, seam: 0 });
  for (const t of TEXTS) assert.deepEqual(inspect8(c, t), inspect8(d, t));
  // a sub-cube of ONE leaf is that leaf under its role
  const one = { nodes: [leaf(1, 5)] }, e = base({ nodes: [one], packed: 1, head, seam: 0, mode: 0 }), rm = roleMap(goldenSlots(1)[0]);
  const x = inspect8(e, TEXTS[0]).X, bare = inspect8(base({ nodes: [one.nodes[0]], packed: 1, head, seam: 0, mode: 0 }), TEXTS[0]).X, back = new Array(16).fill(0);
  for (let j = 0; j < 16; j++) back[rm.to[j]] = rm.sg[j] * bare[j];
  assert.deepEqual(x, back.map((v) => v + 0));
});

// a model whose state does not depend on the text: one vertex, MEAN, weights zero, so x = b1 * s1; with s1 = 1/S the state X is b1 itself
function fixed(X, o = {}) {
  const S = 4, b1 = Int8Array.from(X);
  return base({ mode: 0, topo: 0, S, nodes: [{ view: 0, D: 1, s1: 1 / S, b1, w1: rz(16) }], head: headOf(4, { scale: 0.25, bias: Int8Array.from([1, 2, 3, 4]), w: Int8Array.from({ length: 64 }, (_, i) => (i % 5) - 2) }), ...o });
}
const vec = (terms) => cd.sparse(16, terms);

test('the seam: a state in the annihilator of a is refused, one outside it is not, and the boundary is an exact integer comparison of the lit share', () => {
  const inAnn = vec([[4, -3], [15, 3]]), r0 = inspect8(fixed(inAnn, { tol: 0 }), 'x');
  assert.deepEqual(r0.X, inAnn); assert.equal(r0.y2, 0); assert.equal(r0.abstain, true);
  assert.equal(r0.lit2, 0); assert.equal(r0.shadow2, 18 / 16);
  assert.equal(predict8(fixed(inAnn, { tol: 0 }), 'x'), null);
  assert.equal(inspect8(fixed(inAnn, { tol: 0, seam: 0 }), 'x').abstain, false); // the seam off: never refuses
  assert.ok(predict8(fixed(inAnn, { tol: 0, seam: 0 }), 'x') !== null);
  const out = vec([[0, 5]]); // a . (5 e0) = 5 a, |5a|^2 = 50; all of it lit
  assert.equal(inspect8(fixed(out, { tol: 0 }), 'x').y2, 50);
  assert.equal(inspect8(fixed(out, { tol: 0 }), 'x').abstain, false);
  assert.equal(inspect8(fixed(out, { tol: 65535 }), 'x').abstain, false);
  assert.equal(inspect8(fixed(out, { tol: 65536 }), 'x').abstain, true); // a lit share of 1 is within tolerance 1
  assert.equal(inspect8(fixed(out, { tol: 0 }), 'x').lit2, 25 / 16); assert.equal(inspect8(fixed(out, { tol: 0 }), 'x').shadow2, 0);
  // a lit share of exactly 2/3: refused from tol >= 65536 * 2/3 = 43690.67, that is 43691
  const twoThirds = vec([[0, 2], [4, -1], [15, 1]]); // |lit|^2 = 4, |shadow|^2 = 2
  assert.equal(inspect8(fixed(twoThirds, { tol: 43690 }), 'x').abstain, false);
  assert.equal(inspect8(fixed(twoThirds, { tol: 43691 }), 'x').abstain, true);
  // and 1/9: refused from 65536 / 9 = 7281.78, that is 7282
  const ninth = vec([[0, 1], [4, -2], [15, 2]]); // |lit|^2 = 1, |shadow|^2 = 8
  assert.equal(inspect8(fixed(ninth, { tol: 7281 }), 'x').abstain, false);
  assert.equal(inspect8(fixed(ninth, { tol: 7282 }), 'x').abstain, true);
  // a state with a . X = 0 but not in the annihilator cannot exist: lit = 0 <=> a . X = 0; a mixed state's parts add up to the whole
  const mix = vec([[0, 2], [4, -3], [15, 3], [9, 1]]), r = inspect8(fixed(mix), 'x');
  assert.ok(Math.abs(r.lit2 + r.shadow2 - cd.norm2(mix) / 16) < 1e-12);
  assert.ok(Math.abs(r.shadow2 - 18 / 16) < 1e-12);
  // the all-zero state has nothing to say: refused at every tolerance
  assert.equal(inspect8(fixed(vec([]), { tol: 0 }), 'x').abstain, true);
  assert.equal(inspect8(fixed(vec([]), { tol: 0, seam: 0 }), 'x').abstain, false);
  const o = inspect8(fixed(out, { tol: 0 }), 'x');
  assert.ok(Array.isArray(o.probs) && o.probs.length === 4);
});

test('the reader decides what the head sees: moving the state inside the annihilator changes nothing, and a . X sets the answer', () => {
  const a = fixed(vec([[0, 4], [5, 2]]), { tol: 0 }), b = fixed(vec([[0, 4], [5, 2], [4, -6], [15, 6]]), { tol: 0 });
  assert.deepEqual(inspect8(a, 'x').probs, inspect8(b, 'x').probs); // the shadow is invisible to a
  assert.notEqual(inspect8(a, 'x').shadow2, inspect8(b, 'x').shadow2);
  assert.equal(inspect8(a, 'x').y2, inspect8(b, 'x').y2);
  assert.notEqual(inspect8(fixed(vec([[0, 4], [5, 2]])), 'x').y2, inspect8(fixed(vec([[0, 1], [5, 2]])), 'x').y2);
});

test('the state is quantized to the integer sedenion and clipped at the limit of the tower', () => {
  const m = fixed(vec([]), { S: 10, nodes: [{ view: 0, D: 1, s1: 1, b1: Int8Array.from([5, -5, 4, 6, -4, -6, 15, 0, 0, 0, 0, 0, 0, 0, 0, 0]), w1: rz(16) }] });
  assert.deepEqual(inspect8(m, 'x').X.slice(0, 7), [50, -50, 40, 60, -40, -60, 150]);
  const half = fixed(vec([]), { S: 1, nodes: [{ view: 0, D: 1, s1: 0.5, b1: Int8Array.from([1, -1, 3, -3, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), w1: rz(16) }] });
  assert.deepEqual(inspect8(half, 'x').X.slice(0, 5), [1, 0, 2, -1, 3]); // Math.round: .5 rounds up, -.5 rounds to 0 (never -0)
  assert.ok(inspect8(half, 'x').X.every((v) => !Object.is(v, -0)));
  const big = fixed(vec([]), { S: 255, nodes: [{ view: 0, D: 1, s1: 1e30, b1: Int8Array.from([127, -127, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), w1: rz(16) }] });
  const r = inspect8(big, 'x');
  assert.equal(r.X[0], cd.LIM); assert.equal(r.X[1], -cd.LIM); assert.equal(r.X[2], 0);
  assert.ok(Number.isFinite(r.y2) && Number.isFinite(r.lit2));
});

test('GEP and MEAN differ on a steep entropy surface and agree on a flat one', () => {
  const nodes = Array.from({ length: 8 }, (_, i) => leaf(i, 6)), head = headOf(4);
  let moved = 0;
  for (const t of TEXTS) {
    const g = inspect8(base({ mode: 1, topo: 1, coast: 0, beta: 4, gamma: 2, nodes, head, seam: 0 }), t), mn = inspect8(base({ mode: 0, topo: 1, nodes, head, seam: 0 }), t);
    if (JSON.stringify(g.X) !== JSON.stringify(mn.X)) moved++;
    const flat = inspect8(base({ mode: 1, topo: 1, coast: 1, nodes, head, seam: 0 }), t);
    assert.deepEqual(flat.X, mn.X); // the surface never reaches the coasting threshold 1: the plain mean
  }
  assert.ok(moved >= 2);
});

test('predict8 and inspect8 answer null for anything that is not a model and a string', () => {
  const m = base();
  for (const t of [null, undefined, 7, {}, [], ['fix: a'], true]) { assert.equal(inspect8(m, t), null); assert.equal(predict8(m, t), null); }
  for (const bad of [null, undefined, 'm', {}, base({ sed: 0 })]) { assert.equal(inspect8(bad, 'fix: a'), null); assert.equal(predict8(bad, 'fix: a'), null); }
  assert.ok(inspect8(m, '') !== null);
  assert.ok(inspect8(m, 'x'.repeat(100000)) !== null); // one absurd word: only the first MAXTEXT characters are read
  assert.deepEqual(inspect8(m, 'x'.repeat(100000)), inspect8(m, 'x'.repeat(MAXTEXT)));
  assert.notDeepEqual(inspect8(m, 'fix: a'.repeat(5000)).X, inspect8(m, 'fix: a'.repeat(5001)).X === undefined ? [] : [0]);
  const long = 'feat: alpha beta '.repeat(2000), cut = long.slice(0, MAXTEXT);
  assert.deepEqual(inspect8(m, long), inspect8(m, cut)); assert.notDeepEqual(inspect8(m, long.slice(0, MAXTEXT + 5000)).probs.length, 0);
});

test('GEP at the exact edge of its coasting threshold, and entropies that are exact zeros: a one-hot vertex and a uniform one', () => {
  // two vertices on a flat head: the first has a . x = 0 (the reader sees nothing: the head's bias alone, equal biases, a uniform answer, entropy exactly 1), the second a huge lit state (a one-hot answer: probabilities exactly 1 and 0, entropy 0)
  const S = 4, uni = new Int8Array(16), hot = new Int8Array(16); uni[4] = -3; uni[15] = 3; hot[0] = 100;
  const head = { K: 2, D: 16, scale: 1000, bias: new Int8Array(2), w: Int8Array.from({ length: 32 }, (_, i) => (i < 16 ? 100 : -100)) };
  const mk = (o = {}) => base({ mode: 1, topo: 0, K: 2, S, beta: 4, gamma: 2, coast: 1, seam: 0, nodes: [{ view: 0, D: 1, s1: 1 / S, b1: uni, w1: rz(16) }, { view: 0, D: 1, s1: 1 / S, b1: hot, w1: rz(16) }], head, ...o });
  const g = inspect8(mk(), 'x'), mean = inspect8(mk({ mode: 0 }), 'x'), e = ref(mk(), 'x');
  assert.ok(g.probs.every(Number.isFinite)); assert.ok(g.X.every(Number.isFinite));
  assert.deepEqual(g.X, e.X); // the surface is exactly as steep as the threshold, 1 against 1: the centre intervenes, the one-hot vertex counts for e^4 more
  assert.notDeepEqual(g.X, mean.X);
  assert.deepEqual(inspect8(mk({ coast: 0.99 }), 'x').X, g.X); // just under: it intervenes too
  assert.deepEqual(inspect8(mk({ beta: 0, gamma: 0 }), 'x').X, mean.X); // equal weights whatever the surface does
});

// ======================================================= ROUND 12: the leaf dimension, the lift, the coded body, the doubt head =======================================================
const lv = (n, h) => Array.from({ length: n }, (_, i) => leaf(i % N_VIEWS, 2 + ((i * 3) % 9), { h }));
const mh = (h, o = {}) => base({ h, nodes: lv(3, h), ...o });
const DOUBT = (K = 4, o = {}) => ({ b: Math.fround(-0.5), w: Float32Array.from([1.5, -2, 0.25, 3, -1, 4, 0.125, -3, 2].map(Math.fround)), c: Float32Array.from({ length: K }, (_, k) => Math.fround(0.25 * (k - 1.5))), ...o });

test('a leaf of h numbers a bucket: the file shrinks with h, the header says h, the state is the first h coordinates, and the answer equals the reference', () => {
  for (const h of [1, 2, 4, 7, 8, 15, 16]) {
    const m = base({ h, nodes: [leaf(0, 6, { h }), { nodes: [leaf(1, 3, { h }), leaf(2, 2, { h })] }], seam: 1, tol: 100, packed: 0, mode: 0, topo: 0 }), b = pack8(m);
    assert.ok(b);
    assert.equal(b.length, HEADER8 + 2 + 3 * (7 + h) + (6 + 3 + 2) * h + 4 + 11 + m.K + m.K * 16);
    assert.equal(b[6], h);
    const u = unpack8(b);
    assert.ok(u); assert.equal(u.h, h); assert.deepEqual([...pack8(u)], [...b]);
    for (const t of TEXTS) {
      const r = inspect8(u, t), e = ref(m, t);
      assert.ok(r.X.slice(h).every((v) => v === 0), 'no role, no lift: the coordinates past h stay zero');
      assert.deepEqual(r.X, e.X); close(r.probs, e.probs, 1e-9); assert.equal(r.abstain, e.abstain); assert.equal(r.y2, e.y2);
    }
  }
  // a round-11 file (no h of its own) is a sixteen-number model: the same bytes, the same answers
  const old = base(); assert.equal(old.h, undefined); const ub = pack8(old); assert.equal(ub[6], 16); assert.equal(unpack8(ub).h, 16);
  for (const t of TEXTS) assert.deepEqual(inspect8(old, t), inspect8(unpack8(ub), t));
});

test('the leaf dimension is refused where it is not an integer from 1 to 16 or does not match the leaves', () => {
  const no = (x) => { assert.equal(pack8(x), null); assert.equal(inspect8(x, 'fix: a'), null); };
  no(mh(8, { h: 0 })); no(mh(8, { h: 17 })); no(mh(8, { h: 8.5 })); no(mh(8, { h: '8' })); no(mh(8, { h: NaN })); no(mh(8, { h: null }));
  no(mh(8, { h: 4 })); // the leaves hold 8 numbers, the model says 4
  no(base({ h: 8 })); // the model says 8, the leaves hold 16
  no(base({ h: 0, nodes: [leaf(0, 3, { h: 0 })] })); no(base({ h: 17, nodes: [leaf(0, 3, { h: 17 })] })); no(base({ h: -1, nodes: [leaf(0, 3, { h: 0 })] })); // the bounds hold even when the leaves are built to match
  no(mh(8, { nodes: [leaf(0, 3, { h: 8 }), leaf(1, 3, { h: 16 })] })); // a leaf of the wrong width among the right ones
  no(mh(8, { nodes: [leaf(0, 3, { h: 8, b1: rv(7) })] })); no(mh(8, { nodes: [leaf(0, 3, { h: 8, w1: rv(3 * 8 - 1) })] })); no(mh(8, { nodes: [leaf(0, 3, { h: 8, w1: rv(3 * 8 + 1) })] }));
  assert.ok(pack8(mh(1)) !== null); assert.ok(pack8(mh(16)) !== null);
  const b = pack8(mh(8));
  for (const bad of [0, 7, 9, 16, 17, 255]) { const c = b.slice(); c[6] = bad; assert.equal(unpack8(c), null, 'h byte ' + bad); }
});

test('the lift: every vertex of the top cube takes its golden role, the answer equals the reference, and one vertex is its leaf under e_k', () => {
  for (const h of [4, 8, 16]) for (const [mode, topo] of [[1, 1], [0, 0], [1, 0]]) for (const nv of [1, 3, 8, 15]) {
    const m = base({ h, lift: 1, mode, topo, nodes: lv(nv, h), packed: 0, seam: 1, tol: 20000, K: 5, head: headOf(5) }), u = unpack8(pack8(m));
    assert.ok(u); assert.equal(u.lift, 1);
    for (const t of TEXTS) { const r = inspect8(u, t), e = ref(m, t); assert.deepEqual(r.X, e.X); close(r.probs, e.probs, 1e-9); assert.equal(r.abstain, e.abstain); assert.equal(r.y2, e.y2); }
  }
  // sub-cubes under packed roles, then the vertex under its own
  const sub = base({ h: 8, lift: 1, packed: 1, nodes: [leaf(0, 4, { h: 8 }), { nodes: [leaf(1, 3, { h: 8 }), leaf(2, 3, { h: 8 }), leaf(3, 2, { h: 8 })] }, leaf(4, 2, { h: 8 })], head: headOf(4) });
  for (const t of TEXTS) { const r = inspect8(sub, t), e = ref(sub, t); assert.deepEqual(r.X, e.X); close(r.probs, e.probs, 1e-9); }
  // one vertex: the lift moves its state by e_k alone. b1 = X (s1 = 1/S, no weights), so the state is exact
  const S = 4, b1 = Int8Array.from([3, -2, 5, 1, 0, 0, 0, 0]), one = (lift) => base({ h: 8, lift, mode: 0, topo: 0, S, seam: 0, nodes: [{ view: 0, D: 1, s1: 1 / S, b1, w1: rz(8) }] }), rm = roleMap(goldenSlots(1)[0]);
  const plain = inspect8(one(0), 'x').X, lifted = inspect8(one(1), 'x').X, expect = new Array(16).fill(0);
  for (let j = 0; j < 16; j++) expect[rm.to[j]] = rm.sg[j] * plain[j];
  assert.deepEqual(lifted, expect.map((v) => v + 0)); assert.notDeepEqual(lifted, plain);
  assert.deepEqual(plain.slice(0, 8), [3, -2, 5, 1, 0, 0, 0, 0]); assert.ok(plain.slice(8).every((v) => v === 0));
  // the lift is an isometry of each vertex: the norm of one vertex's state does not change
  assert.equal(cd.norm2(lifted), cd.norm2(plain));
  // with several vertices the lift changes the state; with the lift off nothing moves
  let differ = 0; const nodes = lv(8, 8), a = base({ h: 8, lift: 0, nodes, head: headOf(4), seam: 0 }), c = base({ h: 8, lift: 1, nodes, head: a.head, seam: 0 });
  for (const t of TEXTS) if (JSON.stringify(inspect8(a, t).X) !== JSON.stringify(inspect8(c, t).X)) differ++;
  assert.ok(differ >= 3);
  // at most fifteen vertices (fifteen slots); sixteen or more are refused under the lift and fine without it
  assert.ok(pack8(base({ lift: 1, nodes: lv(15, 16) })) !== null); assert.equal(pack8(base({ lift: 1, nodes: lv(16, 16) })), null); assert.equal(inspect8(base({ lift: 1, nodes: lv(16, 16) }), 'x'), null);
  assert.ok(pack8(base({ lift: 0, nodes: lv(16, 16) })) !== null);
  for (const bad of [2, -1, true, '1', 0.5, null]) assert.equal(pack8(base({ lift: bad })), null, 'lift ' + String(bad));
  assert.equal(pack8(base({ lift: undefined })) !== null, true); // absent = off
  const b = pack8(base({ lift: 1, seam: 1, packed: 1 })); assert.equal(b[13], 7); assert.equal(pack8(base({ lift: 1, seam: 0, packed: 0 }))[13], 4); assert.equal(unpack8(b).lift, 1);
});

test('the coded body: LIGHT stores the model byte for byte, the header says so, the answers do not move, and a damaged stream is refused', () => {
  const grid = (h, D) => Int8Array.from({ length: D * h }, () => 16 * (Math.floor(rnd() * 5) - 2)); // a coarse grid: five levels
  const shapes = [
    base({ coded: 1, nodes: [leaf(0, 40, { w1: grid(16, 40) }), leaf(1, 30, { w1: grid(16, 30) })] }),
    mh(8, { coded: 1, lift: 1, nodes: [leaf(0, 40, { h: 8, w1: grid(8, 40) }), { nodes: [leaf(1, 20, { h: 8, w1: grid(8, 20) }), leaf(2, 20, { h: 8, w1: grid(8, 20) })] }, leaf(3, 10, { h: 8, w1: grid(8, 10) })], packed: 1, doubt: DOUBT() }),
    base({ coded: 1, nodes: [leaf(0, 3)], doubt: DOUBT(), seam: 0, tol: 0 }),
  ];
  for (const m of shapes) {
    const coded = pack8(m), raw = pack8({ ...m, coded: 0 });
    assert.ok(coded && raw);
    assert.deepEqual([...coded.subarray(0, 13)], [...raw.subarray(0, 13)]); assert.equal(coded[13], raw[13] | 8); assert.deepEqual([...coded.subarray(14, HEADER8)], [...raw.subarray(14, HEADER8)]);
    const body = light.decode(coded.subarray(HEADER8), null);
    assert.ok(body.ok); assert.deepEqual([...body.bytes], [...raw.subarray(HEADER8)]); // the stream IS the body
    const u = unpack8(coded), v = unpack8(raw);
    assert.ok(u && v); assert.equal(u.coded, 1); assert.equal(v.coded, 0);
    assert.deepEqual([...pack8(u)], [...coded]); // and back, byte for byte
    eq({ ...u, coded: 0 }, v);
    for (const t of TEXTS) { assert.deepEqual(inspect8(u, t), inspect8(v, t)); }
  }
  assert.ok(pack8(shapes[0]).length < 0.55 * pack8({ ...shapes[0], coded: 0 }).length); // a five-level grid costs a fraction of its int8 bytes
  const m = shapes[1], b = pack8(m);
  // every byte of the stream matters, every cut and every extension is refused, and nothing throws
  for (let i = HEADER8; i < b.length; i += Math.max(1, Math.floor(b.length / 40))) { const c = b.slice(); c[i] ^= 0x55; assert.equal(unpack8(c), null, 'flipped ' + i); }
  for (const n of [HEADER8, HEADER8 + 1, HEADER8 + 4, HEADER8 + 12, b.length - 5, b.length - 1]) assert.equal(unpack8(b.subarray(0, n)), null, 'cut at ' + n);
  assert.equal(unpack8(Uint8Array.from([...b, 0])), null); assert.equal(unpack8(Uint8Array.from([...b, 1, 2, 3])), null); // a stream is canonical: nothing may follow it
  // a stream that claims a longer body than a model can have is refused before it is decoded
  const big = (n) => { const v = []; for (let x = n; ; ) { const q = x % 128; x = Math.floor(x / 128); if (x === 0) { v.push(q); break; } v.push(q | 128); } return v; };
  const claim = (n) => Uint8Array.from([...b.subarray(0, HEADER8), ...big(n), 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(unpack8(claim(BODYMAX + 1)), null); assert.equal(unpack8(claim(2 ** 31)), null); assert.equal(unpack8(claim(5)), null); // 5 bytes of body is no model, and is quickly refused
  assert.equal(BODYMAX, 1 << 20);
  // the coded flag on an uncoded body, and the converse
  const raw = pack8({ ...m, coded: 0 }), flip = raw.slice(); flip[13] |= 8; assert.equal(unpack8(flip), null);
  const unflag = b.slice(); unflag[13] &= 0xf7; assert.equal(unpack8(unflag), null);
  assert.equal(unpack8(Uint8Array.from([...MAGIC8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 8, 0, 0, 0, 0, ...new Array(16).fill(0)])), null);
  for (const bad of [2, -1, true, '1', 0.5, null]) assert.equal(pack8(base({ coded: bad })), null, 'coded ' + String(bad));
  assert.equal(pack8(base({ coded: undefined })) !== null, true);
});

test('the doubt head: stored as nine float32 and a bias, read from nine statistics of the forward pass, and the statistics equal the reference', () => {
  const m0 = mh(8, { lift: 1, doubt: DOUBT(5), nodes: lv(8, 8), seam: 1, tol: 30000, K: 5, head: headOf(5) }), b = pack8(m0);
  assert.ok(b); assert.equal(b[13] & 16, 16); assert.equal(DOUBT_N, 9);
  assert.equal(b.length, pack8({ ...m0, doubt: null }).length + 1 + 4 + 4 * 9 + 4 * 5);
  const u = unpack8(b);
  assert.ok(u); assert.equal(u.doubt.b, m0.doubt.b); assert.deepEqual([...u.doubt.w], [...m0.doubt.w]); assert.deepEqual([...u.doubt.c], [...m0.doubt.c]); assert.deepEqual([...pack8(u)], [...b]);
  assert.equal(unpack8(pack8({ ...m0, doubt: null })).doubt, null);
  for (const t of TEXTS) {
    const r = inspect8(u, t), e = ref(m0, t);
    assert.equal(r.feats.length, 9); close(r.feats, e.feats, 1e-9);
    assert.ok(Math.abs(r.doubt - e.doubt) < 1e-9 * (1 + Math.abs(e.doubt)));
    assert.ok(Math.abs(r.doubt - (m0.doubt.b + m0.doubt.c[r.top] + r.feats.reduce((s, f, j) => s + m0.doubt.w[j] * f, 0))) < 1e-9);
    assert.deepEqual(r.probs, inspect8({ ...u, doubt: null }, t).probs); // the head ranks; it changes no answer
    assert.equal(predict8(u, t) === null, r.abstain);
  }
  // no head: no statistics, no doubt; asked for, the statistics come and the doubt stays null
  const bare = { ...m0, doubt: null };
  assert.equal(inspect8(bare, TEXTS[0]).feats, null); assert.equal(inspect8(bare, TEXTS[0]).doubt, null);
  assert.equal(inspect8(bare, TEXTS[0], {}).feats, null); assert.equal(inspect8(bare, TEXTS[0], { feats: false }).feats, null); assert.equal(inspect8(bare, TEXTS[0], { feats: 1 }).feats, null);
  const asked = inspect8(bare, TEXTS[0], { feats: true }); assert.equal(asked.feats.length, 9); assert.equal(asked.doubt, null);
  close(asked.feats, ref(bare, TEXTS[0], { feats: true }).feats, 1e-9);
  assert.equal(ref(bare, TEXTS[0]).feats, null); assert.equal(ref(bare, TEXTS[0]).doubt, null);
  // the refusals
  const no = (d) => { assert.equal(pack8({ ...m0, doubt: d }), null); assert.equal(inspect8({ ...m0, doubt: d }, 'x'), null); };
  const W9 = DOUBT().w, C5 = DOUBT(5).c;
  no({ b: 0, w: W9, c: C5.slice(1) }); no({ b: 0, w: W9, c: [...C5, 0] }); no({ b: 0, w: W9, c: [0.1, 0, 0, 0, 0] }); no({ b: 0, w: W9, c: [0, 0, NaN, 0, 0] }); no({ b: 0, w: W9, c: [0, Infinity, 0, 0, 0] }); no({ b: 0, w: W9, c: ['0', 0, 0, 0, 0] }); no({ b: 0, w: W9, c: null }); no({ b: 0, w: W9 }); // the class biases: one for each of the K classes, each a float32
  no({ b: 0, w: [1, 2, 3, 4, 5, 6, 7, 8], c: C5 }); no({ b: 0, w: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], c: C5 }); no({ b: 0, w: [1, 2, 3, 4, 5, 6, 7], c: C5 }); no({ b: NaN, w: W9, c: C5 }); no({ b: Infinity, w: W9, c: C5 }); no({ b: 0.1, w: W9, c: C5 }); no({ b: '1', w: W9, c: C5 });
  no({ b: 0, w: [1, 2, 3, NaN, 5, 6, 7, 8, 9], c: C5 }); no({ b: 0, w: [1, 2, 3, -Infinity, 5, 6, 7, 8, 9], c: C5 }); no({ b: 0, w: [1, 2, 3, 0.3, 5, 6, 7, 8, 9], c: C5 }); no({ b: 0, w: [1, 2, 3, '4', 5, 6, 7, 8, 9], c: C5 }); no({ b: 0, w: null, c: C5 }); no({ w: W9, c: C5 }); no({ b: 0, c: C5 }); no(5); no('d');
  assert.ok(pack8({ ...m0, doubt: { b: 0, w: [0, 0, 0, 0, 0, 0, 0, 0, 0], c: [0, 0, 0, 0, 0] } }) !== null); assert.ok(pack8({ ...m0, doubt: { b: -3.5, w: [1e-3, 2, 0.5, 0.25, 8, 16, 0.0625, 1, 2].map(Math.fround), c: [1, -1, 0.5, 0, 2] } }) !== null);
  assert.ok(pack8({ ...m0, doubt: undefined }) !== null); assert.ok(pack8({ ...m0, doubt: null }) !== null);
  // the stored count: nine or nothing; a cut head is refused
  const nAt = b.length - 1 - 4 - 36 - 4 * 5; assert.equal(b[nAt], 9);
  for (const n of [0, 6, 7, 8, 10, 255]) { const c = b.slice(); c[nAt] = n; assert.equal(unpack8(c), null, 'n ' + n); }
  assert.equal(unpack8(b.subarray(0, b.length - 1)), null); assert.equal(unpack8(b.subarray(0, nAt)), null); assert.equal(unpack8(Uint8Array.from([...b, 0])), null);
  const nan = b.slice(); new DataView(nan.buffer).setFloat32(nAt + 1, NaN, true); assert.equal(unpack8(nan), null);
  const nan2 = b.slice(); new DataView(nan2.buffer).setFloat32(nAt + 5 + 8, Infinity, true); assert.equal(unpack8(nan2), null);
  const nan3 = b.slice(); new DataView(nan3.buffer).setFloat32(nAt + 5 + 36 + 4, NaN, true); assert.equal(unpack8(nan3), null); // a class bias that is not a number
  assert.equal(unpack8(Uint8Array.from([...b.subarray(0, 13), 16, ...b.subarray(14, nAt)])) , null); // the flag with the head cut off
  const noflag = b.slice(); noflag[13] &= 0xef; assert.equal(unpack8(noflag), null); // bytes the flag no longer accounts for
});

test('the nine statistics: what each one is, on models built so that it can be known', () => {
  // a state that is wholly in the annihilator: nothing lit, the shadow share is 1; a state wholly lit: share 0
  const inAnn = fixed(vec([[4, -3], [15, 3]]), { tol: 0 }), lit = fixed(vec([[0, 5]]), { tol: 0 });
  assert.equal(inspect8(inAnn, 'x', { feats: true }).feats[0], 1); assert.equal(inspect8(lit, 'x', { feats: true }).feats[0], 0);
  const half = fixed(vec([[0, 2], [4, -1], [15, 1]]), { tol: 0 }); // |lit|^2 = 4, |shadow|^2 = 2: the shadow's share is 1/3
  assert.ok(Math.abs(inspect8(half, 'x', { feats: true }).feats[0] - 1 / 3) < 1e-12);
  assert.equal(inspect8(fixed(vec([]), { tol: 0 }), 'x', { feats: true }).feats[0], 1); // the all-zero state: all of nothing is shadow
  // one vertex: nothing to disagree about, no spread around itself
  const f1 = inspect8(half, 'x', { feats: true }).feats;
  assert.equal(f1[1], 0); assert.equal(f1[2], 0); assert.equal(f1[5], 0); assert.equal(f1[6], 0);
  assert.ok(f1[3] > 0 && f1[3] <= 1 && f1[4] > 0.25 && f1[4] <= 1);
  // eight identical vertices: the same, whatever the state
  const same = (X) => { const S = 4, b1 = Int8Array.from(X); return base({ mode: 0, topo: 1, S, K: 4, nodes: Array.from({ length: 8 }, () => ({ view: 0, D: 1, s1: 1 / S, b1, w1: rz(16) })), head: headOf(4, { scale: 0.25, bias: Int8Array.from([1, 2, 3, 4]), w: Int8Array.from({ length: 64 }, (_, i) => (i % 5) - 2) }) }); };
  const fs8 = inspect8(same(vec([[0, 4], [5, -2], [9, 3]])), 'x', { feats: true }).feats;
  assert.ok(Math.abs(fs8[1]) < 1e-12); assert.equal(fs8[5], 0); assert.equal(fs8[6], 0);
  assert.ok(fs8[2] === 0 || fs8[2] === 1); // all eight answer alike: all dissent from the combined answer, or none
  // two vertices that answer differently: mutual information and spread appear, dissent is a share of the vertices
  const S = 4, mk = (X) => ({ view: 0, D: 1, s1: 1 / S, b1: Int8Array.from(X), w1: rz(16) });
  const hot = (c) => Int8Array.from({ length: 64 }, (_, i) => (Math.floor(i / 16) === c ? 100 : -100)); // class c reads coordinates of the hidden layer
  const two = base({ mode: 0, topo: 0, S, K: 4, nodes: [mk(vec([[0, 60], [3, 20]])), mk(vec([[0, -60], [2, 40]]))], head: headOf(4, { scale: 0.01 }) }), r2 = inspect8(two, 'x', { feats: true }), e2 = ref(two, 'x', { feats: true });
  close(r2.feats, e2.feats, 1e-12); assert.ok(r2.feats[5] > 0 || r2.feats[6] > 0);
  for (const f of [0, 1, 2, 3, 4, 5, 6, 7, 8]) assert.ok(Number.isFinite(r2.feats[f]) && r2.feats[f] >= -1e-12, 'statistic ' + f);
  assert.equal(r2.feats[7], r2.p); // the answer's own top probability, and its entropy
  assert.ok(Math.abs(r2.feats[8] - -r2.probs.reduce((a, x) => a + (x > 0 ? x * Math.log(x) : 0), 0) / Math.log(r2.probs.length)) < 1e-12);
  assert.ok(r2.feats[0] >= 0 && r2.feats[0] <= 1 && r2.feats[2] <= 1 && r2.feats[3] <= 1 + 1e-12 && r2.feats[4] <= 1 + 1e-12);
  assert.ok([0, 0.5, 1].includes(r2.feats[2]));
  void hot;
  // bounds on random models
  for (let t = 0; t < 40; t++) {
    const K = 2 + Math.floor(rnd() * 7), nv = 1 + Math.floor(rnd() * 9), h = [4, 8, 16][t % 3], m = base({ h, K, lift: t % 2, mode: t % 4 < 2 ? 1 : 0, topo: t % 3 === 0 ? 0 : 1, nodes: lv(nv, h), head: headOf(K), S: 1 + Math.floor(rnd() * 60) });
    const o = inspect8(m, TEXTS[t % TEXTS.length], { feats: true }), e = ref(m, TEXTS[t % TEXTS.length], { feats: true }), f = o.feats;
    close(f, e.feats, 1e-9);
    assert.equal(f[7], o.p); assert.ok(f[7] >= 1 / K - 1e-12 && f[7] <= 1); assert.ok(f[8] >= 0 && f[8] <= 1 + 1e-12);
    assert.ok(f[0] >= 0 && f[0] <= 1 + 1e-12); assert.ok(f[1] >= -1e-12 && f[1] <= 1 + 1e-12); assert.ok(f[2] >= 0 && f[2] <= 1); assert.ok(f[3] >= 0 && f[3] <= 1 + 1e-12); assert.ok(f[4] >= 1 / K - 1e-12 && f[4] <= 1 + 1e-12); assert.ok(f[5] >= 0 && f[6] >= 0);
    assert.ok(Math.abs(f[2] * nv - Math.round(f[2] * nv)) < 1e-9); // a share of nv vertices
  }
});
