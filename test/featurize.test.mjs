import test from 'node:test';
import assert from 'node:assert/strict';
import { fnv1a, buckets, words, textFeatures, charGrams, shape, configFeatures, orderFeatures, charFeatures, surfaceFeatures, viewFeatures } from '../src/featurize.mjs';
const B = (fs, D) => [...new Set(fs.map((f) => fnv1a(f) % D))].sort((a, b) => a - b);
const BIG = 1000003;

test('fnv1a known vectors and determinism', () => {
  assert.equal(fnv1a(''), 2166136261);
  assert.equal(fnv1a('a'), 0xe40c292c);
  assert.equal(fnv1a('foobar'), 0xbf9cf968);
  assert.equal(fnv1a('é'), fnv1a('é'));
  assert.notEqual(fnv1a('é'), fnv1a('e'));
  assert.equal(fnv1a(12), fnv1a('12'));
  assert.ok(Number.isInteger(fnv1a('x')) && fnv1a('x') >= 0 && fnv1a('x') < 2 ** 32);
});
test('buckets: unique, sorted, in range, refuses a bad D', () => {
  const b = buckets(['a', 'b', 'a', 'c'], 7);
  assert.deepEqual(b, [...new Set(['a', 'b', 'c'].map((x) => fnv1a(x) % 7))].sort((x, y) => x - y));
  assert.ok(b.every((x) => x >= 0 && x < 7));
  assert.deepEqual(buckets(['a'], 0), []);
  assert.deepEqual(buckets(['a'], -3), []);
  assert.deepEqual(buckets(['a'], 2.5), []);
  assert.deepEqual(buckets(['a'], '8'), []);
  assert.deepEqual(buckets([], 8), []);
  assert.deepEqual(buckets(['a'], 1), [0]);
});
test('words', () => {
  assert.deepEqual(words('Fix: the BUG_in x2!'), ['fix', 'the', 'bug', 'in', 'x2']);
  assert.deepEqual(words(''), []);
  assert.deepEqual(words(null), ['null']);
  assert.equal(words('a '.repeat(100)).length, 64);
  assert.equal(words('a '.repeat(64)).length, 64);
});
const CG = (w) => { const x = '^' + w + '$', o = []; for (const n of [3, 4]) for (let k = 0; k + n <= x.length; k++) o.push('c:' + x.slice(k, k + n)); return o; };
test('charGrams: 3- and 4-grams of the bounded word, only for words longer than 3 letters', () => {
  assert.deepEqual(charGrams('abcd'), ['c:^ab', 'c:abc', 'c:bcd', 'c:cd$', 'c:^abc', 'c:abcd', 'c:bcd$']);
  assert.deepEqual(charGrams('fix'), []);
  assert.deepEqual(charGrams('a'), []);
  assert.deepEqual(charGrams(''), []);
  assert.equal(charGrams('abcde').length, 5 + 4); // '^abcde$' has 7 characters: 5 trigrams and 4 four-grams
  assert.deepEqual(charGrams('handling'), CG('handling'));
  assert.equal(charGrams('handling').length, 8 + 7);
});
test('textFeatures exact feature set', () => {
  assert.deepEqual(textFeatures('Fix crash handling', BIG), B(['f:fix', 'w:fix', 'w:crash', 'p:cras', ...CG('crash'), 'b:fix_crash', 'w:handling', 'p:hand', ...CG('handling'), 'b:crash_handling'], BIG));
  assert.deepEqual(textFeatures('a', BIG), B(['f:a', 'w:a'], BIG));
  assert.deepEqual(textFeatures('abcd abcde', BIG), B(['f:abcd', 'w:abcd', ...CG('abcd'), 'w:abcde', 'p:abcd', ...CG('abcde'), 'b:abcd_abcde'], BIG));
  assert.deepEqual(textFeatures('wxyz', BIG), B(['f:wxyz', 'w:wxyz', ...CG('wxyz')], BIG));
  assert.deepEqual(textFeatures('fix', BIG), B(['f:fix', 'w:fix'], BIG)); // a 3-letter word has no character grams
  assert.deepEqual(textFeatures('', BIG), []);
  assert.deepEqual(textFeatures('!!!', BIG), []);
  assert.deepEqual(textFeatures('x y', 0), []);
  // a misspelt word still shares character grams with the right spelling, and the right spelling shares none of its word features
  const a = textFeatures('performance', 512), b = textFeatures('performence', 512);
  assert.ok(a.filter((i) => b.includes(i)).length >= 10);
});
test('shape', () => {
  assert.equal(shape('1.2.3'), '9.9.9');
  assert.equal(shape('10.20.30'), '9.9.9');
  assert.equal(shape('01.2.3'), '09.9.9');
  assert.equal(shape('1.0.0'), '9.0.0');
  assert.equal(shape('My Pkg'), 'Aa Aa');
  assert.equal(shape('MYPKG'), 'A');
  assert.equal(shape('@scope/pkg-x'), '@a/a-a');
  assert.equal(shape('v1.0.0-beta.1'), 'a9.0.0-a.9');
  assert.equal(shape('aaBBcc'), 'aAa');
  assert.equal(shape(''), '');
  assert.equal(shape('a'.repeat(100)), 'a');
  assert.equal(shape('-'.repeat(50)).length, 40);
  assert.equal(shape('9a9a'), '9a9a');
  assert.equal(shape('1000'), '9');
  assert.equal(shape('007'), '09');
  assert.equal(shape('10.0.30'), '9.0.9');
  assert.equal(shape('a0'), 'a0');
  assert.equal(shape('0'), '0');
  assert.equal(shape(12), '9');
});
test('configFeatures: failure, non-object, and the structural tokens', () => {
  assert.deepEqual(configFeatures('{', BIG), B(['PARSEFAIL'], BIG));
  assert.deepEqual(configFeatures('[1]', BIG), B(['NOTOBJ'], BIG));
  assert.deepEqual(configFeatures('"x"', BIG), B(['NOTOBJ'], BIG));
  assert.deepEqual(configFeatures('null', BIG), B(['NOTOBJ'], BIG));
  assert.deepEqual(configFeatures('{}', BIG), B(['OK', 'miss:name', 'miss:version'], BIG));
  assert.deepEqual(configFeatures('{"name":"my-pkg","version":"1.2.3"}', BIG),
    B(['OK', 'k:name', 't:name:string', 's:name:a-a', 'l:name:ok', 'k:version', 't:version:string', 's:version:9.9.9', 'l:version:ok'], BIG));
  assert.deepEqual(configFeatures('{"name":"","version":1}', BIG),
    B(['OK', 'k:name', 't:name:string', 's:name:', 'l:name:0', 'k:version', 't:version:number'], BIG));
  assert.deepEqual(configFeatures(JSON.stringify({ name: 'a'.repeat(215), version: '1.0.0' }), BIG),
    B(['OK', 'k:name', 't:name:string', 's:name:a', 'l:name:long', 'k:version', 't:version:string', 's:version:9.0.0', 'l:version:ok'], BIG));
  assert.deepEqual(configFeatures(JSON.stringify({ name: 'a'.repeat(214), version: '1.0.0' }), BIG),
    B(['OK', 'k:name', 't:name:string', 's:name:a', 'l:name:ok', 'k:version', 't:version:string', 's:version:9.0.0', 'l:version:ok'], BIG));
  assert.deepEqual(configFeatures('{"name":"a","version":"1.0.0","type":"esm","scripts":{"a":"x","b":2},"dependencies":["x"],"devDependencies":{"q":null},"files":[],"z":null}', BIG),
    B(['OK', 'k:name', 't:name:string', 's:name:a', 'l:name:ok', 'k:version', 't:version:string', 's:version:9.0.0', 'l:version:ok',
      'k:type', 't:type:string', 'v:type:esm', 'k:scripts', 't:scripts:object', 'e:scripts:string', 'e:scripts:number',
      'k:dependencies', 't:dependencies:array', 'k:devDependencies', 't:devDependencies:object', 'e:devDependencies:null',
      'k:files', 't:files:array', 'k:z', 't:z:null'], BIG));
  assert.deepEqual(configFeatures('{"name":5,"type":3,"description":"Hello World"}', BIG),
    B(['OK', 'miss:version', 'k:name', 't:name:number', 'k:type', 't:type:number', 'k:description', 't:description:string'], BIG));
});
test('configFeatures caps: 40 keys, 30 entries', () => {
  const o = {}; for (let i = 0; i < 50; i++) o['k' + i] = i;
  const f = configFeatures(JSON.stringify(o), BIG);
  const want = ['OK', 'miss:name', 'miss:version']; for (let i = 0; i < 40; i++) want.push('k:k' + i, 't:k' + i + ':number');
  assert.deepEqual(f, B(want, BIG));
  const d = {}; for (let i = 0; i < 40; i++) d['p' + i] = i % 2 ? 'x' : 1;
  const g = configFeatures(JSON.stringify({ name: 'a', version: '1.0.0', dependencies: d }), BIG);
  const w2 = ['OK', 'k:name', 't:name:string', 's:name:a', 'l:name:ok', 'k:version', 't:version:string', 's:version:9.0.0', 'l:version:ok', 'k:dependencies', 't:dependencies:object'];
  for (let i = 0; i < 30; i++) w2.push('e:dependencies:' + (i % 2 ? 'string' : 'number'));
  assert.deepEqual(g, B(w2, BIG));
});

