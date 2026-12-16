import test from 'node:test';
import assert from 'node:assert/strict';
import { viewFeatures } from '../src/featurize.mjs';
import { quantize, pack, unpack, predict, HEADER, MAGIC, quantizeHidden, HEADER2, MAGIC2, MAGIC3, FOLD_PRODUCT, FOLD_VOTE, MAGIC4 } from '../src/femto.mjs';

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
