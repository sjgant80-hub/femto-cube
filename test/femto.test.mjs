import test from 'node:test';
import assert from 'node:assert/strict';
import { viewFeatures } from '../src/featurize.mjs';
import { quantize, pack, unpack, predict, HEADER, MAGIC, quantizeHidden, HEADER2, MAGIC2, MAGIC3, FOLD_PRODUCT, FOLD_VOTE, MAGIC4, MAGIC5, STITCH_ROTATE, STITCH_VOTE, ORTHO_TOL, MAGIC6, CUBE_MEAN, CUBE_GEP, CUBE_VOTE, MAGIC7 } from '../src/femto.mjs';

// consistent model of any shape, so a test can break exactly one thing at a time
const mdl = (K, D, over = {}) => ({ K, D, scale: 1, bias: new Int8Array(K), w: new Int8Array(K * D), ...over });
const raw = (K, D, scale = 1, extra = 0) => {
  const b = new Uint8Array(HEADER + K + K * D + extra);
  b.set(MAGIC, 0); b[4] = K; new DataView(b.buffer).setUint16(5, D, true); new DataView(b.buffer).setFloat32(7, scale, true);
  return b;
};
const model = () => quantize([1, -2, 0, 3, 0.5, -127, 4, 0], [0.25, -1], 2, 4);

test('quantize: one shared scale, rounded int8', () => {
  const m = model();
  assert.equal(m.K, 2); assert.equal(m.D, 4);
  assert.equal(m.scale, 1);
  assert.deepEqual([...m.w], [1, -2, 0, 3, 1, -127, 4, 0]);
  assert.deepEqual([...m.bias], [0, -1]);
  const z = quantize([0, 0], [0, 0], 2, 1);
  assert.equal(z.scale, 1); assert.deepEqual([...z.w], [0, 0]);
  const half = quantize([0.5, -1], [0, 0], 2, 1);
  assert.deepEqual([...half.w], [64, -127]);
  assert.ok(Math.abs(half.scale - 1 / 127) < 1e-7);
  assert.deepEqual([...quantize([0, 0], [2, -1], 2, 1).bias], [127, -63]);
  assert.deepEqual([...quantize([0, 0], [-3, 1], 2, 1).bias], [-127, 42]);
  assert.ok(quantize(new Array(255).fill(0), new Array(255).fill(0), 255, 1));
  assert.ok(quantize(new Array(2 * 65535).fill(0), [0, 0], 2, 65535));
  assert.ok(quantize([0, 0, 0, 0], [0, 0], 2, 2).w instanceof Int8Array);
});
test('quantize refuses each bad input on its own', () => {
  const good = [[0, 0], [0, 0], 2, 1];
  assert.ok(quantize(...good));
  const bad = [
    [[0, 0], [0, 0], 1, 2], [[0, 0], [0, 0], 2.5, 1], [[0, 0], [0, 0], 2, 1.5], [[0, 0], [0, 0], 2, 0], [[0], [0], 1, 1],
    [new Array(256).fill(0), new Array(256).fill(0), 256, 1], [new Array(2 * 65536).fill(0), [0, 0], 2, 65536],
    [null, [0, 0], 2, 1], [[0, 0], null, 2, 1], [[0, 0, 0], [0, 0], 2, 1], [[0, 0], [0, 0, 0], 2, 1],
    [[0, NaN], [0, 0], 2, 1], [[0, Infinity], [0, 0], 2, 1], [[0, 0], [NaN, 0], 2, 1], [[0, 0], [0, -Infinity], 2, 1], [[0, 0], [0, 0], '2', 1],
  ];
  for (const b of bad) assert.equal(quantize(...b), null);
});
test('pack/unpack round trip, exact size, header layout', () => {
  const m = model();
  const b = pack(m);
  assert.equal(b.length, HEADER + 2 + 8);
  assert.deepEqual([...b.slice(0, 4)], MAGIC);
  assert.equal(b[4], 2); assert.equal(b[5] | (b[6] << 8), 4);
  assert.equal(new DataView(b.buffer).getFloat32(7, true), 1);
  assert.deepEqual([...b.slice(HEADER)], [0, 255, 1, 254, 0, 3, 1, 129, 4, 0]);
  const u = unpack(b);
  assert.equal(u.K, 2); assert.equal(u.D, 4); assert.equal(u.scale, m.scale);
  assert.deepEqual([...u.w], [...m.w]); assert.deepEqual([...u.bias], [...m.bias]);
  assert.deepEqual([...pack(u)], [...b]);
  const wide = mdl(2, 300, { scale: 0.5 });
  const wb = pack(wide);
  assert.equal(wb[5], 300 & 255); assert.equal(wb[6], 1);
  assert.equal(unpack(wb).D, 300);
  assert.equal(pack(mdl(2, 1)).length, HEADER + 4);
  const neg = unpack(pack(mdl(2, 1, { bias: Int8Array.from([-5, 5]), w: Int8Array.from([-128, 127]) })));
  assert.deepEqual([...neg.bias], [-5, 5]); assert.deepEqual([...neg.w], [-128, 127]);
  assert.ok(pack(mdl(255, 1))); assert.ok(pack(mdl(2, 65535)));
  assert.ok(pack({ ...mdl(2, 1), bias: [1, 2], w: [3, 4] }));
  const sub = new Uint8Array(b.length + 3); sub.set(b, 3); assert.ok(unpack(sub.subarray(3)));
});
test('pack refuses each bad model on its own', () => {
  const bad = [null, undefined, mdl(1, 2), mdl(2.5, 1), mdl(2, 0), mdl(2, 1.5), mdl(256, 1), mdl(2, 65536),
    mdl(2, 1, { scale: 0 }), mdl(2, 1, { scale: -1 }), mdl(2, 1, { scale: NaN }), mdl(2, 1, { scale: Infinity }), mdl(2, 1, { scale: '1' }),
    mdl(2, 1, { bias: null }), mdl(2, 1, { w: null }), mdl(2, 1, { bias: new Int8Array(3) }), mdl(2, 1, { w: new Int8Array(3) }), mdl(2, 2, { w: new Int8Array(2) })];
  bad.forEach((b, i) => assert.equal(pack(b), null, 'bad #' + i));
});
test('unpack refuses each bad byte string on its own', () => {
  assert.ok(unpack(raw(2, 1)));
  assert.equal(unpack(null), null); assert.equal(unpack([1, 2]), null); assert.equal(unpack('abc'), null);
  for (let n = 0; n <= 14; n++) if (n !== 13) assert.equal(unpack(raw(2, 1).slice(0, n)), null, 'len ' + n);
  assert.equal(unpack(raw(2, 1, 1, 1)), null);
  assert.equal(unpack(new Uint8Array(0)), null);
  assert.equal(unpack(new Uint8Array(HEADER)), null);
  for (let i = 0; i < 4; i++) { const c = raw(2, 1); c[i] ^= 1; assert.equal(unpack(c), null); }
  assert.equal(unpack(raw(1, 1)), null);
  assert.equal(unpack(raw(0, 5)), null);
  assert.equal(unpack(raw(2, 0)), null);
  assert.equal(unpack(raw(2, 1, 0)), null);
  assert.equal(unpack(raw(2, 1, -1)), null);
  assert.equal(unpack(raw(2, 1, NaN)), null);
  assert.equal(unpack(raw(2, 1, Infinity)), null);
  assert.ok(unpack(raw(2, 1, 0.001)));
  assert.ok(unpack(raw(255, 1)));
  assert.ok(unpack(raw(2, 300)));
});
test('predict: softmax, argmax, margin, ignores out-of-range', () => {
  const m = { K: 3, D: 4, scale: 1, bias: Int8Array.from([0, 0, 0]), w: Int8Array.from([5, 0, 0, 0, 0, 5, 0, 0, 0, 0, 0, 1]) };
  const r = predict(m, [0]);
  assert.equal(r.top, 0);
  assert.ok(Math.abs(r.probs.reduce((a, b) => a + b, 0) - 1) < 1e-12);
  const e5 = Math.exp(5); assert.ok(Math.abs(r.p - e5 / (e5 + 2)) < 1e-12);
  assert.ok(Math.abs(r.margin - (e5 - 1) / (e5 + 2)) < 1e-12);
  assert.equal(predict(m, [1]).top, 1);
  assert.equal(predict(m, [3]).top, 2);
  assert.equal(predict(m, [0, 1]).top, 0);
  assert.ok(Math.abs(predict(m, [0, 1]).margin) < 1e-12);
  assert.equal(predict(m, [-1, 4, 99, 1.5, 'x']).top, 0);
  assert.deepEqual(predict(m, [-1, 4]).probs.map((x) => +x.toFixed(6)), [0.333333, 0.333333, 0.333333]);
  const b = { K: 2, D: 1, scale: 0.5, bias: Int8Array.from([2, 0]), w: Int8Array.from([0, 0]) };
  assert.ok(Math.abs(predict(b, []).p - Math.exp(1) / (Math.exp(1) + 1)) < 1e-12);
  assert.equal(predict({ K: 2, D: 1, scale: 1, bias: Int8Array.from([0, 3]), w: Int8Array.from([0, 0]) }, []).top, 1);
  const big = predict({ K: 2, D: 1, scale: 100, bias: Int8Array.from([127, 0]), w: Int8Array.from([0, 0]) }, []);
  assert.equal(big.p, 1); assert.equal(big.margin, 1);
  assert.equal(predict(null, []), null); assert.equal(predict(m, null), null); assert.equal(predict(m, 'x'), null);
  const three = predict({ K: 3, D: 1, scale: 1, bias: Int8Array.from([3, 0, 2]), w: new Int8Array(3) }, []);
  assert.ok(Math.abs(three.margin - (Math.exp(3) - Math.exp(2)) / (Math.exp(3) + 1 + Math.exp(2))) < 1e-12);
  const tie = predict({ K: 2, D: 1, scale: 1, bias: Int8Array.from([1, 1]), w: new Int8Array(2) }, []);
  assert.equal(tie.top, 0); assert.equal(tie.margin, 0);
  const tie3 = predict({ K: 3, D: 1, scale: 1, bias: Int8Array.from([0, 5, 5]), w: new Int8Array(3) }, []);
  assert.equal(tie3.top, 1); assert.ok(Math.abs(tie3.margin) < 1e-12);
  const last = predict({ K: 3, D: 1, scale: 1, bias: Int8Array.from([0, 1, 5]), w: new Int8Array(3) }, []);
  assert.equal(last.top, 2);
  const firstSecond = predict({ K: 3, D: 1, scale: 1, bias: Int8Array.from([5, 4, 0]), w: new Int8Array(3) }, []);
  assert.ok(Math.abs(firstSecond.margin - (Math.exp(5) - Math.exp(4)) / (Math.exp(5) + Math.exp(4) + 1)) < 1e-12);
});