// ---------------- round 6: views ----------------
test('orderFeatures: positions, endings, positional bigrams, trigrams, skip-trigrams, length', () => {
  assert.deepEqual(orderFeatures('Fix the crash in parser now', BIG), B(['p0:fix', 'p1:the', 'p2:crash', 'e1:parser', 'e0:now', 'b1:fix_the', 'b2:the_crash', 'b3:crash_in', 't:fix_the_crash', 's:fix_*_crash', 't:the_crash_in', 's:the_*_in', 't:crash_in_parser', 's:crash_*_parser', 't:in_parser_now', 's:in_*_now', 'n:6'], BIG));
  assert.deepEqual(orderFeatures('a', BIG), B(['p0:a', 'e0:a', 'n:1'], BIG));
  assert.deepEqual(orderFeatures('a b', BIG), B(['p0:a', 'p1:b', 'e1:a', 'e0:b', 'b1:a_b', 'n:2'], BIG));
  assert.deepEqual(orderFeatures('', BIG), B(['n:0'], BIG));
  assert.ok(orderFeatures('one two three four five six seven eight nine ten eleven twelve thirteen fourteen', BIG).includes(B(['n:12'], BIG)[0])); // capped at 12
  assert.ok(!orderFeatures('one two three four five six seven eight nine ten eleven twelve thirteen fourteen', BIG).includes(B(['n:14'], BIG)[0]));
  assert.notDeepEqual(orderFeatures('add test fix', BIG), orderFeatures('fix test add', BIG)); // order matters
  assert.deepEqual(orderFeatures('x y', 0), []);
});
test('charFeatures: character grams only, long words only', () => {
  assert.deepEqual(charFeatures('Fix handling', BIG), B([...CG('handling'), 'x'], BIG));
  assert.deepEqual(charFeatures('a b c', BIG), B(['x'], BIG));
  assert.deepEqual(charFeatures('', BIG), B(['x'], BIG));
  assert.deepEqual(charFeatures('abcd abcd', BIG), B([...CG('abcd'), 'x'], BIG));
  assert.deepEqual(charFeatures('x y', 0), []);
});
test('surfaceFeatures: how the text looks', () => {
  assert.deepEqual(surfaceFeatures('Fix (deps): bump 2.0', BIG), B(['cap:true', 'dig:true', 'par:true', 'len:1', 'pun:2', 'suf:ix', 'suf:ps', 'suf:mp', 'suf:2', 'suf:0', 'f:fix'], BIG));
  assert.deepEqual(surfaceFeatures('add it', BIG), B(['cap:false', 'dig:false', 'par:false', 'len:0', 'pun:0', 'suf:dd', 'suf:it', 'f:add'], BIG));
  assert.deepEqual(surfaceFeatures('', BIG), B(['cap:false', 'dig:false', 'par:false', 'len:0', 'pun:0'], BIG));
  assert.deepEqual(surfaceFeatures('x'.repeat(14), BIG), B(['cap:false', 'dig:false', 'par:false', 'len:0', 'pun:0', 'suf:xx', 'f:' + 'x'.repeat(14)], BIG));
  assert.deepEqual(surfaceFeatures('x'.repeat(15), BIG), B(['cap:false', 'dig:false', 'par:false', 'len:1', 'pun:0', 'suf:xx', 'f:' + 'x'.repeat(15)], BIG));
  assert.ok(surfaceFeatures('x'.repeat(200), BIG).includes(B(['len:8'], BIG)[0])); // capped at 8
  assert.ok(!surfaceFeatures('x'.repeat(200), BIG).includes(B(['len:13'], BIG)[0]));
  assert.ok(surfaceFeatures('a. b: c; d, e! f?', BIG).includes(B(['pun:6'], BIG)[0]));
  assert.ok(surfaceFeatures('Zed', BIG).includes(B(['cap:true'], BIG)[0])); assert.ok(!surfaceFeatures('zed', BIG).includes(B(['cap:true'], BIG)[0]));
  assert.ok(!surfaceFeatures('a Zed', BIG).includes(B(['cap:true'], BIG)[0])); // only the first letter counts
  assert.ok(surfaceFeatures('a1', BIG).includes(B(['dig:true'], BIG)[0]));
  assert.ok(surfaceFeatures('a(b', BIG).includes(B(['par:true'], BIG)[0])); assert.ok(!surfaceFeatures('a)b', BIG).includes(B(['par:true'], BIG)[0]));
  assert.deepEqual(surfaceFeatures('x y', 0), []);
});
test('viewFeatures dispatches on the view number', () => {
  const t = 'Fix the crash in the parser';
  assert.deepEqual(viewFeatures(0, t, 512), textFeatures(t, 512));
  assert.deepEqual(viewFeatures(1, t, 512), orderFeatures(t, 512));
  assert.deepEqual(viewFeatures(2, t, 512), charFeatures(t, 512));
  assert.deepEqual(viewFeatures(3, t, 512), surfaceFeatures(t, 512));
  for (const v of [4, -1, 1.5, '0', null, undefined, 255]) assert.deepEqual(viewFeatures(v, t, 512), []);
  assert.notDeepEqual(viewFeatures(1, t, 512), viewFeatures(0, t, 512));
});
