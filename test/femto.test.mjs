import test from 'node:test';
import assert from 'node:assert/strict';
import { quantize, pack, unpack, predict, HEADER, MAGIC } from '../src/femto.mjs';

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