// ---------------- FMT2: the hidden layer (round 4) ----------------
// a consistent hidden model of any shape; w1 is feature-major (bucket i, unit j at i*H+j)
const hm = (K, D, H, over = {}) => ({ K, D, H, s1: 1, s2: 1, b1: new Int8Array(H), w1: new Int8Array(D * H), b2: new Int8Array(K), w2: new Int8Array(K * H), ...over });
const raw2 = (K, D, H, s1 = 1, s2 = 1, extra = 0) => {
  const b = new Uint8Array(HEADER2 + H + D * H + K + K * H + extra);
  const dv = new DataView(b.buffer);
  b.set(MAGIC2, 0); b[4] = K; dv.setUint16(5, D, true); dv.setUint16(7, H, true); dv.setFloat32(9, s1, true); dv.setFloat32(13, s2, true);
  return b;
};
const I8 = (a) => Int8Array.from(a);
test('quantizeHidden: one scale per layer, the biases count towards it', () => {
  const m = quantizeHidden({ w1: [1, -2, 0, 3], b1: [0.5, -1], w2: [0.5, -0.25, 1.5, 2], b2: [0, -2] }, 2, 2, 2);
  assert.equal(m.K, 2); assert.equal(m.D, 2); assert.equal(m.H, 2);
  assert.equal(m.s1, Math.fround(3 / 127)); assert.equal(m.s2, Math.fround(2 / 127));
  assert.deepEqual([...m.w1], [42, -85, 0, 127]); assert.deepEqual([...m.b1], [21, -42]);
  assert.deepEqual([...m.w2], [32, -16, 95, 127]); assert.deepEqual([...m.b2], [0, -127]);
  assert.ok(m.w1 instanceof Int8Array && m.b1 instanceof Int8Array && m.w2 instanceof Int8Array && m.b2 instanceof Int8Array);
  const bigBias = quantizeHidden({ w1: [0, 0], b1: [-4], w2: [0, 0], b2: [8, 0] }, 2, 2, 1);
  assert.equal(bigBias.s1, Math.fround(4 / 127)); assert.equal(bigBias.s2, Math.fround(8 / 127));
  assert.deepEqual([...bigBias.b1], [-127]); assert.deepEqual([...bigBias.b2], [127, 0]);
  const z = quantizeHidden({ w1: [0, 0], b1: [0], w2: [0, 0], b2: [0, 0] }, 2, 2, 1);
  assert.equal(z.s1, 1); assert.equal(z.s2, 1);
  assert.ok(quantizeHidden({ w1: new Array(2 * 3).fill(0), b1: [0, 0, 0], w2: new Array(255 * 3).fill(0), b2: new Array(255).fill(0) }, 255, 2, 3));
});
test('quantizeHidden refuses each bad input on its own', () => {
  const g = () => ({ w1: [0, 0], b1: [0], w2: [0, 0], b2: [0, 0] });
  assert.ok(quantizeHidden(g(), 2, 2, 1));
  const bad = [
    [null, 2, 2, 1], [{ ...g(), w1: null }, 2, 2, 1], [{ ...g(), b1: null }, 2, 2, 1], [{ ...g(), w2: null }, 2, 2, 1], [{ ...g(), b2: null }, 2, 2, 1],
    [{ ...g(), w1: [0] }, 2, 2, 1], [{ ...g(), b1: [0, 0] }, 2, 2, 1], [{ ...g(), w2: [0] }, 2, 2, 1], [{ ...g(), b2: [0] }, 2, 2, 1],
    [g(), 1, 2, 1], [g(), 2.5, 2, 1], [g(), 2, 0, 1], [g(), 2, 2, 0], [g(), 2, 2, 1.5], [g(), 2, 2, '1'],
    [{ ...g(), w1: [NaN, 0] }, 2, 2, 1], [{ ...g(), b1: [Infinity] }, 2, 2, 1], [{ ...g(), w2: [0, -Infinity] }, 2, 2, 1], [{ ...g(), b2: [NaN, 0] }, 2, 2, 1],
  ];
  bad.forEach((b, i) => assert.equal(quantizeHidden(...b), null, 'bad #' + i));
});
test('pack/unpack hidden: round trip, exact size, header layout, payload order', () => {
  const m = hm(2, 3, 2, { s1: 0.5, s2: 0.25, b1: I8([1, -3]), w1: I8([2, 4, -6, 1, 0, -128]), b2: I8([0, 2]), w2: I8([4, 1, -2, 127]) });
  const b = pack(m);
  assert.equal(b.length, HEADER2 + 2 + 6 + 2 + 4);
  assert.deepEqual([...b.slice(0, 4)], MAGIC2);
  assert.equal(b[4], 2);
  const dv = new DataView(b.buffer);
  assert.equal(dv.getUint16(5, true), 3); assert.equal(dv.getUint16(7, true), 2);
  assert.equal(dv.getFloat32(9, true), 0.5); assert.equal(dv.getFloat32(13, true), 0.25);
  assert.deepEqual([...b.slice(HEADER2)], [1, 253, 2, 4, 250, 1, 0, 128, 0, 2, 4, 1, 254, 127]);
  const u = unpack(b);
  assert.equal(u.K, 2); assert.equal(u.D, 3); assert.equal(u.H, 2); assert.equal(u.s1, 0.5); assert.equal(u.s2, 0.25);
  for (const f of ['b1', 'w1', 'b2', 'w2']) assert.deepEqual([...u[f]], [...m[f]], f);
  assert.deepEqual([...pack(u)], [...b]);
  const wide = pack(hm(2, 300, 3));
  assert.equal(wide[5], 300 & 255); assert.equal(wide[6], 1); assert.equal(wide[7], 3); assert.equal(wide[8], 0);
  const tall = pack(hm(2, 1, 300));
  assert.equal(tall[5], 1); assert.equal(tall[6], 0); assert.equal(tall[7], 300 & 255); assert.equal(tall[8], 1);
  assert.equal(unpack(wide).D, 300); assert.equal(unpack(tall).H, 300);
  assert.ok(pack(hm(255, 1, 1))); assert.ok(pack(hm(2, 65535, 1))); assert.ok(pack(hm(2, 1, 65535)));
  assert.ok(pack({ ...hm(2, 1, 1), b1: [1], w1: [2], b2: [3, 4], w2: [5, 6] }));
  const sub = new Uint8Array(b.length + 3); sub.set(b, 3); assert.ok(unpack(sub.subarray(3)));
  // the flat format still goes through the same door
  const flat = pack(model()); assert.equal(unpack(flat).H, undefined); assert.deepEqual([...flat.slice(0, 4)], MAGIC);
});
test('pack refuses each bad hidden model on its own', () => {
  const bad = [hm(1, 2, 1), hm(2.5, 1, 1), hm(2, 0, 1), hm(2, 1.5, 1), hm(2, 1, 0), hm(2, 1, 1.5), hm(256, 1, 1), hm(2, 65536, 1), hm(2, 1, 65536),
    hm(2, 1, 1, { s1: 0 }), hm(2, 1, 1, { s1: -1 }), hm(2, 1, 1, { s1: NaN }), hm(2, 1, 1, { s1: '1' }),
    hm(2, 1, 1, { s2: 0 }), hm(2, 1, 1, { s2: -1 }), hm(2, 1, 1, { s2: Infinity }), hm(2, 1, 1, { s2: '1' }),
    hm(2, 1, 1, { b1: null }), hm(2, 1, 1, { w1: null }), hm(2, 1, 1, { b2: null }), hm(2, 1, 1, { w2: null }),
    hm(2, 1, 1, { b1: new Int8Array(2) }), hm(2, 2, 1, { w1: new Int8Array(1) }), hm(2, 1, 1, { b2: new Int8Array(3) }), hm(2, 1, 2, { w2: new Int8Array(3) })];
  bad.forEach((b, i) => assert.equal(pack(b), null, 'bad #' + i));
});
test('unpack refuses each bad hidden byte string on its own', () => {
  assert.ok(unpack(raw2(2, 1, 1)));
  const full = raw2(2, 3, 2).length;
  for (let n = 0; n < full; n++) assert.equal(unpack(raw2(2, 3, 2).slice(0, n)), null, 'len ' + n);
  assert.equal(unpack(raw2(2, 3, 2, 1, 1, 1)), null);
  for (let i = 0; i < 3; i++) { const c = raw2(2, 1, 1); c[i] ^= 1; assert.equal(unpack(c), null, 'magic ' + i); }
  assert.equal(unpack(raw2(1, 1, 1)), null);
  assert.equal(unpack(raw2(0, 1, 1)), null);
  assert.equal(unpack(raw2(2, 0, 1)), null);
  assert.equal(unpack(raw2(2, 1, 0)), null);
  for (const bad of [0, -1, NaN, Infinity]) { assert.equal(unpack(raw2(2, 1, 1, bad, 1)), null, 's1 ' + bad); assert.equal(unpack(raw2(2, 1, 1, 1, bad)), null, 's2 ' + bad); }
  assert.ok(unpack(raw2(2, 1, 1, 0.001, 0.001)));
  assert.ok(unpack(raw2(255, 1, 1)));
  assert.ok(unpack(raw2(2, 300, 3)));
  assert.ok(unpack(raw2(2, 3, 300)));
  assert.equal(unpack(new Uint8Array(HEADER2)), null);
  assert.equal(unpack(new Uint8Array([0x46, 0x4d, 0x54, 0x32])), null);
});
test('predict hidden: ReLU, per-layer scales, hand-computed', () => {
  const m = hm(2, 3, 2, { s1: 0.5, s2: 0.25, b1: I8([1, -3]), w1: I8([2, 4, -6, 1, 2, 2]), b2: I8([0, 2]), w2: I8([4, 1, -2, 3]) });
  const sm = (z) => { const e = z.map((v) => Math.exp(v)); const t = e[0] + e[1]; return e.map((v) => v / t); };
  const close = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-12);
  // [0]: a = [3, 1] -> h = [1.5, 0.5] -> z = [6.5, 1.5] * 0.25
  assert.ok(close(predict(m, [0]).probs, sm([1.625, 0.125])));
  // [1]: a = [-5, -2] -> ReLU kills both -> z = [0, 2] * 0.25
  assert.ok(close(predict(m, [1]).probs, sm([0, 0.5])));
  assert.equal(predict(m, [1]).top, 1);
  // [0, 1]: a = [-3, 2] -> h = [0, 1] -> z = [1, 5] * 0.25  (without the ReLU it would be h = [-1.5, 1])
  assert.ok(close(predict(m, [0, 1]).probs, sm([0.25, 1.25])));
  // [2] (the last bucket, D - 1): a = [3, -1] -> h = [1.5, 0]; [0, 0]: a = [5, 5] -> h = [2.5, 2.5]; none active: a = b1 = [1, -3] -> h = [0.5, 0]
  // the last bucket (D - 1) counts, D and below 0 and non-integers do not; a repeated bucket counts twice
  assert.ok(close(predict(m, [2]).probs, sm([1.5, -0.25])));
  assert.ok(close(predict(m, [-1, 3, 99, 1.5, 'x', 0]).probs, predict(m, [0]).probs));
  assert.ok(close(predict(m, [0, 0]).probs, sm([3.125, 1.125])));
  assert.ok(close(predict(m, []).probs, sm([0.5, 0.25])));
  const r = predict(m, [0, 1]);
  assert.equal(r.top, 1); assert.ok(Math.abs(r.p - r.probs[1]) < 1e-15); assert.ok(Math.abs(r.margin - (r.probs[1] - r.probs[0])) < 1e-15);
  // the two scales are not interchangeable
  assert.ok(!close(predict({ ...m, s1: 0.25 }, [0]).probs, predict(m, [0]).probs));
  assert.ok(!close(predict({ ...m, s2: 0.5 }, [0]).probs, predict(m, [0]).probs));
});
test('predict hidden: matches an independent reference on random models, survives pack/unpack', () => {
  let seed = 7; const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let t = 0; t < 12; t++) {
    const K = 2 + Math.floor(rnd() * 5), D = 4 + Math.floor(rnd() * 30), H = 1 + Math.floor(rnd() * 9);
    const rv = (n) => Int8Array.from({ length: n }, () => Math.floor(rnd() * 256) - 128);
    const m = hm(K, D, H, { s1: 0.01 + rnd() * 0.2, s2: 0.01 + rnd() * 0.2, b1: rv(H), w1: rv(D * H), b2: rv(K), w2: rv(K * H) });
    m.s1 = Math.fround(m.s1); m.s2 = Math.fround(m.s2);
    const u = unpack(pack(m));
    for (let q = 0; q < 8; q++) {
      const idxs = Array.from({ length: Math.floor(rnd() * 12) }, () => Math.floor(rnd() * D));
      const h = Array.from({ length: H }, (_, j) => Math.max(0, (m.b1[j] + idxs.reduce((a, i) => a + m.w1[i * H + j], 0)) * m.s1));
      const z = Array.from({ length: K }, (_, k) => (m.b2[k] + h.reduce((a, v, j) => a + m.w2[k * H + j] * v, 0)) * m.s2);
      const mx = Math.max(...z), e = z.map((v) => Math.exp(v - mx)), tot = e.reduce((a, b) => a + b, 0);
      for (const mm of [m, u]) { const p = predict(mm, idxs).probs; p.forEach((v, k) => assert.ok(Math.abs(v - e[k] / tot) < 1e-12)); }
    }
  }
});
test('predict hidden refuses a broken model, never throws', () => {
  const g = () => hm(2, 2, 2);
  assert.ok(predict(g(), []));
  const bad = [hm(1, 2, 2), hm(2, 0, 2), hm(2, 2, 0), hm(2, 2, 2, { s1: 0 }), hm(2, 2, 2, { s2: NaN }), hm(2, 2, 2, { s1: -1 }), hm(2, 2, 2, { s2: -1 }),
    hm(2, 2, 2, { b1: null }), hm(2, 2, 2, { w1: null }), hm(2, 2, 2, { b2: null }), hm(2, 2, 2, { w2: null }),
    hm(2, 2, 2, { b1: new Int8Array(3) }), hm(2, 2, 2, { w1: new Int8Array(3) }), hm(2, 2, 2, { b2: new Int8Array(3) }), hm(2, 2, 2, { w2: new Int8Array(3) })];
  bad.forEach((b, i) => assert.equal(predict(b, [0]), null, 'bad #' + i));
  assert.equal(predict(g(), null), null); assert.equal(predict(g(), 'x'), null);
});

// ---------------- FMT3: a fold of members (round 5) ----------------
const fm = (K, D, bias, over = {}) => ({ K, D, scale: 1, bias: Int8Array.from(bias), w: new Int8Array(K * D), ...over });
const smx = (z) => { const e = z.map((v) => Math.exp(v)); const t = e.reduce((a, b) => a + b, 0); return e.map((v) => v / t); };
const near = (a, b) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-12);
const MA = () => fm(2, 4, [1, 0]), MB = () => fm(2, 4, [0, 2]), MC = () => fm(3, 4, [0, 0, 0]);
const prod = (members, terms, K = terms.length) => ({ K, D: members[0].D, mode: FOLD_PRODUCT, members, terms });
const vote = (members, K = members[0].K) => ({ K, D: members[0].D, mode: FOLD_VOTE, members, terms: [] });
const u32 = (n) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, n, true); return b; };
// hand-built fold bytes, so a test can break exactly one thing
const rawFold = ({ mode = FOLD_PRODUCT, K, members, terms = [], M = members.length, lens = null }) => {
  const parts = [Uint8Array.from([...MAGIC3, mode, K, M])];
  members.forEach((b, j) => parts.push(u32(lens ? lens[j] : b.length), b));
  for (const t of terms) parts.push(Uint8Array.from(t));
  const out = new Uint8Array(parts.reduce((a, q) => a + q.length, 0)); let o = 0;
  for (const q of parts) { out.set(q, o); o += q.length; }
  return out;
};
const GOOD = () => rawFold({ K: 3, members: [pack(MA()), pack(MB())], terms: [[2, 0, 0, 1, 0], [2, 0, 0, 1, 1], [1, 0, 1]].map((t, i) => (i < 2 ? [2, ...t.slice(1)] : t)) });

test('fold product: a label is the product of its factors, normalised; nesting, not averaging', () => {
  const pa = smx([1, 0]), pb = smx([0, 2]);
  const f = prod([MA(), MB()], [[[0, 0], [1, 0]], [[0, 0], [1, 1]], [[0, 1]]]);
  const r = predict(f, [0, 1]);
  assert.ok(near(r.probs, [pa[0] * pb[0], pa[0] * pb[1], pa[1]]));
  assert.equal(r.top, 1);
  assert.ok(Math.abs(r.p - r.probs[1]) < 1e-15);
  assert.ok(Math.abs(r.margin - (r.probs[1] - r.probs[2])) < 1e-12);
  const g = prod([MA(), MB()], [[[0, 0], [1, 0]], [[0, 1], [1, 1]]]); // the product does not sum to 1: it is normalised
  const raw = [pa[0] * pb[0], pa[1] * pb[1]], t = raw[0] + raw[1];
  assert.ok(near(predict(g, []).probs, [raw[0] / t, raw[1] / t]));
  assert.ok(near(predict(prod([MC()], [[[0, 2]], [[0, 0]]]), []).probs, [0.5, 0.5]));
  assert.ok(near(predict(prod([MA(), MB(), MC()], [[[0, 0], [1, 1], [2, 0]], [[0, 1], [1, 0], [2, 1]]]), []).probs.map((v) => +v.toFixed(12)), (() => { const x = pa[0] * pb[1], y = pa[1] * pb[0]; return [x / (x + y), y / (x + y)].map((v) => +v.toFixed(12)); })()));
  // a member sees the active buckets: bucket 1 moves member 1 only
  const m2 = fm(2, 4, [0, 0], { w: Int8Array.from([0, 3, 0, 0, 0, 0, 0, 0]) });
  const h = prod([MA(), m2], [[[0, 0], [1, 0]], [[0, 1], [1, 1]]]);
  assert.ok(!near(predict(h, [1]).probs, predict(h, []).probs));
  assert.equal(predict(h, [1]).top, 0);
});
test('fold vote: the mean of the members, label by label', () => {
  const pa = smx([1, 0]), pb = smx([0, 2]);
  assert.ok(near(predict(vote([MA(), MB()]), []).probs, [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2]));
  const three = vote([MA(), MB(), fm(2, 4, [5, 0])]);
  const pc = smx([5, 0]);
  assert.ok(near(predict(three, []).probs, [(pa[0] + pb[0] + pc[0]) / 3, (pa[1] + pb[1] + pc[1]) / 3]));
  assert.ok(Math.abs(predict(three, []).probs.reduce((a, b) => a + b, 0) - 1) < 1e-12);
  assert.equal(predict(vote([MA()]), []).top, 0);
});
test('fold of hidden-layer members; predictions survive pack/unpack', () => {
  const h1 = hm(2, 4, 2, { b2: I8([3, 0]), s2: 0.5 }), h2 = hm(2, 4, 2, { b2: I8([0, 4]), s2: 0.25 });
  const f = prod([h1, h2, MA()], [[[0, 0], [1, 0]], [[0, 1], [1, 1], [2, 0]], [[2, 1]]]);
  const u = unpack(pack(f));
  for (const idxs of [[], [0], [1, 2], [3]]) assert.ok(near(predict(u, idxs).probs, predict(f, idxs).probs));
  assert.equal(u.members[0].H, 2); assert.equal(u.members[2].H, undefined);
});
test('pack/unpack a fold: exact bytes, round trip, terms preserved', () => {
  const f = prod([MA(), MB()], [[[0, 0], [1, 0]], [[0, 0], [1, 1]], [[0, 1]]]);
  const b = pack(f);
  const la = pack(MA()).length, lb = pack(MB()).length;
  assert.equal(b.length, 7 + 4 + la + 4 + lb + (1 + 4) + (1 + 4) + (1 + 2));
  assert.deepEqual([...b.slice(0, 7)], [...MAGIC3, FOLD_PRODUCT, 3, 2]);
  assert.equal(new DataView(b.buffer).getUint32(7, true), la);
  assert.deepEqual([...b.slice(b.length - 13)], [2, 0, 0, 1, 0, 2, 0, 0, 1, 1, 1, 0, 1]);
  const u = unpack(b);
  assert.equal(u.K, 3); assert.equal(u.D, 4); assert.equal(u.mode, FOLD_PRODUCT); assert.equal(u.members.length, 2);
  assert.deepEqual(u.terms, f.terms);
  assert.deepEqual([...pack(u)], [...b]);
  const v = vote([MA(), MB()]); const vb = pack(v);
  assert.equal(vb.length, 7 + 4 + la + 4 + lb);
  const vu = unpack(vb); assert.equal(vu.mode, FOLD_VOTE); assert.deepEqual(vu.terms, []); assert.deepEqual([...pack(vu)], [...vb]);
  const sub = new Uint8Array(b.length + 2); sub.set(b, 2); assert.ok(unpack(sub.subarray(2)));
  assert.ok(pack(prod([MA()], Array.from({ length: 255 }, () => [[0, 0]]))));
});
test('pack refuses each bad fold on its own', () => {
  const ok = () => prod([MA(), MB()], [[[0, 0], [1, 0]], [[0, 1]]]);
  assert.ok(pack(ok()));
  const bad = [
    { ...ok(), mode: 2 }, { ...ok(), mode: undefined }, { ...ok(), K: 1 }, { ...ok(), K: 3 }, { ...ok(), K: 2.5 }, { ...ok(), members: [] }, { ...ok(), members: null },
    { ...ok(), members: [MA(), fm(2, 5, [0, 0])] }, { ...ok(), D: 5 }, { ...ok(), members: [MA(), null] }, { ...ok(), members: [MA(), { K: 1, D: 4 }] },
    { ...ok(), terms: null }, { ...ok(), terms: [[[0, 0]]] }, { ...ok(), terms: [[], [[0, 1]]] }, { ...ok(), terms: [[[0, 0], [1, 0], [0, 1], [1, 1], [0, 0]], [[0, 1]]] },
    { ...ok(), terms: [[[2, 0]], [[0, 1]]] }, { ...ok(), terms: [[[-1, 0]], [[0, 1]]] }, { ...ok(), terms: [[[0, 2]], [[0, 1]]] }, { ...ok(), terms: [[[0, -1]], [[0, 1]]] },
    { ...ok(), terms: [[[0.5, 0]], [[0, 1]]] }, { ...ok(), terms: [[[0, 0, 0]], [[0, 1]]] }, { ...ok(), terms: [[0, 0], [[0, 1]]] },
    { ...vote([MA(), MB()]), members: [MA(), MC()] }, { ...vote([MA(), MB()]), K: 3 },
    { ...ok(), members: [ok(), MB()] }, // a fold is never a member
    { ...ok(), members: [MA(), fm(2, 4, [0, 0], { scale: 0 })] },
  ];
  bad.forEach((b, i) => assert.equal(pack(b), null, 'bad #' + i));
  assert.equal(pack(null), null);
});
test('unpack refuses each bad fold byte string on its own', () => {
  const g = GOOD();
  assert.ok(unpack(g));
  for (let n = 0; n < g.length; n++) assert.equal(unpack(g.slice(0, n)), null, 'len ' + n);
  const plus = new Uint8Array(g.length + 1); plus.set(g); assert.equal(unpack(plus), null);
  for (let i = 0; i < 3; i++) { const c = g.slice(); c[i] ^= 1; assert.equal(unpack(c), null, 'magic ' + i); }
  const A = pack(MA()), B = pack(MB());
  const T = [[2, 0, 0, 1, 0], [2, 0, 0, 1, 1], [1, 0, 1]];
  const mk = (over) => rawFold({ K: 3, members: [A, B], terms: T, ...over });
  assert.ok(unpack(mk({})));
  assert.equal(unpack(mk({ mode: 2 })), null);
  assert.equal(unpack(mk({ K: 1, terms: [T[0]] })), null);
  assert.equal(unpack(mk({ K: 2 })), null); // one term left over
  assert.equal(unpack(mk({ K: 4 })), null); // a term missing
  assert.equal(unpack(mk({ M: 0, members: [], terms: [] })), null);
  assert.equal(unpack(mk({ M: 3 })), null);
  assert.equal(unpack(mk({ M: 1 })), null);
  assert.equal(unpack(mk({ lens: [A.length + 1, B.length] })), null);
  assert.equal(unpack(mk({ lens: [A.length - 1, B.length] })), null);
  assert.equal(unpack(mk({ lens: [0xffffffff, B.length] })), null);
  assert.equal(unpack(mk({ lens: [A.length, B.length + 1] })), null);
  const badMember = A.slice(); badMember[0] ^= 1;
  assert.equal(unpack(mk({ members: [badMember, B] })), null);
  assert.equal(unpack(mk({ members: [A, pack(fm(2, 5, [0, 0]))] })), null); // members must share D
  assert.equal(unpack(mk({ members: [A, pack(fm(2, 4, [0, 0])).slice(0, -1)] })), null);
  assert.equal(unpack(mk({ members: [A, g] })), null); // a fold inside a fold
  assert.equal(unpack(mk({ terms: [[0, 0], T[1], T[2]] })), null); // zero factors
  assert.equal(unpack(mk({ terms: [[5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], T[1], T[2]] })), null); // five factors
  assert.equal(unpack(mk({ terms: [[1, 2, 0], T[1], T[2]] })), null); // member index out of range
  assert.equal(unpack(mk({ terms: [[1, 0, 2], T[1], T[2]] })), null); // class index out of range
  assert.ok(unpack(mk({ terms: [[4, 0, 0, 1, 0, 0, 1, 1, 1], T[1], T[2]] }))); // four factors is the most
  const vb = rawFold({ mode: FOLD_VOTE, K: 2, members: [A, B] });
  assert.ok(unpack(vb));
  assert.equal(unpack(rawFold({ mode: FOLD_VOTE, K: 3, members: [A, B] })), null);
  assert.equal(unpack(rawFold({ mode: FOLD_VOTE, K: 2, members: [A, pack(MC())] })), null);
  assert.equal(unpack(rawFold({ mode: FOLD_VOTE, K: 2, members: [A, B], terms: [[1, 0, 0]] })), null);
  assert.equal(unpack(new Uint8Array([...MAGIC3])), null);
});
test('predict a broken fold: null, never a throw', () => {
  const ok = prod([MA(), MB()], [[[0, 0], [1, 0]], [[0, 1]]]);
  assert.ok(predict(ok, []));
  assert.equal(predict(ok, null), null); assert.equal(predict(ok, 'x'), null);
  assert.equal(predict({ ...ok, mode: 9 }, []), null);
  assert.equal(predict({ ...ok, terms: [[[0, 0]]] }, []), null);
  assert.equal(predict({ ...ok, terms: [[[0, 5]], [[0, 1]]] }, []), null);
  assert.equal(predict({ ...ok, members: [MA(), hm(2, 4, 2, { s1: 0 })] }, []), null); // a broken member
  assert.equal(predict({ ...ok, members: [MA(), null] }, []), null);
  const sure = fm(2, 4, [127, 0], { scale: 100 }); // probabilities [1, 0] exactly
  assert.equal(predict(prod([sure], [[[0, 1]], [[0, 1]]]), []), null); // every label has probability zero: nothing to normalise
  assert.ok(near(predict(prod([sure], [[[0, 0]], [[0, 1]]]), []).probs, [1, 0]));
});
test('fold sizes: one member is a fold, 255 members is the most, 256 is refused', () => {
  const one = prod([MA()], [[[0, 0]], [[0, 1]]]);
  const u = unpack(pack(one)); assert.ok(u); assert.equal(u.members.length, 1); assert.ok(near(predict(u, []).probs, predict(MA(), []).probs));
  const mem = () => fm(2, 1, [0, 0]);
  const many = vote(Array.from({ length: 255 }, mem));
  const b = pack(many); assert.ok(b); assert.equal(b[6], 255);
  const um = unpack(b); assert.ok(um); assert.equal(um.members.length, 255);
  assert.equal(pack(vote(Array.from({ length: 256 }, mem))), null);
  const oneVote = unpack(pack(vote([MA()]))); assert.ok(oneVote); assert.equal(oneVote.members.length, 1);
});

