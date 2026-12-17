import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeTokenizer, byteTable, BOS, PAD, EOS, UNK } from '../src/bpe.mjs';

// a tiny hand-made vocabulary: every merge is worked by hand
const V = { a: 10, b: 11, c: 12, ab: 13, abc: 14, 'Ġ': 15, 'Ġa': 16, d: 17, 'Ġab': 18, x: 19 };
const M = '#version: 0.2\na b\nab c\nĠ a\nĠa b\n';
test('byteTable: printable bytes map to themselves, the rest to 256 + n in order', () => {
  const t = byteTable();
  assert.equal(t.length, 256);
  assert.equal(t[33], '!'); assert.equal(t[126], '~'); assert.equal(t[161], '¡'); assert.equal(t[172], '¬'); assert.equal(t[174], '®'); assert.equal(t[255], 'ÿ');
  assert.equal(t[0], String.fromCharCode(256)); assert.equal(t[32], String.fromCharCode(256 + 32)); assert.equal(t[127], String.fromCharCode(256 + 33)); assert.equal(t[173], String.fromCharCode(256 + 67));
  assert.equal(new Set(t).size, 256);
  assert.deepEqual([BOS, PAD, EOS, UNK], [0, 1, 2, 3]);
});
test('merges by rank, every occurrence of the best pair at once', () => {
  const T = makeTokenizer(V, M);
  assert.deepEqual(T.encode('abc', 64), [0, 14, 2]); // a b -> ab, ab c -> abc
  assert.deepEqual(T.encode('ab', 64), [0, 13, 2]);
  assert.deepEqual(T.encode('ba', 64), [0, 11, 10, 2]); // no merge for b a
  assert.deepEqual(T.encode('abab', 64), [0, 13, 13, 2]); // both pairs merged in one step
  assert.deepEqual(T.encode('a ab', 64), [0, 10, 15, 13, 2]); // ' ab': 'a b' has rank 0 and goes first, so the space never meets the a (rank order, not left to right)
  assert.deepEqual(T.encode('a a', 64), [0, 10, 16, 2]); // ' a' alone: the space and a merge
  assert.deepEqual(T.encode('cab', 64), [0, 12, 13, 2]);
  assert.deepEqual(T.encode('aa', 64), [0, 10, 10, 2]);
});
test('unknown pieces are UNK; truncation keeps maxlen - 2 tokens between BOS and EOS', () => {
  const T = makeTokenizer(V, M);
  assert.deepEqual(T.encode('z', 64), [0, UNK, 2]);
  assert.deepEqual(T.encode('toString', 64).every((x) => x === UNK || x === 0 || x === 2), true); // a vocabulary without these: UNK, never an object's own property
  assert.deepEqual(T.encode('a a a a', 4), [0, 10, 16, 2]);
  assert.deepEqual(T.encode('a a a a', 2), [0, 2]);
  assert.equal(T.encode('a a a a', 3).length, 3);
  assert.deepEqual(T.encode('ab', 1), T.encode('ab', 64)); // a maxlen under 2 does not cut
  assert.deepEqual(T.encode('ab', 2.5), T.encode('ab', 64));
  assert.deepEqual(T.encode('ab'), [0, 13, 2]);
  assert.deepEqual(T.encode(''), [0, 2]);
  assert.deepEqual(T.encode(null, 64), T.encode('null', 64));
  const twice = T.encode('abc abc', 64); assert.deepEqual(twice, T.encode('abc abc', 64)); // the cache answers the same
});
test('a merge only ever joins two real neighbours (never the edge of the word)', () => {
  assert.deepEqual(makeTokenizer({ q: 5 }, 'q undefined').encode('q', 8), [0, 5, 2]);
  assert.deepEqual(makeTokenizer({ q: 5, r: 6 }, 'r undefined\nundefined undefined').encode('qr', 8), [0, 5, 6, 2]);
});
test('refuses what is not a vocabulary and merges', () => {
  assert.equal(makeTokenizer(null, M), null); assert.equal(makeTokenizer('x', M), null); assert.equal(makeTokenizer(V, null), null); assert.equal(makeTokenizer(V, 5), null);
  assert.ok(makeTokenizer({}, ''));
  assert.deepEqual(makeTokenizer({ a: 1 }, '').encode('aa', 8), [0, 1, 1, 2]);
  assert.deepEqual(makeTokenizer(V, 'a b\r\nab c\r\n').encode('abc', 8), [0, 14, 2]); // a CR line end is trimmed
  assert.deepEqual(makeTokenizer(V, '#version: 0.2\na b').encode('ab', 8), [0, 13, 2]);
  assert.deepEqual(makeTokenizer(V, '#version: 0.2').encode('ab', 8), [0, 10, 11, 2]);
});
// THE PARITY CHECK: the real vocabulary and merges of vertex 7, and the ids the Hugging Face tokenizer gave 404 texts on the GPU pod (out/teacher/v7-check.json)
// round 10's pod checked 400 texts (300 commit + 100 scaffold validation records); round 9's 404 (the same, plus its training record with a lone surrogate and three hard cases)
// is kept at data/raw/r9/teacher-r9/ (not committed, like out/teacher/). The vocabulary and merges are byte-identical across the two rounds.
for (const [FIX, N] of [['out/teacher/v7-check.json', 400], ['data/raw/r9/teacher-r9/v7-check.json', 404]]) {
  test('id for id the same as the Hugging Face tokenizer on ' + N + ' texts (' + FIX + ')', { skip: !fs.existsSync(FIX) }, () => {
    const T = makeTokenizer(JSON.parse(fs.readFileSync('out/teacher/tok/vocab.json', 'utf8')), fs.readFileSync('out/teacher/tok/merges.txt', 'utf8'));
    const c = JSON.parse(fs.readFileSync(FIX, 'utf8'));
    c.texts.forEach((t, i) => assert.deepEqual(T.encode(t, c.maxlen[i]), c.ids[i], 'record ' + i));
    assert.equal(c.texts.length, N);
  });
}