// ---------------- FMT4: the entropy-gated router over different views (round 6) ----------------
const ent = (p) => -p.reduce((a, x) => a + (x > 0 ? x * Math.log(x) : 0), 0) / Math.log(p.length);
const rt = (members, views = members.map(() => 0), coast = 0.15, K = members[0].K) => ({ K, D: members[0].D, coast, views, members });
// an independent reference of the routing rule
const refRoute = (ps, coast) => {
  const H = ps.map(ent), low = Math.min(...H);
  if (Math.max(...H) - low < coast) return ps[H.indexOf(low)];
  const w = H.map((h) => (1 - h) ** 2), z = w.reduce((a, b) => a + b, 0);
  const sc = ps[0].map((_, k) => ps.reduce((a, p, j) => a + (w[j] / z) * Math.log(p[k] + 1e-9), 0)), mx = Math.max(...sc), e = sc.map((v) => Math.exp(v - mx)), t = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / t);
};
const bias3 = (b) => fm(3, 64, b);
const textBucket = (view, f, D) => { const t = { 0: 'w:', 1: 'p0:' }[view]; return viewFeatures(view, f, D); };
test('router coasts while the entropy surface is flat: the most certain member answers alone', () => {
  const a = bias3([4, 0, 0]), b = bias3([5, 0, 0]), pa = predict(a, []).probs, pb = predict(b, []).probs;
  const gap = ent(pa) - ent(pb);
  assert.ok(gap > 0 && gap < 0.15);
  assert.deepEqual(predict(rt([a, b]), [], 'x').probs, pb); // b is more certain: it answers, nothing is combined
  assert.deepEqual(predict(rt([b, a]), [], 'x').probs, pb);
  assert.deepEqual(predict(rt([a, a]), [], 'x').probs, pa); // equal entropies: coast, the first
  assert.deepEqual(predict(rt([bias3([0, 0, 0]), bias3([0, 0, 0])]), [], 'x').probs, [1 / 3, 1 / 3, 1 / 3]);
  assert.deepEqual(predict(rt([a]), [], 'x').probs, pa); // a lone member
  // the threshold is the model's own: a surface exactly as steep as the threshold acts, one just under it coasts
  const exact = ent(pa) - ent(pb);
  assert.notDeepEqual(predict(rt([a, b], [0, 0], exact), [], 'x').probs, pb); // gradient == threshold: the router acts
  assert.deepEqual(predict(rt([a, b], [0, 0], exact + 1e-9), [], 'x').probs, pb); // threshold just above: coast
  assert.deepEqual(predict(rt([a, b], [0, 0], 0), [], 'x').probs, refRoute([pa, pb], 0)); // threshold 0: always acts
});
test('router acts on a steepening surface: entropy-weighted log pool, not a vote', () => {
  const sure = bias3([5, 0, 0]), lost = bias3([0, 0, 0]), lean = bias3([0, 2, 0]);
  const ps = [sure, lost, lean].map((x) => predict(x, []).probs);
  assert.ok(Math.max(...ps.map(ent)) - Math.min(...ps.map(ent)) >= 0.15);
  const r = predict(rt([sure, lost, lean]), [], 'x');
  assert.ok(near(r.probs, refRoute(ps, 0.15)));
  assert.ok(Math.abs(r.probs.reduce((a, b) => a + b, 0) - 1) < 1e-12);
  assert.equal(r.top, 0);
  const mean = ps[0].map((_, k) => (ps[0][k] + ps[1][k] + ps[2][k]) / 3);
  assert.ok(!near(r.probs, mean)); // not the average
  // a member with no idea (entropy 1) has no weight at all
  assert.ok(near(predict(rt([sure, lost]), [], 'x').probs, refRoute([ps[0], ps[1]], 0.15)));
  const only = predict(rt([sure, lost]), [], 'x').probs, sureP = ps[0];
  assert.ok(near(only, sureP.map((v) => v)) || Math.abs(only[0] - sureP[0]) < 1e-6);
  // two confident members that disagree: the more certain one wins the pool
  const a = bias3([6, 0, 0]), b = bias3([0, 3, 0]);
  assert.equal(predict(rt([a, b, lost]), [], 'x').top, 0);
  assert.equal(predict(rt([b, a, lost]), [], 'x').top, 0);
  // the answer carries p and margin like any femto
  assert.ok(Math.abs(r.p - r.probs[r.top]) < 1e-15); assert.ok(r.margin > 0);
});
test('router members read DIFFERENT views: the same words in another order give another answer', () => {
  const D = 4096, K = 3;
  const wmem = (view, feature, cls, wt = 120) => { const w = new Int8Array(K * D); w[cls * D + viewFeatures(view, feature, D)[0]] = wt; return { K, D, scale: 0.1, bias: new Int8Array(K), w }; };
  // order view: fires when the text STARTS with "fix"; words view: fires when "fix" is anywhere
  const first = { K, D, scale: 0.1, bias: new Int8Array(K), w: (() => { const w = new Int8Array(K * D); for (const i of viewFeatures(1, 'fix', D)) w[1 * D + i] = 120; return w; })() };
  const anywhere = { K, D, scale: 0.1, bias: new Int8Array(K), w: (() => { const w = new Int8Array(K * D); for (const i of viewFeatures(0, 'fix', D)) w[2 * D + i] = 120; return w; })() };
  const R = rt([first, anywhere], [1, 0], 0);
  const a = predict(R, [], 'fix it'), b = predict(R, [], 'it fix');
  assert.ok(!near(a.probs, b.probs));
  const refFor = (t) => refRoute([first, anywhere].map((x, j) => predict(x, viewFeatures([1, 0][j], t, D)).probs), 0);
  assert.ok(near(a.probs, refFor('fix it'))); assert.ok(near(b.probs, refFor('it fix')));
  // the views are not interchangeable: swapping which member reads which view changes the answer
  assert.ok(!near(predict(rt([first, anywhere], [0, 1], 0), [], 'fix it').probs, a.probs));
  assert.deepEqual(predict(R, [999], 'fix it').probs, a.probs); // the bucket list of the lane is ignored: the members read the text
  for (const view of [2, 3]) assert.ok(predict(rt([first], [view], 0), [], 'fix it'));
});
test('pack/unpack a router: layout, round trip, coast stored as a percent', () => {
  const m = rt([bias3([2, 0, 0]), fm(3, 32, [0, 1, 0])], [1, 3], 0.3);
  const b = pack(m);
  const la = pack(m.members[0]).length, lb = pack(m.members[1]).length;
  assert.equal(b.length, 7 + 5 + la + 5 + lb);
  assert.deepEqual([...b.slice(0, 7)], [...MAGIC4, 3, 2, 30]);
  assert.equal(b[7], 1); assert.equal(new DataView(b.buffer).getUint32(8, true), la);
  assert.equal(b[12 + la], 3); assert.equal(new DataView(b.buffer).getUint32(13 + la, true), lb);
  const u = unpack(b);
  assert.equal(u.K, 3); assert.equal(u.D, 64); assert.equal(u.coast, 0.3); assert.deepEqual(u.views, [1, 3]); assert.equal(u.members.length, 2);
  assert.deepEqual([...pack(u)], [...b]);
  for (const t of ['fix it', 'it fix', '']) assert.ok(near(predict(u, [], t).probs, predict(m, [], t).probs));
  assert.equal(unpack(pack(rt([bias3([0, 0, 0])], [0], 0))).coast, 0); assert.equal(unpack(pack(rt([bias3([0, 0, 0])], [0], 1))).coast, 1);
  const hid = rt([hm(3, 8, 2), fm(3, 8, [0, 0, 0])], [0, 2], 0.15); assert.ok(unpack(pack(hid)).members[0].H === 2);
  const sub = new Uint8Array(b.length + 3); sub.set(b, 3); assert.ok(unpack(sub.subarray(3)));
  assert.ok(unpack(pack(rt(Array.from({ length: 255 }, () => fm(2, 1, [0, 0])), Array.from({ length: 255 }, () => 0)))).members.length === 255);
});
test('pack refuses each bad router on its own', () => {
  const ok = () => rt([bias3([1, 0, 0]), bias3([0, 1, 0])], [0, 1], 0.15);
  assert.ok(pack(ok()));
  const bad = [
    { ...ok(), views: [0] }, { ...ok(), views: [0, 1, 2] }, { ...ok(), views: [0, 4] }, { ...ok(), views: [0, -1] }, { ...ok(), views: [0, 1.5] }, { ...ok(), views: ['0', 1] }, { ...ok(), views: null },
    { ...ok(), coast: -0.01 }, { ...ok(), coast: 1.01 }, { ...ok(), coast: NaN }, { ...ok(), coast: '0.15' }, { ...ok(), coast: undefined }, { ...ok(), coast: 0.155 },
    { ...ok(), K: 4 }, { ...ok(), K: 1 }, { ...ok(), D: 7 }, { ...ok(), members: [] }, { ...ok(), members: null }, { ...ok(), members: [bias3([1, 0, 0]), fm(2, 64, [0, 0])], K: 3 },
    { ...ok(), members: [bias3([1, 0, 0]), null] }, { ...ok(), members: [bias3([1, 0, 0]), prod([MA()], [[[0, 0]], [[0, 1]]])] },
    { ...ok(), members: Array.from({ length: 256 }, () => fm(2, 1, [0, 0])), views: Array.from({ length: 256 }, () => 0), K: 2, D: 1 },
  ];
  bad.forEach((b, i) => assert.equal(pack(b), null, 'bad #' + i));
});
test('unpack refuses each bad router byte string on its own', () => {
  const A = pack(bias3([1, 0, 0])), B = pack(bias3([0, 1, 0]));
  const raw4 = ({ K = 3, coast = 15, members = [A, B], views = [0, 1], M = members.length, lens = null }) => {
    const parts = [Uint8Array.from([...MAGIC4, K, M, coast])];
    members.forEach((b, j) => { const h = new Uint8Array(5); h[0] = views[j]; new DataView(h.buffer).setUint32(1, lens ? lens[j] : b.length, true); parts.push(h, b); });
    const out = new Uint8Array(parts.reduce((a, q) => a + q.length, 0)); let o = 0; for (const q of parts) { out.set(q, o); o += q.length; } return out;
  };
  const g = raw4({});
  assert.ok(unpack(g));
  for (let n = 0; n < g.length; n++) assert.equal(unpack(g.slice(0, n)), null, 'len ' + n);
  const plus = new Uint8Array(g.length + 1); plus.set(g); assert.equal(unpack(plus), null);
  for (let i = 0; i < 3; i++) { const c = g.slice(); c[i] ^= 1; assert.equal(unpack(c), null, 'magic ' + i); }
  assert.equal(unpack(raw4({ K: 2 })), null); assert.equal(unpack(raw4({ K: 1 })), null);
  assert.equal(unpack(raw4({ M: 0, members: [], views: [] })), null);
  assert.equal(unpack(raw4({ M: 3 })), null); assert.equal(unpack(raw4({ M: 1 })), null);
  assert.equal(unpack(raw4({ coast: 101 })), null); assert.ok(unpack(raw4({ coast: 100 }))); assert.ok(unpack(raw4({ coast: 0 })));
  assert.equal(unpack(raw4({ views: [0, 4] })), null); assert.ok(unpack(raw4({ views: [3, 2] })));
  assert.equal(unpack(raw4({ lens: [A.length + 1, B.length] })), null); assert.equal(unpack(raw4({ lens: [A.length - 1, B.length] })), null);
  assert.equal(unpack(raw4({ lens: [0xffffffff, B.length] })), null); assert.equal(unpack(raw4({ lens: [A.length, B.length + 1] })), null);
  const badMember = A.slice(); badMember[0] ^= 1; assert.equal(unpack(raw4({ members: [badMember, B] })), null);
  assert.equal(unpack(raw4({ members: [A, pack(fm(2, 64, [0, 0]))] })), null); // a member with another K
  assert.equal(unpack(raw4({ members: [A, g] })), null); // a router inside a router
  assert.equal(unpack(raw4({ members: [A, pack(prod([MA()], [[[0, 0]], [[0, 1]]]))] })), null); // a fold inside a router
  assert.equal(unpack(new Uint8Array([...MAGIC4])), null);
  assert.ok(unpack(raw4({ members: [A], views: [0] })));
  assert.ok(unpack(raw4({ members: [A, pack(fm(3, 32, [0, 0, 0]))] }))); // members may differ in D: each reads its own bucket space
});
test('predict a broken router: null, never a throw', () => {
  const ok = rt([bias3([1, 0, 0]), bias3([0, 1, 0])], [0, 1], 0.15);
  assert.ok(predict(ok, [], 'x'));
  assert.equal(predict(ok, [], 42), null); assert.equal(predict(ok, [], undefined), null); assert.equal(predict(ok, [], null), null);
  assert.equal(predict(ok, null, 'x'), null);
  assert.equal(predict({ ...ok, views: [0] }, [], 'x'), null); assert.equal(predict({ ...ok, coast: 2 }, [], 'x'), null);
  assert.equal(predict({ ...ok, members: [bias3([1, 0, 0]), hm(3, 64, 2, { s1: 0 })] }, [], 'x'), null); // a member that cannot answer
  assert.equal(predict({ ...ok, members: [] , views: [] }, [], 'x'), null);
  assert.ok(predict({ K: 3, D: 64, scale: 1, bias: Int8Array.from([1, 0, 0]), w: new Int8Array(192) }, [], 'x')); // a plain femto ignores the text
});
test('router: a member that is certain to the last decimal (a probability of exactly zero) still gives a finite answer', () => {
  const certain = fm(3, 64, [127, 0, 0], { scale: 100 }); // probabilities [1, 0, 0]
  const lost = bias3([0, 0, 0]);
  assert.deepEqual(predict(certain, []).probs, [1, 0, 0]);
  const r = predict(rt([certain, lost]), [], 'x');
  assert.ok(r.probs.every(Number.isFinite)); assert.equal(r.top, 0); assert.ok(Math.abs(r.probs.reduce((a, b) => a + b, 0) - 1) < 1e-12);
  assert.ok(near(r.probs, refRoute([[1, 0, 0], [1 / 3, 1 / 3, 1 / 3]], 0.15)));
  // coasting with a member at probability zero: the certain one answers alone
  assert.deepEqual(predict(rt([certain, certain]), [], 'x').probs, [1, 0, 0]);
});
test('router coast threshold is stored as a whole percent: one that is not is refused', () => {
  const m = (c) => rt([bias3([1, 0, 0])], [0], c);
  for (const c of [0, 0.01, 0.07, 0.15, 0.29, 0.3, 0.57, 0.58, 1]) assert.ok(pack(m(c)), 'coast ' + c);
  for (const c of [0.155, 0.001, 0.0149, 0.999]) assert.equal(pack(m(c)), null, 'coast ' + c);
  for (const c of [0.07, 0.29, 0.57, 0.58]) assert.equal(unpack(pack(m(c))).coast, c);
});

// ---------------- FMT5: the stitch in a shared latent (round 7) ----------------
const rot2 = (c, s) => [c, -s, s, c]; // a 2 x 2 rotation, row-major
const I2 = () => [1, 0, 0, 1];
const flat = (K, H, scale, bias, w) => ({ K, D: H, scale, bias: Int8Array.from(bias), w: Int8Array.from(w) });
// a stitch of hidden members; every member has b1 only (w1 = 0) unless given, so its latent is the same for every text and can be worked by hand
const hmb = (K, D, H, b1, s1 = 1, over = {}) => hm(K, D, H, { s1, b1: I8(b1), ...over });
const st = ({ members, faces = members.map(() => 0), rots = members.map(() => I2()), head, mode = STITCH_ROTATE, K = members[0].K, H = members[0].H }) => ({ mode, K, D: members[0].D, H, faces, members, rots, head: head || flat(K, H, 1, new Array(K).fill(0), new Array(K * H).fill(0)) });
const smaxOf = (z) => { const mx = Math.max(...z), e = z.map((v) => Math.exp(v - mx)), t = e.reduce((a, b) => a + b, 0); return e.map((v) => v / t); };
const hand = () => st({
  members: [hmb(3, 4, 2, [8, -16], 0.125, { b2: I8([100, 0, 0]) }), hmb(3, 4, 2, [24, 32], 0.125, { w2: I8([9, 9, 9, 9, 9, 9]) })], // the members' own heads must not matter
  rots: [I2(), rot2(0, 1)], head: flat(3, 2, 0.5, [2, 0, -2], [4, 2, 0, 1, -2, 6]),
});
test('stitch: carried latents are averaged, then ReLU, then the shared head — worked by hand', () => {
  // a1 = [1, -2]; a2 = [3, 4] carried by the quarter turn = [-4, 3]; mean = [-1.5, 0.5]; ReLU = [0, 0.5]
  // z = 0.5 * ([2, 0, -2] + [4*0 + 2*0.5, 0*0 + 1*0.5, -2*0 + 6*0.5]) = [1.5, 0.25, 0.5]
  const p = predict(hand(), [], 'anything').probs;
  assert.ok(near(p, smaxOf([1.5, 0.25, 0.5])));
  assert.ok(near(predict(hand(), [999], 'other text').probs, p)); // the bucket list of the lane is ignored: the members read the text
  const r = predict(hand(), [], 'x'); assert.equal(r.top, 0); assert.ok(Math.abs(r.p - r.probs[0]) < 1e-15); assert.ok(Math.abs(r.margin - (r.probs[0] - r.probs[2])) < 1e-15);
  // the direction of the map matters: the transpose carries a2 to [4, -3]
  const T = hand(); T.rots = [I2(), rot2(0, -1)];
  // mean = [2.5, -2.5]; ReLU = [2.5, 0]; z = 0.5 * ([2, 0, -2] + [10, 0, -5])
  assert.ok(near(predict(T, [], 'x').probs, smaxOf([6, 0, -3.5])));
  // the shared latent is a MEAN: one member alone is not halved, three members are divided by three
  const one = st({ members: [hmb(3, 4, 2, [8, -16], 0.125)], head: flat(3, 2, 0.5, [2, 0, -2], [4, 2, 0, 1, -2, 6]) });
  assert.ok(near(predict(one, [], 'x').probs, smaxOf([0.5 * (2 + 4), 0.5 * (0 + 0), 0.5 * (-2 - 2)]))); // a = [1, -2] -> h = [1, 0]
  const three = st({ members: [hmb(3, 4, 2, [8, 0], 0.125), hmb(3, 4, 2, [16, 0], 0.125), hmb(3, 4, 2, [24, 0], 0.125)], head: flat(3, 2, 1, [0, 0, 0], [1, 0, 0, 0, 0, 0]) });
  assert.ok(near(predict(three, [], 'x').probs, smaxOf([2, 0, 0]))); // mean of 1, 2, 3
  // the members' scale s1 counts, the head's scale counts
  const S = hand(); S.members[0].s1 = 0.2; assert.ok(!near(predict(S, [], 'x').probs, predict(hand(), [], 'x').probs));
  const Q = hand(); Q.head = { ...Q.head, scale: 1 }; assert.ok(!near(predict(Q, [], 'x').probs, predict(hand(), [], 'x').probs));
});
test('stitch: matches an independent reference on random models, members read their own views, survives pack/unpack', () => {
  let seed = 11; const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const texts = ['fix the parser crash on empty input', 'Add support for streaming responses', 'docs: update README (typo)', 'the quick brown fox 42', ''];
  for (let t = 0; t < 8; t++) {
    const K = 2 + Math.floor(rnd() * 5), D = 8 + Math.floor(rnd() * 40), H = 1 + Math.floor(rnd() * 5), M = 1 + Math.floor(rnd() * 3);
    const rv = (n) => Int8Array.from({ length: n }, () => Math.floor(rnd() * 256) - 128);
    const members = Array.from({ length: M }, () => hm(K, D, H, { s1: Math.fround(0.005 + rnd() * 0.05), s2: 1, b1: rv(H), w1: rv(D * H), b2: rv(K), w2: rv(K * H) }));
    const rots = members.map(() => { // a random orthogonal matrix: a product of Givens rotations
      let R = Array.from({ length: H * H }, (_, i) => (i % (H + 1) === 0 ? 1 : 0));
      for (let g = 0; g < 6 && H > 1; g++) { const p = Math.floor(rnd() * H), q = (p + 1 + Math.floor(rnd() * (H - 1))) % H, a = rnd() * 6.28, c = Math.cos(a), s = Math.sin(a); const N = R.slice(); for (let k = 0; k < H; k++) { N[p * H + k] = c * R[p * H + k] - s * R[q * H + k]; N[q * H + k] = s * R[p * H + k] + c * R[q * H + k]; } R = N; }
      return Float32Array.from(R);
    });
    const faces = members.map(() => Math.floor(rnd() * 4));
    const m = { mode: STITCH_ROTATE, K, D, H, faces, members, rots, head: flat(K, H, Math.fround(0.01 + rnd() * 0.1), Array.from({ length: K }, () => Math.floor(rnd() * 20) - 10), Array.from({ length: K * H }, () => Math.floor(rnd() * 255) - 127)) };
    const u = unpack(pack(m));
    for (const tx of texts) {
      const u0 = new Array(H).fill(0);
      members.forEach((x, j) => {
        const a = Array.from({ length: H }, (_, q) => (x.b1[q] + viewFeatures(faces[j], tx, D).reduce((s, i) => s + x.w1[i * H + q], 0)) * x.s1);
        for (let k = 0; k < H; k++) for (let q = 0; q < H; q++) u0[k] += (rots[j][k * H + q] * a[q]) / M;
      });
      const h = u0.map((v) => Math.max(0, v));
      const z = Array.from({ length: K }, (_, k) => (m.head.bias[k] + h.reduce((s, v, q) => s + m.head.w[k * H + q] * v, 0)) * m.head.scale);
      const want = smaxOf(z);
      for (const mm of [m, u]) { const p = predict(mm, [], tx).probs; p.forEach((v, k) => assert.ok(Math.abs(v - want[k]) < 1e-9, 'trial ' + t + ' ' + tx)); }
    }
  }
});
test('stitch members read DIFFERENT views: the same words in another order give another answer', () => {
  const w = new Int8Array(16 * 2).map((_, i) => ((i * 37) % 11) - 5);
  const mk = (face) => st({ members: [hm(3, 16, 2, { s1: 0.3, w1: w, b1: I8([1, 1]) })], faces: [face], head: flat(3, 2, 0.4, [0, 0, 0], [3, -2, 1, 1, 2, -3]) });
  const a = predict(mk(1), [], 'fix it now').probs, b = predict(mk(1), [], 'now it fix').probs, c = predict(mk(0), [], 'fix it now').probs, d = predict(mk(0), [], 'now it fix').probs;
  assert.ok(!near(a, b)); // the order view sees the order
  assert.ok(!near(c, a)); // another view of the same text is another answer
  assert.ok(d.length === 3);
  for (const view of [2, 3]) assert.ok(predict(mk(view), [], 'fix it'));
});
test('stitch VOTE (the control): the members\' own answers averaged in the output lane; the maps and the head do nothing', () => {
  const w = new Int8Array(16 * 2).map((_, i) => ((i * 53) % 13) - 6);
  const A = hm(3, 16, 2, { s1: Math.fround(0.2), s2: Math.fround(0.3), w1: w, b1: I8([2, -1]), b2: I8([5, 0, 1]), w2: I8([3, -2, 1, 4, -1, 1]) });
  const B = hm(3, 16, 2, { s1: Math.fround(0.1), s2: Math.fround(0.2), w1: w.map((v) => -v), b1: I8([0, 3]), b2: I8([0, 4, 0]), w2: I8([-3, 2, 2, 2, 6, -1]) });
  const vt = st({ members: [A, B], faces: [0, 1], mode: STITCH_VOTE, rots: [rot2(0, 1), rot2(0, -1)], head: flat(3, 2, 1, [9, 9, 9], [9, 9, 9, 9, 9, 9]) });
  for (const tx of ['fix it now', 'add a thing']) {
    const pa = predict(A, viewFeatures(0, tx, 16)).probs, pb = predict(B, viewFeatures(1, tx, 16)).probs;
    assert.ok(near(predict(vt, [], tx).probs, pa.map((v, k) => (v + pb[k]) / 2)));
  }
  const alone = st({ members: [A], mode: STITCH_VOTE }); assert.ok(near(predict(alone, [], 'fix it now').probs, predict(A, viewFeatures(0, 'fix it now', 16)).probs));
  const u = unpack(pack(vt)); assert.equal(u.mode, STITCH_VOTE); assert.ok(near(predict(u, [], 'fix it now').probs, predict(vt, [], 'fix it now').probs));
});
test('pack/unpack a stitch: layout, round trip, maps stored as float32', () => {
  const m = hand(); m.faces = [1, 3];
  const b = pack(m);
  const la = pack(m.members[0]).length, lb = pack(m.members[1]).length, lh = pack(m.head).length;
  assert.equal(b.length, 8 + 5 + la + 16 + 5 + lb + 16 + 4 + lh);
  assert.deepEqual([...b.slice(0, 8)], [...MAGIC5, STITCH_ROTATE, 3, 2, 2]);
  const dv = new DataView(b.buffer);
  assert.equal(b[8], 1); assert.equal(dv.getUint32(9, true), la);
  assert.equal(dv.getFloat32(13 + la, true), 1); assert.equal(dv.getFloat32(13 + la + 4, true), 0); assert.equal(dv.getFloat32(13 + la + 12, true), 1);
  const o2 = 13 + la + 16;
  assert.equal(b[o2], 3); assert.equal(dv.getUint32(o2 + 1, true), lb);
  assert.equal(dv.getFloat32(o2 + 5 + lb, true), 0); assert.equal(dv.getFloat32(o2 + 5 + lb + 4, true), -1); assert.equal(dv.getFloat32(o2 + 5 + lb + 8, true), 1); assert.equal(dv.getFloat32(o2 + 5 + lb + 12, true), 0);
  const oh = o2 + 5 + lb + 16;
  assert.equal(dv.getUint32(oh, true), lh); assert.equal(b.length, oh + 4 + lh);
  const u = unpack(b);
  assert.equal(u.K, 3); assert.equal(u.D, 4); assert.equal(u.H, 2); assert.equal(u.mode, STITCH_ROTATE); assert.deepEqual(u.faces, [1, 3]); assert.equal(u.members.length, 2); assert.equal(u.rots.length, 2);
  assert.deepEqual([...u.rots[1]], [0, -1, 1, 0]); assert.deepEqual(u.head.K, 3); assert.equal(u.head.D, 2);
  assert.deepEqual([...pack(u)], [...b]);
  for (const t of ['fix it', 'it fix', '']) assert.ok(near(predict(u, [], t).probs, predict(m, [], t).probs));
  const sub = new Uint8Array(b.length + 3); sub.set(b, 3); assert.ok(unpack(sub.subarray(3)));
  const f32 = hand(); f32.rots[1] = rot2(Math.cos(0.3), Math.sin(0.3)); const back = unpack(pack(f32));
  assert.ok(back.rots[1].every((v, i) => v === Math.fround(f32.rots[1][i]))); // float32 on disk: exact to the float32 of the value
  assert.ok(unpack(pack(st({ members: Array.from({ length: 255 }, () => hm(2, 1, 1)), rots: Array.from({ length: 255 }, () => [1]), faces: Array.from({ length: 255 }, () => 0) }))).members.length === 255);
});
test('pack refuses each bad stitch on its own', () => {
  assert.ok(pack(hand()));
  const m = (over) => ({ ...hand(), ...over });
  const members2 = () => hand().members;
  const bad = [
    m({ mode: 2 }), m({ mode: -1 }), m({ mode: '0' }), m({ mode: undefined }),
    m({ K: 4 }), m({ K: 1 }), m({ D: 5 }), m({ H: 1 }), m({ H: 3 }),
    m({ members: [] , faces: [], rots: [] }), m({ members: null }), m({ members: [members2()[0], null] }),
    m({ members: [members2()[0], fm(3, 4, [0, 0, 0])] }), // a flat femto is not a hidden-layer member
    m({ members: [members2()[0], hmb(2, 4, 2, [0, 0])] }), // another K
    m({ members: [members2()[0], hmb(3, 5, 2, [0, 0])] }), // another D
    m({ members: [members2()[0], hmb(3, 4, 3, [0, 0, 0])] }), // another H
    m({ faces: [0] }), m({ faces: [0, 0, 0] }), m({ faces: [0, 4] }), m({ faces: [0, -1] }), m({ faces: [0, 1.5] }), m({ faces: ['0', 1] }), m({ faces: null }),
    m({ rots: [I2()] }), m({ rots: [I2(), I2(), I2()] }), m({ rots: null }), m({ rots: [I2(), null] }), m({ rots: [I2(), [1, 0, 0]] }), m({ rots: [I2(), [1, 0, 0, 1, 0]] }),
    m({ rots: [I2(), [1, 0, 0, 2]] }), m({ rots: [I2(), [1, 1, 0, 1]] }), m({ rots: [I2(), [NaN, 0, 0, 1]] }), m({ rots: [I2(), [Infinity, 0, 0, 1]] }), m({ rots: [I2(), [0, 0, 0, 0]] }), m({ rots: [I2(), [1, 0, 0, -2]] }),
    m({ head: null }), m({ head: flat(2, 2, 1, [0, 0], [0, 0, 0, 0]) }), m({ head: flat(3, 3, 1, [0, 0, 0], new Array(9).fill(0)) }), m({ head: flat(3, 2, 0, [0, 0, 0], new Array(6).fill(0)) }), m({ head: flat(3, 2, NaN, [0, 0, 0], new Array(6).fill(0)) }),
    m({ head: flat(3, 2, -1, [0, 0, 0], new Array(6).fill(0)) }), m({ head: flat(3, 2, 1, [0, 0], new Array(6).fill(0)) }), m({ head: flat(3, 2, 1, [0, 0, 0], new Array(5).fill(0)) }),
    m({ head: { ...flat(3, 2, 1, [0, 0, 0], new Array(6).fill(0)), bias: null } }), m({ head: { ...flat(3, 2, 1, [0, 0, 0], new Array(6).fill(0)), w: null } }),
    m({ head: hm(3, 2, 2) }), // the head is a flat femto
    m({ members: Array.from({ length: 256 }, () => hm(2, 1, 1)), rots: Array.from({ length: 256 }, () => [1]), faces: Array.from({ length: 256 }, () => 0), K: 2, D: 1, H: 1, head: flat(2, 1, 1, [0, 0], [0, 0]) }),
    m({ members: Array.from({ length: 2 }, () => hm(3, 4, 256)), rots: [[], []], H: 256 }),
    m({ members: [hmb(3, 4, 2, [0, 0]), hmb(3, 4, 2, [0, 0], 0)] }), // a member whose own scale is broken still packs? it must not: pack2 refuses it
  ];
  bad.forEach((b, i) => assert.equal(pack(b), null, 'bad #' + i));
});
test('a map must be orthogonal to within float32 rounding: the edges of the tolerance', () => {
  const tilt = (e) => [1, e, 0, 1], big = (c) => [c, 0, 0, c];
  assert.ok(pack({ ...hand(), rots: [I2(), tilt(0)] }));
  assert.ok(pack({ ...hand(), rots: [I2(), tilt(ORTHO_TOL)] })); assert.equal(pack({ ...hand(), rots: [I2(), tilt(ORTHO_TOL * 1.01)] }), null); // exactly on the edge is still a rotation
  assert.equal(ORTHO_TOL, 2 ** -10);
  // H = 255 is the most the header's one byte can say; 256 is refused even when its maps are perfect
  const idn = (n) => Array.from({ length: n * n }, (_, i) => (i % (n + 1) === 0 ? 1 : 0));
  const bigH = (n) => st({ members: [hm(2, 1, n)], rots: [idn(n)], head: flat(2, n, 1, [0, 0], new Array(2 * n).fill(0)) });
  assert.ok(pack(bigH(255))); assert.equal(unpack(pack(bigH(255))).H, 255); assert.equal(pack(bigH(256)), null);
  assert.ok(pack({ ...hand(), rots: [I2(), tilt(0.0009)] })); assert.equal(pack({ ...hand(), rots: [I2(), tilt(0.0011)] }), null);
  assert.ok(pack({ ...hand(), rots: [I2(), tilt(-0.0009)] })); assert.equal(pack({ ...hand(), rots: [I2(), tilt(-0.0011)] }), null);
  assert.ok(pack({ ...hand(), rots: [I2(), big(1.0004)] })); assert.equal(pack({ ...hand(), rots: [I2(), big(1.0006)] }), null);
  assert.ok(pack({ ...hand(), rots: [I2(), big(0.9996)] })); assert.equal(pack({ ...hand(), rots: [I2(), big(0.9994)] }), null);
  assert.ok(pack({ ...hand(), rots: [I2(), [0, 1, 1, 0]] })); // a reflection is orthogonal too
  assert.ok(pack({ ...hand(), rots: [I2(), [0.6, 0.8, -0.8, 0.6]] })); assert.equal(pack({ ...hand(), rots: [I2(), [0.6, 0.8, 0.8, 0.6]] }), null);
  assert.ok(pack({ ...hand(), rots: [I2(), [0.6, -0.8, 0.8, 0.6]] }));
  // a 3 x 3 where one pair of columns is the only thing wrong
  const e3 = () => [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const mk3 = (R) => st({ members: [hm(3, 4, 3), hm(3, 4, 3)], rots: [e3(), R] });
  assert.ok(pack(mk3(e3()))); assert.equal(pack(mk3([1, 0, 0, 0, 1, 0.01, 0, 0, 1])), null); assert.equal(pack(mk3([1, 0, 0.01, 0, 1, 0, 0, 0, 1])), null); assert.equal(pack(mk3([1, 0.01, 0, 0, 1, 0, 0, 0, 1])), null);
  assert.equal(pack(mk3([1, 0, 0, 0, 1, 0, 0.01, 0, 1])), null); assert.equal(pack(mk3([1, 0, 0, 0, 1, 0, 0, 0.01, 1])), null);
  assert.equal(pack(mk3([1, 0, 0, 0, 1, 0, 0, 0, 1.01])), null);
});
test('unpack refuses each bad stitch byte string on its own', () => {
  const b = pack(hand()), la = pack(hand().members[0]).length, lb = pack(hand().members[1]).length, lh = pack(hand().head).length;
  assert.ok(unpack(b));
  for (let n = 0; n < b.length; n++) assert.equal(unpack(b.slice(0, n)), null, 'len ' + n);
  const plus = new Uint8Array(b.length + 1); plus.set(b); assert.equal(unpack(plus), null);
  for (let i = 0; i < 3; i++) { const c = b.slice(); c[i] ^= 1; assert.equal(unpack(c), null, 'magic ' + i); }
  const at = (i, v) => { const c = b.slice(); c[i] = v; return c; };
  assert.equal(unpack(at(4, 2)), null); // mode
  assert.equal(unpack(at(5, 2)), null); assert.equal(unpack(at(5, 1)), null); assert.equal(unpack(at(5, 4)), null); // K must agree with the members and the head
  assert.equal(unpack(at(6, 0)), null); assert.equal(unpack(at(6, 1)), null); assert.equal(unpack(at(6, 3)), null); // M
  assert.equal(unpack(at(7, 1)), null); assert.equal(unpack(at(7, 3)), null); // H
  assert.equal(unpack(at(8, 4)), null); assert.ok(unpack(at(8, 2))); // a face outside 0..3
  const dv = new DataView(b.buffer);
  const lenAt = (o, n) => { const c = b.slice(); new DataView(c.buffer).setUint32(o, n, true); return c; };
  assert.equal(unpack(lenAt(9, la + 1)), null); assert.equal(unpack(lenAt(9, la - 1)), null); assert.equal(unpack(lenAt(9, 0xffffffff)), null);
  const oh = b.length - 4 - lh;
  assert.equal(dv.getUint32(oh, true), lh);
  assert.equal(unpack(lenAt(oh, lh + 1)), null); assert.equal(unpack(lenAt(oh, lh - 1)), null); assert.equal(unpack(lenAt(oh, 0xffffffff)), null); assert.equal(unpack(lenAt(oh, 0)), null);
  const o2 = 13 + la + 16;
  assert.equal(unpack(lenAt(o2 + 1, lb + 1)), null); assert.equal(unpack(lenAt(o2 + 1, 0xffffffff)), null);
  const badMember = b.slice(); badMember[13] ^= 1; assert.equal(unpack(badMember), null); // the first member's magic
  const flatMember = rawStitchWith(pack(fm(3, 4, [0, 0, 0])));
  assert.equal(unpack(flatMember), null); // a flat femto where a hidden member belongs
  const badRot = b.slice(); new DataView(badRot.buffer).setFloat32(13 + la, 2, true); assert.equal(unpack(badRot), null); // a map that is not orthogonal
  const nanRot = b.slice(); new DataView(nanRot.buffer).setFloat32(13 + la, NaN, true); assert.equal(unpack(nanRot), null);
  const hdHidden = rawStitch({ head: pack(hm(3, 2, 2)) }); assert.equal(unpack(hdHidden), null); // a hidden head
  const hdK = rawStitch({ head: pack(flat(2, 2, 1, [0, 0], [0, 0, 0, 0])) }); assert.equal(unpack(hdK), null);
  const hdD = rawStitch({ head: pack(flat(3, 3, 1, [0, 0, 0], new Array(9).fill(0))) }); assert.equal(unpack(hdD), null);
  assert.ok(unpack(rawStitch({})));
  assert.equal(unpack(new Uint8Array([...MAGIC5])), null);
  assert.equal(unpack(new Uint8Array(8)), null);
  // the maps are read from the bytes they sit in, even when the file is a view into a bigger buffer
  const pad = new Uint8Array(b.length + 5); pad.set(b, 5); assert.deepEqual([...unpack(pad.subarray(5)).rots[1]], [0, -1, 1, 0]);
  assert.equal(la > 0 && lb > 0, true);
});
// hand-built stitch bytes so a test can break exactly one thing
function rawStitch({ head = pack(flat(3, 2, 0.5, [2, 0, -2], [4, 2, 0, 1, -2, 6])), members = [pack(hmb(3, 4, 2, [10, -20], 0.1)), pack(hmb(3, 4, 2, [30, 40], 0.1))] }) {
  const parts = [Uint8Array.from([...MAGIC5, STITCH_ROTATE, 3, members.length, 2])];
  for (const mb of members) { const h = new Uint8Array(5); new DataView(h.buffer).setUint32(1, mb.length, true); const r = new Uint8Array(16); new DataView(r.buffer).setFloat32(0, 1, true); new DataView(r.buffer).setFloat32(12, 1, true); parts.push(h, mb, r); }
  const l = new Uint8Array(4); new DataView(l.buffer).setUint32(0, head.length, true); parts.push(l, head);
  const out = new Uint8Array(parts.reduce((a, q) => a + q.length, 0)); let o = 0; for (const q of parts) { out.set(q, o); o += q.length; } return out;
}
function rawStitchWith(first) { return rawStitch({ members: [first, pack(hmb(3, 4, 2, [30, 40], 0.1))] }); }
test('predict a broken stitch: null, never a throw', () => {
  assert.ok(predict(hand(), [], 'x'));
  assert.equal(predict(hand(), [], 42), null); assert.equal(predict(hand(), [], undefined), null); assert.equal(predict(hand(), [], null), null);
  assert.equal(predict(hand(), null, 'x'), null);
  assert.equal(predict({ ...hand(), faces: [0] }, [], 'x'), null); assert.equal(predict({ ...hand(), rots: [I2(), [1, 0, 0, 2]] }, [], 'x'), null);
  assert.equal(predict({ ...hand(), mode: 7 }, [], 'x'), null);
  assert.equal(predict({ ...hand(), members: [], faces: [], rots: [] }, [], 'x'), null);
  // a member that cannot answer: each way a hidden member can be broken
  const brk = (over) => { const h = hand(); h.members = [h.members[0], { ...h.members[1], ...over }]; return h; };
  for (const [name, over] of [['s1 0', { s1: 0 }], ['s1 NaN', { s1: NaN }], ['s1 negative', { s1: -1 }], ['no b1', { b1: null }], ['no w1', { w1: null }], ['b1 short', { b1: new Int8Array(1) }], ['w1 short', { w1: new Int8Array(7) }], ['w1 long', { w1: new Int8Array(9) }], ['b1 long', { b1: new Int8Array(3) }]]) assert.equal(predict(brk(over), [], 'x'), null, name);
  assert.ok(predict(brk({}), [], 'x'));
  // and in the vote control
  const v = { ...brk({ s1: 0 }), mode: STITCH_VOTE }; assert.equal(predict(v, [], 'x'), null);
  const v2 = { ...hand(), mode: STITCH_VOTE }; v2.members = [v2.members[0], { ...v2.members[1], s2: 0 }]; assert.equal(predict(v2, [], 'x'), null);
});
test('stitch is one door: pack and unpack dispatch on it, a router or fold is not mistaken for it', () => {
  const s = pack(hand());
  assert.deepEqual([...s.slice(0, 4)], [...MAGIC5]);
  assert.ok(unpack(s).faces !== undefined);
  const router = unpack(pack(rt([bias3([2, 0, 0]), fm(3, 32, [0, 1, 0])], [1, 3], 0.3)));
  assert.ok(router.faces === undefined && router.views !== undefined);
  assert.equal(unpack(new Uint8Array([0x46, 0x4d, 0x54, 0x36, 0, 0, 0, 0])), null); // "FMT6" is nothing
});

// ---------------- FMT6: the cube of independent views in a shared latent (round 8) ----------------
const nd = (view, D, H, b1, s1 = 1, over = {}) => ({ view, D, s1, b1: I8(b1), w1: new Int8Array(D * H), ...over });
const ownh = (b2, w2, s2 = 1) => ({ s2, b2: I8(b2), w2: I8(w2) });
const cb = ({ nodes, head, K = 3, mode = CUBE_MEAN, topo = 0, beta = 0, gamma = 0, coast = 0, rots, H = nodes[0].b1.length }) => {
  const m = { mode, K, H, topo, beta, gamma, coast, nodes };
  if (mode !== CUBE_VOTE) m.head = head || flat(K, H, 1, new Array(K).fill(0), new Array(K * H).fill(0));
  if (rots) m.rots = rots;
  return m;
};
const relu = (a) => a.map((v) => Math.max(0, v));
// an independent reference of the whole cube
function refCube(m, text) {
  const H = m.H, M = m.nodes.length;
  const lat = m.nodes.map((n) => { const idx = viewFeatures(n.view, text, n.D); return Array.from({ length: H }, (_, j) => (n.b1[j] + idx.reduce((s, i) => s + n.w1[i * H + j], 0)) * n.s1); });
  if (m.mode === CUBE_VOTE) { const ps = m.nodes.map((n, j) => smaxOf(Array.from({ length: m.K }, (_, k) => (n.own.b2[k] + relu(lat[j]).reduce((s, v, q) => s + n.own.w2[k * H + q] * v, 0)) * n.own.s2))); return Array.from({ length: m.K }, (_, k) => ps.reduce((a, p) => a + p[k], 0) / M); }
  const car = m.rots ? lat.map((a, j) => Array.from({ length: H }, (_, k) => a.reduce((s, v, q) => s + m.rots[j][k * H + q] * v, 0))) : lat;
  const dec = (h) => smaxOf(Array.from({ length: m.K }, (_, k) => (m.head.bias[k] + h.reduce((s, v, q) => s + m.head.w[k * H + q] * v, 0)) * m.head.scale));
  let w = new Array(M).fill(1 / M);
  if (m.mode === CUBE_GEP) {
    const E = car.map((a) => ent(dec(relu(a))));
    const g = E.map((e, j) => { const nb = []; for (let n = 0; n < M; n++) if (m.topo === 1 ? [1, 2, 4].some((b) => (j ^ b) === n) : n !== j) nb.push(n); return nb.length ? nb.reduce((s, n) => s + Math.abs(e - E[n]), 0) / nb.length : 0; });
    if (Math.max(...g) >= m.coast) w = smaxOf(E.map((e, j) => -m.beta * e - m.gamma * g[j]));
  }
  return dec(relu(Array.from({ length: H }, (_, k) => car.reduce((s, a, j) => s + w[j] * a[k], 0))));
}
const rec = (subject, files = '(none)', body = '(none)', by = 'human') => [subject, 'files: ' + files, 'body: ' + body, 'by: ' + by].join(' \u241f ');
const cubeHand = () => cb({ nodes: [nd(0, 4, 2, [8, -16], 0.125), nd(4, 4, 2, [24, 32], 0.125)], head: flat(3, 2, 0.5, [2, 0, -2], [4, 2, 0, 1, -2, 6]) });
test('cube MEAN: the mean of the latents, a ReLU, one shared head — worked by hand', () => {
  // a1 = [1, -2], a2 = [3, 4]; mean = [2, 1]; z = 0.5 * ([2, 0, -2] + [4*2 + 2*1, 0*2 + 1*1, -2*2 + 6*1]) = [6, 0.5, 0]
  const r = predict(cubeHand(), [], 'anything');
  assert.ok(near(r.probs, smaxOf([6, 0.5, 0])));
  assert.equal(r.top, 0); assert.ok(Math.abs(r.p - r.probs[0]) < 1e-15); assert.ok(Math.abs(r.margin - (r.probs[0] - r.probs[1])) < 1e-15);
  assert.ok(near(predict(cubeHand(), [999], 'other').probs, r.probs)); // the lane's bucket list is ignored: the nodes read the text
  // the ReLU is applied after the mean: [1, -2] and [-3, 0] average to [-1, -1] -> [0, 0], not the ReLU of each
  const m2 = cb({ nodes: [nd(0, 4, 2, [8, -16], 0.125), nd(0, 4, 2, [-24, 0], 0.125)], head: flat(3, 2, 1, [0, 0, 0], [1, 1, 0, 0, 0, 0]) });
  assert.ok(near(predict(m2, [], 'x').probs, smaxOf([0, 0, 0])));
  const S = cubeHand(); S.nodes[0].s1 = 0.25; assert.ok(!near(predict(S, [], 'x').probs, predict(cubeHand(), [], 'x').probs)); // each node's own scale counts
  const Q = cubeHand(); Q.head = { ...Q.head, scale: 1 }; assert.ok(!near(predict(Q, [], 'x').probs, predict(cubeHand(), [], 'x').probs));
  const one = cb({ nodes: [nd(0, 4, 2, [8, -16], 0.125)], head: flat(3, 2, 0.5, [2, 0, -2], [4, 2, 0, 1, -2, 6]) }); // one node is a plain femto with a head: a = [1, -2] -> h = [1, 0]
  assert.ok(near(predict(one, [], 'x').probs, smaxOf([3, 0, -2])));
});
test('cube: nodes read their own VIEW of a record; an independent view changes the answer', () => {
  const w = new Int8Array(64 * 2).map((_, i) => ((i * 7919) % 255) - 127);
  const mk = (view) => cb({ nodes: [nd(view, 64, 2, [1, 1], 0.004, { w1: w })], head: flat(3, 2, 0.4, [0, 0, 0], [3, -2, 1, 1, 2, -3]) });
  const a = rec('fix it now', 'M src/a.ts, M test/a.test.ts', 'because of a bug', 'bot'), b = rec('fix it now', 'M docs/a.md', 'because of a bug', 'bot');
  assert.ok(near(predict(mk(0), [], a).probs, predict(mk(0), [], b).probs)); // the subject view cannot see the files
  assert.ok(!near(predict(mk(4), [], a).probs, predict(mk(4), [], b).probs)); // the files view can
  assert.ok(!near(predict(mk(5), [], a).probs, predict(mk(5), [], b).probs)); // so can the shape view
  assert.ok(near(predict(mk(6), [], a).probs, predict(mk(6), [], b).probs)); // same body: the body view cannot
  assert.ok(!near(predict(mk(7), [], a).probs, predict(mk(7), [], rec('fix it now', 'M src/a.ts', 'because of a bug', 'human')).probs)); // the author view sees who
  assert.ok(!near(predict(mk(8), [], a).probs, predict(mk(8), [], b).probs)); // the union sees everything
  assert.ok(!near(predict(mk(1), [], 'fix it now').probs, predict(mk(1), [], 'now it fix').probs));
  for (const v of [2, 3]) assert.ok(predict(mk(v), [], 'fix it'));
});
test('cube matches an independent reference on random models in every mode, with and without maps, on both topologies, and survives pack/unpack', () => {
  let seed = 23; const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const texts = [rec('fix the parser crash', 'M src/parser.ts, A test/parser.test.ts', 'it threw on empty input', 'human'), rec('update dependency x to v2', 'M package.json, M pnpm-lock.yaml', '(none)', 'bot'), rec('add a docs page', 'A docs/guide.md', '(none)', 'human'), 'a plain subject', ''];
  const givens = (H) => { let R = Array.from({ length: H * H }, (_, i) => (i % (H + 1) === 0 ? 1 : 0)); for (let g = 0; g < 5 && H > 1; g++) { const p = Math.floor(rnd() * H), q = (p + 1 + Math.floor(rnd() * (H - 1))) % H, a = rnd() * 6.28, c = Math.cos(a), s = Math.sin(a), N = R.slice(); for (let k = 0; k < H; k++) { N[p * H + k] = c * R[p * H + k] - s * R[q * H + k]; N[q * H + k] = s * R[p * H + k] + c * R[q * H + k]; } R = N; } return Float32Array.from(R); };
  let trial = 0;
  for (const [mode, topo, withRots, M] of [[CUBE_MEAN, 0, false, 3], [CUBE_MEAN, 0, true, 3], [CUBE_GEP, 0, false, 4], [CUBE_GEP, 1, false, 8], [CUBE_GEP, 1, true, 8], [CUBE_VOTE, 0, false, 3], [CUBE_VOTE, 1, false, 8], [CUBE_MEAN, 1, false, 8]]) for (let rep = 0; rep < 3; rep++) {
    trial++;
    const K = 2 + Math.floor(rnd() * 5), H = 2 + Math.floor(rnd() * 5), rv = (n) => Int8Array.from({ length: n }, () => Math.floor(rnd() * 256) - 128);
    const nodes = Array.from({ length: M }, (_, j) => { const D = 8 + Math.floor(rnd() * 40); const n = { view: j % 9, D, s1: Math.fround(0.005 + rnd() * 0.04), b1: rv(H), w1: rv(D * H) }; if (mode === CUBE_VOTE) n.own = { s2: Math.fround(0.01 + rnd() * 0.05), b2: rv(K), w2: rv(K * H) }; return n; });
    const m = { mode, K, H, topo, beta: Math.floor(rnd() * 30) / 8, gamma: Math.floor(rnd() * 30) / 8, coast: Math.floor(rnd() * 30) / 100, nodes };
    if (mode !== CUBE_VOTE) m.head = flat(K, H, Math.fround(0.01 + rnd() * 0.05), Array.from({ length: K }, () => Math.floor(rnd() * 20) - 10), Array.from({ length: K * H }, () => Math.floor(rnd() * 255) - 127));
    if (withRots) m.rots = nodes.map(() => givens(H));
    const u = unpack(pack(m));
    assert.ok(u, 'unpack ' + trial);
    for (const tx of texts) { const want = refCube(m, tx); for (const mm of [m, u]) predict(mm, [], tx).probs.forEach((v, k) => assert.ok(Math.abs(v - want[k]) < 1e-9, 'trial ' + trial + ' ' + tx)); }
  }
});
test('cube GEP: coasts while the entropy surface is flat, intervenes when it steepens — worked on two nodes', () => {
  // K = 2, head = identity on the 2 units: node decodes softmax([a0, a1] after ReLU)
  const head = flat(2, 2, 1, [0, 0], [1, 0, 0, 1]);
  const m = (coast, beta, gamma = 0) => cb({ K: 2, nodes: [nd(0, 4, 2, [24, 0], 0.125), nd(0, 4, 2, [2, 0], 0.125)], head, mode: CUBE_GEP, beta, gamma, coast }); // a = [3, 0] (sure) and [0.25, 0] (unsure)
  const pa = smaxOf([3, 0]), pb = smaxOf([0.25, 0]), Ea = ent(pa), Eb = ent(pb), g = Math.abs(Ea - Eb);
  assert.ok(g > 0.4 && g < 0.9);
  const mean = predict(cb({ K: 2, nodes: m(0, 0).nodes, head, mode: CUBE_MEAN }), [], 'x').probs;
  assert.ok(near(mean, smaxOf([1.625, 0])));
  assert.ok(near(predict(m(Math.round(g * 100) / 100 + 0.01, 8), [], 'x').probs, mean)); // the surface is flatter than the coasting threshold: the plain mean, whatever beta says
  const steep = predict(m(Math.floor(g * 100) / 100, 4), [], 'x').probs; // intervenes: w = softmax(-4 * [Ea, Eb])
  const w = smaxOf([-4 * Ea, -4 * Eb]);
  assert.ok(near(steep, smaxOf([w[0] * 3 + w[1] * 0.25, 0])));
  assert.ok(steep[0] > mean[0]); // the sure node counts for more
  assert.ok(near(predict(m(0, 0, 8), [], 'x').probs, mean)); // beta 0 and gamma the same for both nodes: equal weights again
  assert.ok(near(predict(m(0, 0), [], 'x').probs, mean));
  assert.ok(near(predict(m(0, 0.5), [], 'x').probs, predict(cb({ K: 2, nodes: m(0, 0).nodes, head, mode: CUBE_GEP, beta: 0.5, coast: 0 }), [], 'x').probs));
  // gamma: the node that sits far from its neighbours on the surface counts for less. Three nodes: two alike, one far.
  const three = (gamma) => cb({ K: 2, nodes: [nd(0, 4, 2, [24, 0], 0.125), nd(0, 4, 2, [23, 0], 0.125), nd(0, 4, 2, [1, 0], 0.125)], head, mode: CUBE_GEP, beta: 0, gamma, coast: 0 });
  const p0 = predict(three(0), [], 'x').probs[0], p4 = predict(three(4), [], 'x').probs[0];
  assert.ok(p4 > p0); // the outlier (the unsure one) is down-weighted, so the answer moves toward the two sure nodes
  assert.ok(near(predict(three(4), [], 'x').probs, refCube(three(4), 'x')));
});
test('cube topology: on the cube a node has three neighbours (v^1, v^2, v^4); with topo 0 every other node is one', () => {
  let seed = 3; const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const rv = (n) => Int8Array.from({ length: n }, () => Math.floor(rnd() * 100) - 50);
  const nodes = Array.from({ length: 8 }, (_, j) => ({ view: 0, D: 16, s1: 0.05, b1: rv(2), w1: rv(32) }));
  const mk = (topo) => cb({ K: 3, nodes, head: flat(3, 2, 0.1, [1, 0, -1], [30, -20, 5, 10, -15, 25]), mode: CUBE_GEP, topo, beta: 6, gamma: 5, coast: 0 });
  const a = predict(mk(1), [], 'x').probs, b = predict(mk(0), [], 'x').probs;
  assert.ok(!near(a, b)); // the topology changes who the neighbours are, so the surface and the weights differ
  assert.ok(near(a, refCube(mk(1), 'x'))); assert.ok(near(b, refCube(mk(0), 'x')));
  assert.ok(predict(cb({ K: 3, nodes: nodes.slice(0, 1), head: flat(3, 2, 0.1, [1, 0, -1], new Array(6).fill(1)), mode: CUBE_GEP, beta: 3, gamma: 3, coast: 0 }), [], 'x')); // a lone node has no neighbours: no gradient, no failure
});
test('cube with maps: each latent is carried by its orthogonal map before the mean (and before the surface is read)', () => {
  const m = cb({ nodes: [nd(0, 4, 2, [8, -16], 0.125), nd(0, 4, 2, [24, 32], 0.125)], rots: [[1, 0, 0, 1], [0, -1, 1, 0]], head: flat(3, 2, 0.5, [2, 0, -2], [4, 2, 0, 1, -2, 6]) });
  // a1 = [1, -2]; a2 = [3, 4] carried by the quarter turn = [-4, 3]; mean = [-1.5, 0.5]; ReLU = [0, 0.5]; z = 0.5 * ([2, 0, -2] + [1, 0.5, 3])
  assert.ok(near(predict(m, [], 'x').probs, smaxOf([1.5, 0.25, 0.5])));
  const T = { ...m, rots: [[1, 0, 0, 1], [0, 1, -1, 0]] }; // the transpose carries a2 to [4, -3]
  assert.ok(near(predict(T, [], 'x').probs, smaxOf([6, 0, -3.5])));
});
test('cube VOTE (the control): every node through its OWN head, answers averaged in the output lane', () => {
  const m = cb({ K: 3, mode: CUBE_VOTE, nodes: [nd(0, 4, 2, [8, -16], 0.125, { own: ownh([1, 0, 0], [1, 0, 0, 1, 0, 0], 0.5) }), nd(0, 4, 2, [24, 32], 0.125, { own: ownh([0, 2, 0], [0, 0, 1, 0, 1, 1], 1) })] });
  // node 1: a = [1, -2] -> h = [1, 0]: z = 0.5 * ([1, 0, 0] + [1, 0, 0]) = [1, 0, 0]; node 2: a = [3, 4]: z = [0, 2, 0] + [0, 3, 7] = [0, 5, 7]
  const p1 = smaxOf([1, 0, 0]), p2 = smaxOf([0, 5, 7]);
  assert.ok(near(predict(m, [], 'x').probs, p1.map((v, k) => (v + p2[k]) / 2)));
  const w = new Int8Array(16 * 2).map((_, i) => ((i * 53) % 13) - 6);
  const v2 = cb({ K: 3, mode: CUBE_VOTE, nodes: [nd(0, 16, 2, [3, -1], 0.2, { w1: w, own: ownh([5, 0, 1], [3, -2, 1, 4, -1, 1], 0.3) }), nd(1, 16, 2, [0, 3], 0.1, { w1: w.map((x) => -x), own: ownh([0, 4, 0], [-3, 2, 2, 2, 6, -1], 0.2) })] });
  for (const tx of ['fix it now', 'add a thing']) assert.ok(near(predict(v2, [], tx).probs, refCube(v2, tx)));
});
test('pack/unpack a cube: layout, round trip, beta and gamma in eighths, coast in percent, maps as float32', () => {
  const m = cubeHand(); m.mode = CUBE_GEP; m.beta = 2.5; m.gamma = 0.125; m.coast = 0.07; m.topo = 0; m.nodes[1].view = 7; m.rots = [[1, 0, 0, 1], [0, -1, 1, 0]];
  const b = pack(m), ln = 7 + 2 + 2 * 4, hn = pack(m.head).length;
  assert.equal(b.length, 13 + 2 * (ln + 16) + 4 + hn);
  assert.deepEqual([...b.slice(0, 13)], [...MAGIC6, CUBE_GEP, 3, 2, 2, 0, 20, 1, 7, 1]);
  const dv = new DataView(b.buffer);
  assert.equal(b[13], 0); assert.equal(dv.getUint16(14, true), 4); assert.equal(dv.getFloat32(16, true), 0.125);
  assert.deepEqual([...b.slice(20, 22)], [8, 240]); assert.equal(b[13 + ln + 16], 7);
  assert.equal(dv.getFloat32(13 + ln, true), 1); assert.equal(dv.getFloat32(13 + ln + 4, true), 0); assert.equal(dv.getFloat32(13 + ln + 8, true), 0); assert.equal(dv.getFloat32(13 + ln + 12, true), 1);
  assert.equal(dv.getFloat32(13 + 2 * ln + 16 + 4, true), -1);
  const u = unpack(b);
  assert.equal(u.mode, CUBE_GEP); assert.equal(u.K, 3); assert.equal(u.H, 2); assert.equal(u.topo, 0); assert.equal(u.beta, 2.5); assert.equal(u.gamma, 0.125); assert.equal(u.coast, 0.07); assert.equal(u.nodes.length, 2); assert.equal(u.nodes[1].view, 7); assert.equal(u.nodes[0].D, 4);
  assert.deepEqual([...u.rots[1]], [0, -1, 1, 0]); assert.equal(u.head.K, 3);
  assert.deepEqual([...pack(u)], [...b]);
  for (const t of ['fix it', rec('a', 'M b.ts')]) assert.ok(near(predict(u, [], t).probs, predict(m, [], t).probs));
  const sub = new Uint8Array(b.length + 3); sub.set(b, 3); assert.ok(unpack(sub.subarray(3)));
  const plain = cubeHand(); plain.beta = 0; plain.gamma = 0; const pu = unpack(pack(plain)); assert.equal(pu.rots, undefined); assert.equal(pack(plain)[12], 0);
  const v = cb({ K: 3, mode: CUBE_VOTE, nodes: [nd(0, 4, 2, [8, -16], 0.125, { own: ownh([1, 0, 0], [1, 0, 0, 1, 0, 0], 0.5) })] }), vb = pack(v);
  assert.equal(vb.length, 13 + 7 + 2 + 8 + 4 + 3 + 6); assert.equal(vb[4], CUBE_VOTE);
  const vu = unpack(vb); assert.equal(vu.head, undefined); assert.equal(vu.nodes[0].own.s2, 0.5); assert.deepEqual([...vu.nodes[0].own.b2], [1, 0, 0]); assert.deepEqual([...vu.nodes[0].own.w2], [1, 0, 0, 1, 0, 0]); assert.deepEqual([...pack(vu)], [...vb]);
  assert.ok(unpack(pack(cb({ K: 2, nodes: Array.from({ length: 255 }, () => nd(0, 1, 1, [0])), head: flat(2, 1, 1, [0, 0], [0, 0]) }))).nodes.length === 255);
});
test('pack refuses each bad cube on its own', () => {
  const ok = () => cubeHand();
  assert.ok(pack(ok()));
  const m = (over) => ({ ...ok(), ...over });
  const bad = [
    m({ mode: 3 }), m({ mode: -1 }), m({ mode: '0' }), m({ mode: undefined }), m({ K: 1 }), m({ K: 256 }), m({ H: 3 }), m({ H: 0 }), m({ H: 256 }), m({ H: 1.5 }),
    m({ topo: 2 }), m({ topo: undefined }), m({ topo: 1 }), // the cube topology needs eight nodes
    m({ nodes: [] }), m({ nodes: null }), m({ nodes: [ok().nodes[0], null] }), m({ nodes: Array.from({ length: 256 }, () => nd(0, 1, 2, [0, 0])) }),
    m({ nodes: [ok().nodes[0], nd(9, 4, 2, [0, 0])] }), m({ nodes: [ok().nodes[0], nd(-1, 4, 2, [0, 0])] }), m({ nodes: [ok().nodes[0], nd(1.5, 4, 2, [0, 0])] }), m({ nodes: [ok().nodes[0], nd('0', 4, 2, [0, 0])] }),
    m({ nodes: [ok().nodes[0], nd(0, 0, 2, [0, 0])] }), m({ nodes: [ok().nodes[0], nd(0, 65536, 2, [0, 0], 1, { w1: new Int8Array(0) })] }), m({ nodes: [ok().nodes[0], nd(0, 2.5, 2, [0, 0])] }),
    m({ nodes: [ok().nodes[0], nd(0, 4, 2, [0, 0], 0)] }), m({ nodes: [ok().nodes[0], nd(0, 4, 2, [0, 0], NaN)] }), m({ nodes: [ok().nodes[0], nd(0, 4, 2, [0, 0], -1)] }),
    m({ nodes: [ok().nodes[0], nd(0, 4, 2, [0, 0, 0])] }), m({ nodes: [ok().nodes[0], nd(0, 4, 2, [0, 0], 1, { w1: new Int8Array(7) })] }), m({ nodes: [ok().nodes[0], nd(0, 4, 2, [0, 0], 1, { b1: null })] }), m({ nodes: [ok().nodes[0], nd(0, 4, 2, [0, 0], 1, { w1: null })] }),
    m({ nodes: [ok().nodes[0], nd(0, 4, 2, [0, 0], 1, { own: ownh([0, 0, 0], [0, 0, 0, 0, 0, 0]) })] }), // an own head outside VOTE mode
    m({ beta: -0.125 }), m({ beta: 0.1 }), m({ beta: 32 }), m({ beta: NaN }), m({ beta: '1' }), m({ gamma: -1 }), m({ gamma: 0.3 }), m({ gamma: 32 }),
    m({ coast: -0.01 }), m({ coast: 1.01 }), m({ coast: 0.155 }), m({ coast: NaN }), m({ coast: '0.1' }), m({ coast: undefined }),
    m({ rots: [[1, 0, 0, 1]] }), m({ rots: [[1, 0, 0, 1], [1, 0, 0, 2]] }), m({ rots: [[1, 0, 0, 1], [1, 0, 0]] }), m({ rots: [[1, 0, 0, 1], [NaN, 0, 0, 1]] }), m({ rots: null }),
    m({ head: null }), m({ head: undefined }), m({ head: flat(2, 2, 1, [0, 0], [0, 0, 0, 0]) }), m({ head: flat(3, 3, 1, [0, 0, 0], new Array(9).fill(0)) }), m({ head: flat(3, 2, 0, [0, 0, 0], new Array(6).fill(0)) }), m({ head: hm(3, 2, 2) }),
    m({ head: { ...flat(3, 2, 1, [0, 0, 0], new Array(6).fill(0)), bias: null } }), m({ head: flat(3, 2, 1, [0, 0], new Array(6).fill(0)) }), m({ head: flat(3, 2, 1, [0, 0, 0], new Array(5).fill(0)) }),
    cb({ K: 3, mode: CUBE_VOTE, nodes: [nd(0, 4, 2, [0, 0])] }), // VOTE needs an own head per node
    cb({ K: 3, mode: CUBE_VOTE, nodes: [nd(0, 4, 2, [0, 0], 1, { own: ownh([0, 0], [0, 0, 0, 0, 0, 0]) })] }), cb({ K: 3, mode: CUBE_VOTE, nodes: [nd(0, 4, 2, [0, 0], 1, { own: ownh([0, 0, 0], [0, 0, 0, 0, 0]) })] }), cb({ K: 3, mode: CUBE_VOTE, nodes: [nd(0, 4, 2, [0, 0], 1, { own: { ...ownh([0, 0, 0], new Array(6).fill(0)), s2: 0 } })] }),
    { ...cb({ K: 3, mode: CUBE_VOTE, nodes: [nd(0, 4, 2, [0, 0], 1, { own: ownh([0, 0, 0], new Array(6).fill(0)) })] }), head: flat(3, 2, 1, [0, 0, 0], new Array(6).fill(0)) }, // VOTE carries no shared head
    { ...cb({ K: 3, mode: CUBE_VOTE, nodes: [nd(0, 4, 2, [0, 0], 1, { own: ownh([0, 0, 0], new Array(6).fill(0)) })] }), rots: [[1, 0, 0, 1]] },
  ];
  bad.forEach((b, i) => assert.equal(pack(b), null, 'bad #' + i));
  // the edges that ARE allowed
  for (const v of [0, 0.125, 31.875, 1]) assert.ok(pack(m({ beta: v })) && pack(m({ gamma: v })), 'eighth ' + v);
  for (const c of [0, 0.01, 0.07, 1]) assert.ok(pack(m({ coast: c })));
  assert.ok(pack(m({ nodes: [ok().nodes[0], nd(8, 4, 2, [0, 0])] }))); assert.ok(pack(m({ nodes: [ok().nodes[0], nd(0, 65535, 2, [0, 0])], H: 2 })));
  assert.ok(pack(cb({ K: 3, topo: 1, nodes: Array.from({ length: 8 }, () => nd(0, 4, 2, [0, 0])) })));
  assert.equal(pack(cb({ K: 3, topo: 1, nodes: Array.from({ length: 7 }, () => nd(0, 4, 2, [0, 0])) })), null); assert.equal(pack(cb({ K: 3, topo: 1, nodes: Array.from({ length: 9 }, () => nd(0, 4, 2, [0, 0])) })), null);
  assert.ok(pack(cb({ K: 3, H: 255, nodes: [nd(0, 1, 255, new Array(255).fill(0))], head: flat(3, 255, 1, [0, 0, 0], new Array(765).fill(0)) })));
});
test('unpack refuses each bad cube byte string on its own', () => {
  const m = cubeHand(); m.mode = CUBE_GEP; m.beta = 2; m.gamma = 1; m.coast = 0.1; m.rots = [[1, 0, 0, 1], [0, -1, 1, 0]];
  const b = pack(m), ln = 7 + 2 + 2 * 4, hn = pack(m.head).length;
  assert.ok(unpack(b));
  for (let n = 0; n < b.length; n++) assert.equal(unpack(b.slice(0, n)), null, 'len ' + n);
  const plus = new Uint8Array(b.length + 1); plus.set(b); assert.equal(unpack(plus), null);
  for (let i = 0; i < 4; i++) { const c = b.slice(); c[i] ^= 1; assert.equal(unpack(c), null, 'magic ' + i); }
  const at = (i, v) => { const c = b.slice(); c[i] = v; return c; };
  assert.equal(unpack(at(4, 3)), null); assert.ok(unpack(at(4, CUBE_MEAN))); // mode
  assert.equal(unpack(at(5, 1)), null); assert.equal(unpack(at(5, 4)), null); // K must agree with the head
  assert.equal(unpack(at(6, 0)), null); assert.equal(unpack(at(6, 1)), null); assert.equal(unpack(at(6, 3)), null); // M
  assert.equal(unpack(at(7, 1)), null); assert.equal(unpack(at(7, 3)), null); assert.equal(unpack(at(7, 0)), null); // H
  assert.equal(unpack(at(8, 2)), null); assert.equal(unpack(at(8, 1)), null); // topo 1 needs eight nodes
  assert.ok(unpack(at(9, 255))); assert.equal(unpack(at(9, 255)).beta, 31.875); assert.equal(unpack(at(10, 3)).gamma, 0.375); // beta and gamma: any byte is a number of eighths
  assert.equal(unpack(at(11, 101)), null); assert.ok(unpack(at(11, 100))); // coast
  assert.equal(unpack(at(12, 0)), null); // the maps are there but the header says they are not: the bytes no longer add up
  assert.equal(unpack(at(13, 9)), null); assert.ok(unpack(at(13, 8))); // a view
  const dv0 = new DataView(b.buffer); assert.equal(dv0.getUint16(14, true), 4);
  const D = (n) => { const c = b.slice(); new DataView(c.buffer).setUint16(14, n, true); return c; };
  assert.equal(unpack(D(3)), null); assert.equal(unpack(D(5)), null); assert.equal(unpack(D(0)), null); assert.equal(unpack(D(65535)), null);
  const f32 = (i, v) => { const c = b.slice(); new DataView(c.buffer).setFloat32(i, v, true); return c; };
  assert.equal(unpack(f32(16, 0)), null); assert.equal(unpack(f32(16, NaN)), null); // a node's scale
  assert.equal(unpack(f32(13 + ln, 2)), null); assert.equal(unpack(f32(13 + ln, NaN)), null); // a map that is not orthogonal
  const hl = b.length - 4 - hn; assert.equal(new DataView(b.buffer).getUint32(hl, true), hn);
  const len = (n) => { const c = b.slice(); new DataView(c.buffer).setUint32(hl, n, true); return c; };
  assert.equal(unpack(len(hn + 1)), null); assert.equal(unpack(len(hn - 1)), null); assert.equal(unpack(len(0)), null); assert.equal(unpack(len(0xffffffff)), null);
  const hm0 = b.slice(); hm0[hl + 4] ^= 1; assert.equal(unpack(hm0), null); // the head's own magic
  const hdHidden = pack(hm(3, 2, 2)), swap = new Uint8Array(hl + 4 + hdHidden.length); swap.set(b.slice(0, hl)); new DataView(swap.buffer).setUint32(hl, hdHidden.length, true); swap.set(hdHidden, hl + 4); assert.equal(unpack(swap), null);
  assert.equal(unpack(new Uint8Array([...MAGIC6])), null); assert.equal(unpack(new Uint8Array(13)), null);
  const v = pack(cb({ K: 3, mode: CUBE_VOTE, nodes: [nd(0, 4, 2, [8, -16], 0.125, { own: ownh([1, 0, 0], [1, 0, 0, 1, 0, 0], 0.5) })] }));
  assert.ok(unpack(v)); for (let n = 0; n < v.length; n++) assert.equal(unpack(v.slice(0, n)), null, 'vote len ' + n);
  const vp = new Uint8Array(v.length + 2); vp.set(v); assert.equal(unpack(vp), null);
  const own0 = v.slice(); new DataView(own0.buffer).setFloat32(13 + 7 + 2 + 8, 0, true); assert.equal(unpack(own0), null);
});
test('predict a broken cube: null, never a throw', () => {
  const ok = cubeHand();
  assert.ok(predict(ok, [], 'x'));
  assert.equal(predict(ok, [], 42), null); assert.equal(predict(ok, [], undefined), null); assert.equal(predict(ok, [], null), null); assert.equal(predict(ok, null, 'x'), null);
  assert.equal(predict({ ...ok, mode: 9 }, [], 'x'), null); assert.equal(predict({ ...ok, nodes: [] }, [], 'x'), null); assert.equal(predict({ ...ok, rots: [[1, 0, 0, 1], [1, 0, 0, 3]] }, [], 'x'), null);
  const brk = (over) => ({ ...ok, nodes: [ok.nodes[0], { ...ok.nodes[1], ...over }] });
  for (const [name, over] of [['s1 0', { s1: 0 }], ['no b1', { b1: null }], ['no w1', { w1: null }], ['b1 short', { b1: new Int8Array(1) }], ['w1 short', { w1: new Int8Array(7) }], ['bad view', { view: 12 }]]) assert.equal(predict(brk(over), [], 'x'), null, name);
});
test('cube is one door: pack and unpack dispatch on it, nothing else is mistaken for it', () => {
  assert.deepEqual([...pack(cubeHand()).slice(0, 4)], [...MAGIC6]);
  assert.ok(unpack(pack(cubeHand())).nodes !== undefined);
  assert.ok(unpack(pack(hand())).nodes === undefined && unpack(pack(hand())).faces !== undefined);
  assert.equal(unpack(new Uint8Array([0x46, 0x4d, 0x54, 0x37, 0, 0, 0, 0])), null);
});
test('cube GEP: a gradient exactly on the coasting threshold already counts as steep', () => {
  // K = H = 4, identity head. Node A decodes to a uniform answer (entropy exactly 1), node C to two labels (exactly 0.5), node B to one (exactly 0). On all-pairs neighbours the gradients are
  // 0.75, 0.5, 0.75: the steepest is exactly 0.75, and the coasting threshold is 0.75
  const id4 = flat(4, 4, 1, [0, 0, 0, 0], [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const mk = (coast, mode = CUBE_GEP) => cb({ K: 4, nodes: [nd(0, 4, 4, [0, 0, 0, 0], 8), nd(0, 4, 4, [127, 127, 0, 0], 8), nd(0, 4, 4, [0, 0, 127, 0], 8)], head: id4, mode, beta: 3, gamma: 0, coast });
  const mean = predict(mk(0, CUBE_MEAN), [], 'x').probs, on = predict(mk(0.75), [], 'x').probs;
  assert.ok(near(on, refCube(mk(0.75), 'x'))); assert.ok(!near(on, mean)); // on the edge the centre intervenes (the sure node B takes over)
  assert.ok(near(predict(mk(0.76), [], 'x').probs, mean)); // a hair above: the surface is flat, the plain mean
  assert.ok(near(predict(mk(0.74), [], 'x').probs, on));
});
test('a VOTE cube is refused on its own bad shapes too (no shared head to catch them)', () => {
  const vote = (K, H, extra = {}) => cb({ K, H, mode: CUBE_VOTE, nodes: [nd(0, 1, H, new Array(H).fill(0), 1, { own: ownh(new Array(K).fill(0), new Array(K * H).fill(0)) })], ...extra });
  assert.ok(pack(vote(3, 2)));
  assert.equal(pack(vote(1, 2)), null); // one label is not a choice
  assert.equal(pack(vote(3, 0)), null); // no latent at all
  assert.equal(pack(vote(3, 256)), null); // the header's one byte cannot say it
  assert.ok(pack(vote(3, 255))); assert.ok(pack(vote(2, 1)));
  assert.equal(pack(vote(256, 2)), null);
});

// ---------------- FMT7: the OPEN cube — a vertex may itself be a cube (round 9) ----------------
const op = ({ nodes, head, K = 3, mode = CUBE_MEAN, topo = 0, beta = 0, gamma = 0, coast = 0, H = 2 }) => ({ open: 1, mode, K, H, topo, beta, gamma, coast, nodes, head: head || flat(K, H, 1, new Array(K).fill(0), new Array(K * H).fill(0)) });
const sc = (...leaves) => ({ nodes: leaves });
// an independent reference: loops, no shared code with the kernel
function refOpen(m, text) {
  const H = m.H, K = m.K;
  const dec = (h) => smaxOf(Array.from({ length: K }, (_, k) => { let z = m.head.bias[k]; for (let q = 0; q < H; q++) z += m.head.w[k * H + q] * h[q]; return z * m.head.scale; }));
  const lat = (n) => { const idx = viewFeatures(n.view, text, n.D), a = []; for (let j = 0; j < H; j++) { let z = n.b1[j]; for (const i of idx) z += n.w1[i * H + j]; a.push(z * n.s1); } return a; };
  const comb = (ls) => {
    const M = ls.length; let w = new Array(M).fill(1 / M);
    if (m.mode === CUBE_GEP) {
      const E = ls.map((a) => ent(dec(relu(a))));
      const g = []; for (let j = 0; j < M; j++) { const nb = []; for (let n = 0; n < M; n++) if (m.topo === 1 && M === 8 ? [1, 2, 4].some((b) => (j ^ b) === n) : n !== j) nb.push(n); let t = 0; for (const n of nb) t += Math.abs(E[j] - E[n]); g.push(nb.length ? t / nb.length : NaN); }
      if (Math.max(...g) >= m.coast) w = smaxOf(E.map((e, j) => -m.beta * e - m.gamma * g[j]));
    }
    const out = new Array(H).fill(0); for (let j = 0; j < M; j++) for (let k = 0; k < H; k++) out[k] += w[j] * ls[j][k]; return out;
  };
  return dec(relu(comb(m.nodes.map((v) => (v.nodes ? comb(v.nodes.map(lat)) : lat(v))))));
}
const openHand = () => op({ nodes: [nd(0, 4, 2, [8, -16], 0.125), sc(nd(11, 4, 2, [24, 32], 0.125), nd(12, 4, 2, [-8, 0], 0.125))], head: flat(3, 2, 0.5, [2, 0, -2], [4, 2, 0, 1, -2, 6]) });
test('open cube MEAN: a sub-cube vertex is the mean of its leaves, then the top mean, a ReLU, one head — worked by hand', () => {
  // leaf a = [1, -2]; sub-cube leaves [3, 4] and [-1, 0] -> [1, 2]; top mean = [1, 0]; z = 0.5 * ([2, 0, -2] + [4, 0, -2]) = [3, 0, -2]
  const r = predict(openHand(), [], 'anything');
  assert.ok(near(r.probs, smaxOf([3, 0, -2])));
  assert.equal(r.top, 0); assert.ok(near(predict(openHand(), [7], 'other').probs, r.probs));
  // the same leaves as three FLAT vertices give another answer: [1, -2], [3, 4], [-1, 0] -> mean [1, 2/3]
  const flat3 = op({ nodes: [nd(0, 4, 2, [8, -16], 0.125), nd(11, 4, 2, [24, 32], 0.125), nd(12, 4, 2, [-8, 0], 0.125)], head: openHand().head });
  assert.ok(near(predict(flat3, [], 'x').probs, smaxOf([0.5 * (6 + 4 / 3), 0.5 * (2 / 3), 0])));
  const one = op({ nodes: [sc(nd(0, 4, 2, [8, -16], 0.125))], head: openHand().head }); // a sub-cube of one leaf is that leaf
  assert.ok(near(predict(one, [], 'x').probs, smaxOf([0.5 * (2 + 4), 0, 0.5 * (-2 - 2)])));
  const S = openHand(); S.nodes[1].nodes[0].s1 = 0.25; assert.ok(!near(predict(S, [], 'x').probs, r.probs)); // a leaf's own scale counts
});
test('open cube matches an independent reference on random models: MEAN and GEP, both topologies, sub-cubes of 8 and of 3, round-9 views, and survives pack/unpack', () => {
  let seed = 91; const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const R9 = (s, f, l, i, d) => [s, 'files: ' + f, 'body: (none)', 'by: human', 'labels: ' + l, 'issue: ' + i, 'diff: ' + d].join(' \u241f ');
  const texts = [R9('fix the parser crash', 'M src/parser.ts, A test/parser.test.ts', 'bug', 'Crash on empty input', '[src/parser.ts] + if (!x) return null (+1 -0)'), R9('update x to v2', 'M package.json, M pnpm-lock.yaml', 'dependencies', '(none)', '[package.json] + "x": "2.0.0" \u00a6 - "x": "1.0.0" (+1 -1)'), 'a plain subject', ''];
  let trial = 0;
  for (const [mode, topo, shape] of [[CUBE_MEAN, 0, [0, 3, 0]], [CUBE_GEP, 0, [0, 3, 0, 2]], [CUBE_GEP, 1, [0, 8, 0, 0, 0, 0, 0, 0]], [CUBE_GEP, 1, [0, 3, 0, 0, 0, 0, 0, 0]], [CUBE_GEP, 1, [0, 0, 8]], [CUBE_MEAN, 1, [8, 0, 0, 0, 0, 0, 0, 0]], [CUBE_GEP, 0, [1]]]) for (let rep = 0; rep < 3; rep++) {
    trial++;
    const K = 2 + Math.floor(rnd() * 5), H = 2 + Math.floor(rnd() * 5), rv = (n) => Int8Array.from({ length: n }, () => Math.floor(rnd() * 256) - 128);
    const leaf = () => { const D = 8 + Math.floor(rnd() * 40); return { view: Math.floor(rnd() * 30), D, s1: Math.fround(0.005 + rnd() * 0.04), b1: rv(H), w1: rv(D * H) }; };
    const nodes = shape.map((S) => (S === 0 ? leaf() : sc(...Array.from({ length: S }, leaf))));
    const m = op({ mode, K, H, topo, beta: Math.floor(rnd() * 30) / 8, gamma: Math.floor(rnd() * 30) / 8, coast: Math.floor(rnd() * 30) / 100, nodes, head: flat(K, H, Math.fround(0.01 + rnd() * 0.05), Array.from({ length: K }, () => Math.floor(rnd() * 20) - 10), Array.from({ length: K * H }, () => Math.floor(rnd() * 255) - 127)) });
    const u = unpack(pack(m));
    assert.ok(u, 'unpack ' + trial);
    for (const tx of texts) { const want = refOpen(m, tx); for (const mm of [m, u]) predict(mm, [], tx).probs.forEach((v, k) => assert.ok(Math.abs(v - want[k]) < 1e-9, 'trial ' + trial + ' ' + tx)); }
  }
});
test('open cube GEP inside a sub-cube: coasts while its surface is flat, intervenes when it steepens', () => {
  const head = flat(2, 2, 1, [0, 0], [1, 0, 0, 1]);
  const m = (coast, beta) => op({ K: 2, nodes: [sc(nd(0, 4, 2, [24, 0], 0.125), nd(0, 4, 2, [2, 0], 0.125))], head, mode: CUBE_GEP, beta, coast });
  const Ea = ent(smaxOf([3, 0])), Eb = ent(smaxOf([0.25, 0])), g = Math.abs(Ea - Eb);
  const mean = smaxOf([1.625, 0]);
  assert.ok(near(predict(m(Math.round(g * 100) / 100 + 0.01, 8), [], 'x').probs, mean));
  const w = smaxOf([-4 * Ea, -4 * Eb]);
  assert.ok(near(predict(m(Math.floor(g * 100) / 100, 4), [], 'x').probs, smaxOf([w[0] * 3 + w[1] * 0.25, 0])));
  // the sub-cube on the cube topology: eight leaves, neighbours v^1, v^2, v^4 (and the same eight as top vertices on the cube topology agree with the reference)
  let seed = 5; const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const rv = (n) => Int8Array.from({ length: n }, () => Math.floor(rnd() * 100) - 50);
  const leaves = Array.from({ length: 8 }, () => ({ view: 0, D: 16, s1: 0.05, b1: rv(2), w1: rv(32) }));
  const mk = (topo) => op({ K: 3, nodes: [sc(...leaves)], head: flat(3, 2, 0.1, [1, 0, -1], [30, -20, 5, 10, -15, 25]), mode: CUBE_GEP, topo, beta: 6, gamma: 5, coast: 0 });
  assert.ok(!near(predict(mk(1), [], 'x').probs, predict(mk(0), [], 'x').probs));
  assert.ok(near(predict(mk(1), [], 'x').probs, refOpen(mk(1), 'x'))); assert.ok(near(predict(mk(0), [], 'x').probs, refOpen(mk(0), 'x')));
  const seven = op({ K: 3, nodes: [sc(...leaves.slice(0, 7))], head: mk(1).head, mode: CUBE_GEP, topo: 1, beta: 6, gamma: 5, coast: 0 }); // seven leaves on topo 1: every other leaf is a neighbour
  const sevenAll = { ...seven, topo: 0 };
  assert.ok(near(predict(seven, [], 'x').probs, predict(sevenAll, [], 'x').probs));
  // exactly on the coasting threshold already intervenes (three leaves: entropies 1, 0.5, 0 -> gradients 0.75, 0.5, 0.75)
  const id4 = flat(4, 4, 1, [0, 0, 0, 0], [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const tri = (coast, mode = CUBE_GEP) => op({ K: 4, H: 4, nodes: [sc(nd(0, 4, 4, [0, 0, 0, 0], 8), nd(0, 4, 4, [127, 127, 0, 0], 8), nd(0, 4, 4, [0, 0, 127, 0], 8))], head: id4, mode, beta: 3, coast });
  const tmean = predict(tri(0, CUBE_MEAN), [], 'x').probs;
  assert.ok(!near(predict(tri(0.75), [], 'x').probs, tmean)); assert.ok(near(predict(tri(0.76), [], 'x').probs, tmean));
});
test('pack/unpack an open cube: layout, round trip', () => {
  const m = openHand(); m.mode = CUBE_GEP; m.beta = 2.5; m.gamma = 0.125; m.coast = 0.07; m.nodes[0].view = 20;
  const b = pack(m), leafLen = 7 + 2 + 4 * 2, hn = pack(m.head).length;
  assert.equal(b.length, 12 + 1 + leafLen + 1 + 2 * leafLen + 4 + hn);
  assert.deepEqual([...b.slice(0, 12)], [...MAGIC7, CUBE_GEP, 3, 2, 0, 20, 1, 7, 2]);
  const dv = new DataView(b.buffer);
  assert.equal(b[12], 0); assert.equal(b[13], 20); assert.equal(dv.getUint16(14, true), 4); assert.equal(dv.getFloat32(16, true), 0.125); assert.deepEqual([...b.slice(20, 22)], [8, 240]);
  assert.equal(b[12 + 1 + leafLen], 2); assert.equal(b[12 + 1 + leafLen + 1], 11); assert.equal(b[12 + 1 + 2 * leafLen + 1], 12);
  assert.equal(dv.getUint32(b.length - 4 - hn, true), hn);
  const u = unpack(b);
  assert.equal(u.open, 1); assert.equal(u.mode, CUBE_GEP); assert.equal(u.K, 3); assert.equal(u.H, 2); assert.equal(u.topo, 0); assert.equal(u.beta, 2.5); assert.equal(u.gamma, 0.125); assert.equal(u.coast, 0.07);
  assert.equal(u.nodes.length, 2); assert.equal(u.nodes[0].view, 20); assert.equal(u.nodes[0].nodes, undefined); assert.equal(u.nodes[1].nodes.length, 2); assert.equal(u.nodes[1].nodes[1].view, 12); assert.deepEqual([...u.nodes[1].nodes[0].b1], [24, 32]);
  assert.deepEqual([...pack(u)], [...b]);
  for (const t of ['fix it', rec('a', 'M b.ts')]) assert.ok(near(predict(u, [], t).probs, predict(m, [], t).probs));
  const sub = new Uint8Array(b.length + 3); sub.set(b, 3); assert.ok(unpack(sub.subarray(3)));
  const wide = op({ K: 2, nodes: Array.from({ length: 255 }, () => sc(...Array.from({ length: 255 }, () => nd(0, 1, 1, [0])))), H: 1, head: flat(2, 1, 1, [0, 0], [0, 0]) });
  const wu = unpack(pack(wide)); assert.equal(wu.nodes.length, 255); assert.equal(wu.nodes[254].nodes.length, 255);
  assert.ok(pack(op({ K: 3, H: 255, nodes: [nd(0, 1, 255, new Array(255).fill(0))], head: flat(3, 255, 1, [0, 0, 0], new Array(765).fill(0)) })));
  assert.equal(pack(op({ K: 3, H: 256, nodes: [nd(0, 1, 256, new Array(256).fill(0))], head: flat(3, 256, 1, [0, 0, 0], new Array(768).fill(0)) })), null); // a consistent model whose H the header's one byte cannot say
  assert.equal(pack(op({ K: 1, H: 2, nodes: [nd(0, 4, 2, [0, 0])], head: flat(1, 2, 1, [0], [0, 0]) })), null); // one label is not a choice
  assert.equal(pack(op({ K: 3, H: 0, nodes: [nd(0, 4, 0, [])], head: flat(3, 0, 1, [0, 0, 0], []) })), null); // no latent at all
});
test('pack refuses each bad open cube on its own', () => {
  const ok = () => openHand();
  assert.ok(pack(ok()));
  const m = (over) => ({ ...ok(), ...over });
  const L = () => nd(0, 4, 2, [0, 0]);
  const bad = [
    m({ open: 2 }), m({ open: true }), m({ mode: CUBE_VOTE }), m({ mode: 3 }), m({ mode: '0' }), m({ K: 1 }), m({ K: 256 }), m({ H: 3 }), m({ H: 0 }), m({ H: 256 }), m({ H: 1.5 }),
    m({ topo: 2 }), m({ topo: undefined }),
    m({ beta: -0.125 }), m({ beta: 0.1 }), m({ beta: 32 }), m({ gamma: 0.3 }), m({ gamma: -1 }), m({ coast: -0.01 }), m({ coast: 1.01 }), m({ coast: 0.155 }), m({ coast: NaN }), m({ coast: '0.1' }),
    m({ nodes: [] }), m({ nodes: null }), m({ nodes: [L(), null] }), m({ nodes: Array.from({ length: 256 }, L) }),
    m({ nodes: [L(), sc()] }), m({ nodes: [L(), sc(...Array.from({ length: 256 }, L))] }), m({ nodes: [L(), sc(L(), sc(L()))] }), m({ nodes: [L(), { nodes: null }] }), m({ nodes: [L(), sc(L(), null)] }),
    m({ nodes: [L(), nd(30, 4, 2, [0, 0])] }), m({ nodes: [L(), nd(-1, 4, 2, [0, 0])] }), m({ nodes: [L(), nd(1.5, 4, 2, [0, 0])] }), m({ nodes: [L(), sc(nd(30, 4, 2, [0, 0]))] }),
    m({ nodes: [L(), nd(0, 0, 2, [0, 0])] }), m({ nodes: [L(), nd(0, 65536, 2, [0, 0], 1, { w1: new Int8Array(0) })] }), m({ nodes: [L(), nd(0, 2.5, 2, [0, 0])] }),
    m({ nodes: [L(), nd(0, 4, 2, [0, 0], 0)] }), m({ nodes: [L(), nd(0, 4, 2, [0, 0], NaN)] }), m({ nodes: [L(), nd(0, 4, 2, [0, 0, 0])] }), m({ nodes: [L(), nd(0, 4, 2, [0, 0], 1, { w1: new Int8Array(7) })] }),
    m({ nodes: [L(), nd(0, 4, 2, [0, 0], 1, { b1: null })] }), m({ nodes: [L(), nd(0, 4, 2, [0, 0], 1, { w1: null })] }), m({ nodes: [L(), sc(nd(0, 4, 2, [0, 0], 1, { w1: new Int8Array(9) }))] }),
    m({ head: null }), m({ head: flat(2, 2, 1, [0, 0], [0, 0, 0, 0]) }), m({ head: flat(3, 3, 1, [0, 0, 0], new Array(9).fill(0)) }), m({ head: flat(3, 2, 0, [0, 0, 0], new Array(6).fill(0)) }), m({ head: hm(3, 2, 2) }),
    m({ head: { ...flat(3, 2, 1, [0, 0, 0], new Array(6).fill(0)), bias: null } }), m({ head: flat(3, 2, 1, [0, 0], new Array(6).fill(0)) }), m({ head: flat(3, 2, 1, [0, 0, 0], new Array(5).fill(0)) }), m({ head: { ...flat(3, 2, 1, [0, 0, 0], new Array(6).fill(0)), w: null } }),
    m({ head: { ...flat(3, 2, 1, [0, 0, 0], new Array(6).fill(0)), members: [] } }),
  ];
  bad.forEach((b, i) => assert.equal(pack(b), null, 'bad #' + i));
  for (const v of [0, 0.125, 31.875, 1]) assert.ok(pack(m({ beta: v })) && pack(m({ gamma: v })), 'eighth ' + v);
  for (const c of [0, 0.01, 0.07, 1]) assert.ok(pack(m({ coast: c })));
  assert.ok(pack(m({ nodes: [L(), nd(20, 4, 2, [0, 0])] }))); assert.ok(pack(m({ nodes: [L(), nd(0, 65535, 2, [0, 0])] }))); assert.ok(pack(m({ topo: 1 }))); // topo 1 with any count: the cube rule applies where there are eight
  assert.ok(pack(m({ nodes: [sc(L())] }))); assert.ok(pack(m({ nodes: [L(), sc(...Array.from({ length: 255 }, L))] })));
});
test('unpack refuses each bad open-cube byte string on its own', () => {
  const m = openHand(); m.mode = CUBE_GEP; m.beta = 2; m.gamma = 1; m.coast = 0.1;
  const b = pack(m), leafLen = 7 + 2 + 4 * 2, hn = pack(m.head).length;
  assert.ok(unpack(b));
  for (let n = 0; n < b.length; n++) assert.equal(unpack(b.slice(0, n)), null, 'len ' + n);
  const plus = new Uint8Array(b.length + 1); plus.set(b); assert.equal(unpack(plus), null);
  for (let i = 0; i < 4; i++) { const c = b.slice(); c[i] ^= 1; assert.equal(unpack(c), null, 'magic ' + i); }
  const at = (i, v) => { const c = b.slice(); c[i] = v; return c; };
  assert.equal(unpack(at(4, 2)), null); assert.ok(unpack(at(4, CUBE_MEAN))); // mode
  assert.equal(unpack(at(5, 4)), null); assert.equal(unpack(at(5, 1)), null); // K must agree with the head
  assert.equal(unpack(at(6, 1)), null); assert.equal(unpack(at(6, 3)), null); assert.equal(unpack(at(6, 0)), null); // H
  assert.equal(unpack(at(7, 2)), null); assert.ok(unpack(at(7, 1))); // topo
  assert.equal(unpack(at(8, 255)).beta, 31.875); assert.equal(unpack(at(9, 3)).gamma, 0.375); // any byte is a number of eighths
  assert.equal(unpack(at(10, 101)), null); assert.ok(unpack(at(10, 100))); // coast
  assert.equal(unpack(at(11, 0)), null); assert.equal(unpack(at(11, 1)), null); assert.equal(unpack(at(11, 3)), null); // M
  assert.equal(unpack(at(12, 2)), null); // the first vertex claims to be a sub-cube of two: the bytes no longer add up
  const one = unpack(at(12, 1)); assert.equal(one.nodes[0].nodes.length, 1); assert.ok(near(predict(one, [], 'x').probs, predict(m, [], 'x').probs)); // a sub-cube of one leaf is that leaf
  assert.equal(unpack(at(13, 30)), null); assert.ok(unpack(at(13, 29))); // a view
  assert.equal(unpack(at(12 + 1 + leafLen, 1)), null); assert.equal(unpack(at(12 + 1 + leafLen, 3)), null); assert.equal(unpack(at(12 + 1 + leafLen, 0)), null); // the sub-cube's leaf count
  const D = (n) => { const c = b.slice(); new DataView(c.buffer).setUint16(14, n, true); return c; };
  assert.equal(unpack(D(3)), null); assert.equal(unpack(D(5)), null); assert.equal(unpack(D(0)), null);
  const f32 = (i, v) => { const c = b.slice(); new DataView(c.buffer).setFloat32(i, v, true); return c; };
  assert.equal(unpack(f32(16, 0)), null); assert.equal(unpack(f32(16, NaN)), null); assert.equal(unpack(f32(12 + 1 + leafLen + 1 + 3, -1)), null); // a leaf's scale, also inside the sub-cube
  const hl = b.length - 4 - hn;
  const len = (n) => { const c = b.slice(); new DataView(c.buffer).setUint32(hl, n, true); return c; };
  assert.equal(unpack(len(hn + 1)), null); assert.equal(unpack(len(hn - 1)), null); assert.equal(unpack(len(0)), null); assert.equal(unpack(len(0xffffffff)), null);
  const hm0 = b.slice(); hm0[hl + 4] ^= 1; assert.equal(unpack(hm0), null);
  assert.equal(unpack(new Uint8Array([...MAGIC7])), null); assert.equal(unpack(new Uint8Array(12)), null);
  const junk = new Uint8Array(3000).fill(255); junk.set(MAGIC7); assert.equal(unpack(junk), null); // every vertex a 255-leaf sub-cube that runs off the end: refused, quickly
});
test('predict a broken open cube: null, never a throw; it is one door', () => {
  const ok = openHand();
  assert.ok(predict(ok, [], 'x'));
  assert.equal(predict(ok, [], 42), null); assert.equal(predict(ok, [], undefined), null); assert.equal(predict(ok, null, 'x'), null);
  assert.equal(predict({ ...ok, mode: 9 }, [], 'x'), null); assert.equal(predict({ ...ok, nodes: [] }, [], 'x'), null); assert.equal(predict({ ...ok, open: 0 }, [], 'x'), null);
  assert.equal(predict({ ...ok, nodes: [ok.nodes[0], sc({ ...ok.nodes[1].nodes[0], s1: 0 })] }, [], 'x'), null);
  assert.deepEqual([...pack(ok).slice(0, 4)], [...MAGIC7]);
  assert.equal(unpack(pack(ok)).open, 1); assert.equal(unpack(pack(cubeHand())).open, undefined); assert.equal(unpack(pack(hand())).open, undefined);
  assert.deepEqual([...pack({ ...cubeHand(), open: 1 }).slice(0, 4)], [...MAGIC7]); // the open flag makes an FMT7 file
});

// ---------------- ROUND 11: FMT8 (src/sedenion.mjs) through the femto door ----------------
test('FMT8 passes through the door: pack and unpack dispatch on the model and on the fourth magic byte, predict answers null when the femto refuses', async () => {
  const S8 = await import('../src/sedenion.mjs');
  const X = new Int8Array(16); X[0] = 5; // a state outside the annihilator: answered
  const Z = new Int8Array(16); Z[4] = -3; Z[15] = 3; // inside it: refused
  const mk = (b1, o = {}) => ({ sed: 1, mode: 0, K: 4, H: 16, topo: 0, beta: 0, gamma: 0, coast: 0, S: 4, seam: 1, packed: 0, tol: 0, a: Int8Array.from(S8.DEFAULT_A), nodes: [{ view: 0, D: 1, s1: 0.25, b1, w1: new Int8Array(16) }], head: { K: 4, D: 16, scale: 0.25, bias: Int8Array.from([1, 2, 3, 4]), w: Int8Array.from({ length: 64 }, (_, i) => (i % 5) - 2) }, ...o });
  const m = mk(X), bytes = pack(m);
  assert.deepEqual([...bytes], [...S8.pack8(m)]);
  assert.equal(bytes[3], 0x38);
  assert.deepEqual([...pack(unpack(bytes))], [...bytes]);
  assert.deepEqual(unpack(bytes), S8.unpack8(bytes));
  const a = predict(m, [], 'fix: x'), b = S8.predict8(m, 'fix: x');
  assert.ok(a !== null); assert.deepEqual(a, b);
  assert.equal(predict(mk(Z), [], 'fix: x'), null); // refused: no class
  assert.equal(predict(mk(Z, { seam: 0 }), [], 'fix: x') !== null, true); // the seam off: answered
  assert.equal(predict(m, null, 'fix: x'), null); assert.equal(predict(m, 'x', 'fix: x'), null);
  assert.equal(predict(m, [], 7), null);
  assert.equal(pack({ ...m, K: 1 }), null);
  assert.equal(unpack(Uint8Array.from([0x46, 0x4d, 0x54, 0x38])), null);
  // the other formats are untouched by the new door
  const flat = quantize(Float64Array.from({ length: 6 }, (_, i) => i - 3), Float64Array.from([0.1, -0.1]), 2, 3);
  assert.deepEqual(unpack(pack(flat)).w, flat.w);
});
