import test from 'node:test';
import assert from 'node:assert/strict';
import { fnv1a, buckets, words, textFeatures, charGrams, shape, configFeatures, orderFeatures, charFeatures, surfaceFeatures, viewFeatures, SEP, subjectOf, filesOf, pathFeatures, shapeFeatures, bodyFeatures, authorFeatures, unionFeatures, diffOf, diffFeatures, forgeFeatures, filesPathFeatures, filesExtFeatures, filesTopFeatures, filesCountFeatures, filesTestFeatures, filesMaintFeatures, filesDocFeatures, filesNameFeatures, filesFlatFeatures, allFeatures, FILES_SUBVIEWS, N_VIEWS, dsMoveFeatures, dsRenameFeatures, dsBalanceFeatures, dsHotFeatures, dsNoiseFeatures, dsStructFeatures, dsSizeFeatures, dsCrossFeatures, dsFlatFeatures, DS_SUBVIEWS } from '../src/featurize.mjs';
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
  for (const v of [30, -1, 1.5, '0', null, undefined, 255]) assert.deepEqual(viewFeatures(v, t, 512), []);
  const rec = t + SEP + 'files: M src/a.ts' + SEP + 'body: handle it' + SEP + 'by: bot';
  assert.deepEqual(viewFeatures(4, rec, 512), pathFeatures(rec, 512)); assert.deepEqual(viewFeatures(5, rec, 512), shapeFeatures(rec, 512));
  assert.deepEqual(viewFeatures(6, rec, 512), bodyFeatures(rec, 512)); assert.deepEqual(viewFeatures(7, rec, 512), authorFeatures(rec, 512)); assert.deepEqual(viewFeatures(8, rec, 512), unionFeatures(rec, 512));
  assert.notDeepEqual(viewFeatures(1, t, 512), viewFeatures(0, t, 512));
});

// ---------------- ROUND 8: records with several independent observations ----------------
const rec = (subject, files, body, by) => [subject, 'files: ' + files, 'body: ' + body, 'by: ' + by].join(SEP);
test('a record: subject, files, body and author are separate segments of one line', () => {
  assert.equal(SEP, ' \u241f ');
  const r = rec('fix the parser', 'M src/a.ts, A test/a.test.ts', 'it crashed', 'bot');
  assert.equal(subjectOf(r), 'fix the parser'); assert.equal(subjectOf('no separator here'), 'no separator here'); assert.equal(subjectOf(''), '');
  assert.deepEqual(filesOf(r), [['M', 'src/a.ts'], ['A', 'test/a.test.ts']]);
  assert.deepEqual(filesOf('plain subject'), []); assert.deepEqual(filesOf(rec('s', '(none)', 'b', 'human')), []);
  assert.deepEqual(filesOf(rec('s', 'X src/a.ts, M, M  , D x/y.md, Msrc/z.ts', 'b', 'human')), [['D', 'x/y.md']]); // an unknown status, a missing path, a missing space: all refused
  const many = rec('s', Array.from({ length: 15 }, (_, i) => 'M f' + i + '.ts').join(', '), 'b', 'human');
  assert.equal(filesOf(many).length, 12); assert.deepEqual(filesOf(many)[11], ['M', 'f11.ts']);
  assert.deepEqual(filesOf('s' + SEP + 'body: files: M a.ts'), []); // a key must start its segment
});
test('the subject views read only the subject of a record', () => {
  const r = rec('Fix the crash', 'M src/a.ts', 'because of the bug', 'bot');
  for (const f of [textFeatures, orderFeatures, charFeatures, surfaceFeatures]) assert.deepEqual(f(r, BIG), f('Fix the crash', BIG));
});
test('pathFeatures: status, directory names, file names, extension, top-level directory; a marker when none', () => {
  const r = rec('x', 'M src/Config.ts, A test/a.test.ts', '(none)', 'human');
  assert.deepEqual(pathFeatures(r, BIG), B(['st:M', 'b:config.ts', 'x:ts', 'sx:Mts', 't:src', 'd:src', 'n:config', 'n:ts', 'st:A', 'b:a.test.ts', 'x:ts', 'sx:Ats', 't:test', 'd:test', 'n:a', 'n:test', 'n:ts'], BIG));
  assert.deepEqual(pathFeatures(rec('x', '(none)', '(none)', 'human'), BIG), B(['nofiles'], BIG));
  assert.deepEqual(pathFeatures('just a subject', BIG), B(['nofiles'], BIG));
  assert.deepEqual(pathFeatures(rec('x', 'M LICENSE', '(none)', 'human'), BIG), B(['st:M', 'b:license', 'x:', 'sx:M', 't:license', 'n:license'], BIG)); // no extension, no directory
  assert.deepEqual(pathFeatures(rec('x', 'M a/b/c.d.js', '(none)', 'human'), BIG), B(['st:M', 'b:c.d.js', 'x:js', 'sx:Mjs', 't:a', 'd:a', 'd:b', 'n:c', 'n:d', 'n:js'], BIG));
  assert.deepEqual(pathFeatures(r, 0), []);
});
test('shapeFeatures: how many files, which kinds and what share, the statuses, the depth', () => {
  assert.deepEqual(shapeFeatures(rec('x', 'M docs/guide.md', '(none)', 'human'), BIG), B(['n:1', 's:M', 'doc:all', 'docq:4', 'test:none', 'testq:0', 'ci:none', 'ciq:0', 'lock:none', 'lockq:0', 'pkg:none', 'pkgq:0', 'typ:none', 'typq:0', 'depth:2', 'only:M'], BIG));
  assert.deepEqual(shapeFeatures(rec('x', '(none)', '(none)', 'human'), BIG), B(['n:0', 'doc:none', 'test:none', 'ci:none', 'lock:none', 'pkg:none', 'typ:none', 'depth:0', 'only:'], BIG));
  assert.deepEqual(shapeFeatures(rec('x', 'M src/a.ts, M src/a.test.ts, A .github/workflows/ci.yml, M pnpm-lock.yaml', '(none)', 'human'), BIG),
    B(['n:2', 's:M', 's:A', 'doc:none', 'docq:0', 'test:some', 'testq:1', 'ci:some', 'ciq:2', 'lock:some', 'lockq:1', 'pkg:none', 'pkgq:0', 'typ:none', 'typq:0', 'depth:3', 'only:AM'], BIG));
  assert.deepEqual(shapeFeatures(rec('x', 'M package.json, M types/a.d.ts', '(none)', 'human'), BIG), B(['n:1', 's:M', 'doc:none', 'docq:0', 'test:none', 'testq:0', 'ci:none', 'ciq:0', 'lock:none', 'lockq:0', 'pkg:some', 'pkgq:2', 'typ:some', 'typq:2', 'depth:2', 'only:M'], BIG));
  const big = rec('x', Array.from({ length: 12 }, (_, i) => 'D deep/a/b/c/d/e/f' + i + '.ts').join(', '), '(none)', 'human');
  assert.ok(shapeFeatures(big, BIG).includes(B(['n:3'], BIG)[0])); assert.ok(shapeFeatures(big, BIG).includes(B(['depth:5'], BIG)[0])); assert.ok(shapeFeatures(big, BIG).includes(B(['only:D'], BIG)[0]));
  assert.ok(shapeFeatures(rec('x', Array.from({ length: 12 }, (_, i) => 'M f' + i + '.ts').join(', '), '(none)', 'human'), BIG).includes(B(['n:3'], BIG)[0])); // 12 files: log2(13) is 3.7: the step is 3
  assert.deepEqual(shapeFeatures('plain', 0), []);
});
test('shapeFeatures: each kind of file is recognised on its own', () => {
  const kind = (p) => { const f = shapeFeatures(rec('x', 'M ' + p, '(none)', 'human'), BIG); return ['doc', 'test', 'ci', 'lock', 'pkg', 'typ'].filter((k) => f.includes(B([k + ':all'], BIG)[0])); };
  assert.deepEqual(kind('README.md'), ['doc']); assert.deepEqual(kind('docs/a.ts'), ['doc']); assert.deepEqual(kind('a/documentation/b.js'), ['doc']); assert.deepEqual(kind('notes.txt'), ['doc']); assert.deepEqual(kind('a.rst'), ['doc']); assert.deepEqual(kind('CHANGELOG'), ['doc']); assert.deepEqual(kind('x/License'), ['doc']);
  assert.deepEqual(kind('test/a.js'), ['test']); assert.deepEqual(kind('src/__tests__/a.js'), ['test']); assert.deepEqual(kind('a.spec.js'), ['test']); assert.deepEqual(kind('x/e2e/a.js'), ['test']); assert.deepEqual(kind('fixtures/a.js'), ['test']); assert.deepEqual(kind('a_test.go'), ['test']);
  assert.deepEqual(kind('.github/a.js'), ['ci']); assert.deepEqual(kind('.circleci/a.js'), ['ci']); assert.deepEqual(kind('scripts/a.js'), ['ci']); assert.deepEqual(kind('Dockerfile'), ['ci']); assert.deepEqual(kind('Makefile'), ['ci']); assert.deepEqual(kind('a/b.yml'), ['ci']); assert.deepEqual(kind('b.yaml'), ['ci']);
  assert.deepEqual(kind('yarn.lock'), ['lock']); assert.deepEqual(kind('package-lock.json'), ['lock']); assert.deepEqual(kind('src/a.js'), []);
  assert.deepEqual(kind('package.json'), ['pkg']); assert.deepEqual(kind('packages/a/package.json'), ['pkg']); assert.deepEqual(kind('a.d.ts'), ['typ']);
});
test('bodyFeatures and authorFeatures', () => {
  assert.deepEqual(bodyFeatures(rec('x', 'M a.ts', 'Handle the Empty case', 'human'), BIG), B(['w:handle', 'w:the', 'w:empty', 'w:case', 'has'], BIG));
  for (const r of [rec('x', 'M a.ts', '(none)', 'human'), rec('x', 'M a.ts', '', 'human'), 'plain']) assert.deepEqual(bodyFeatures(r, BIG), B(['none'], BIG));
  assert.deepEqual(bodyFeatures(rec('x', 'M a.ts', '!!!', 'human'), BIG), B(['none'], BIG)); // no words at all counts as no body
  assert.deepEqual(bodyFeatures(rec('x', 'M a.ts', 'b', 'human'), 0), []);
  assert.deepEqual(authorFeatures(rec('x', 'M a.ts', 'b', 'bot'), BIG), B(['by:bot'], BIG)); assert.deepEqual(authorFeatures(rec('x', 'M a.ts', 'b', 'human'), BIG), B(['by:human'], BIG));
  for (const r of [rec('x', 'M a.ts', 'b', 'robot'), 'plain', rec('x', 'M a.ts', 'b', '')]) assert.deepEqual(authorFeatures(r, BIG), B(['by:unknown'], BIG));
});
test('unionFeatures: every observation in its own fifth of the buckets', () => {
  const r = rec('Fix the crash', 'M src/a.ts', 'because bug', 'bot'), D = 1000;
  const parts = [textFeatures(r, 200).map((i) => i), pathFeatures(r, 200).map((i) => i + 200), shapeFeatures(r, 200).map((i) => i + 400), bodyFeatures(r, 200).map((i) => i + 600), authorFeatures(r, 200).map((i) => i + 800)].flat();
  assert.deepEqual(unionFeatures(r, D), parts);
  assert.deepEqual(unionFeatures(r, 1003), parts); // the buckets left over are unused
  assert.deepEqual(unionFeatures(r, 4), []); assert.deepEqual(unionFeatures(r, 0), []);
  assert.ok(unionFeatures(r, D).every((i) => i >= 0 && i < D));
});

// ---------------- ROUND 9: the diff, the forge, and the files sub-cube ----------------
const rec9 = (o) => [o.s || 'subj', 'files: ' + (o.f || '(none)'), 'body: (none)', 'by: human', 'labels: ' + (o.l || '(none)'), 'issue: ' + (o.i || '(none)'), 'diff: ' + (o.d || '(none)')].join(SEP);
test('diffOf: files, lines and counts of the diff segment; refuses anything that is not a diff part', () => {
  const r = rec9({ d: '[core/a.ts] + const x = 1; \u00a6 - const x = 0; (+1 -1) \u2016 [t/a.test.ts] + it(1) (+5 -0)' });
  assert.deepEqual(diffOf(r), [{ path: 'core/a.ts', lines: ['+ const x = 1;', '- const x = 0;'], add: 1, del: 1 }, { path: 't/a.test.ts', lines: ['+ it(1)'], add: 5, del: 0 }]);
  assert.deepEqual(diffOf(rec9({})), []); assert.deepEqual(diffOf('plain'), []);
  assert.deepEqual(diffOf(rec9({ d: 'a.ts + x (+1 -0)' })), []); // no [path]
  assert.deepEqual(diffOf(rec9({ d: '[a.ts] + x' })), []); // no counts
  assert.deepEqual(diffOf(rec9({ d: '[a.ts] x \u00a6 + y \u00a6 -z (+2 -0)' })), [{ path: 'a.ts', lines: ['+ y'], add: 2, del: 0 }]); // a line must start with a sign and a space
  const four = Array.from({ length: 4 }, (_, i) => '[f' + i + '.ts] + a (+1 -0)').join(' \u2016 ');
  assert.equal(diffOf(rec9({ d: four })).length, 3); assert.equal(diffOf(rec9({ d: four }))[2].path, 'f2.ts');
  assert.deepEqual(diffOf(rec9({ d: ' [a.ts] + q (+1 -0) ' })), [{ path: 'a.ts', lines: ['+ q'], add: 1, del: 0 }]); // trimmed
});
test('diffFeatures: words by side, kinds of line, sizes, extensions; a marker with no diff', () => {
  const r = rec9({ d: '[src/A.Ts] + const X = foo() \u00a6 - // old note (+3 -1)' });
  assert.deepEqual(diffFeatures(r, BIG), B(['x:ts', 'na:2', 'nd:1', 'nb:truetrue', '+const', '+x', '+foo', '-old', '-note', '-K:comment'], BIG));
  assert.deepEqual(diffFeatures(rec9({}), BIG), B(['nodiff'], BIG));
  assert.deepEqual(diffFeatures(rec9({ d: '[Makefile] + run it (+0 -0)' }), BIG), B(['x:', 'na:0', 'nd:0', 'nb:falsefalse', '+run', '+it'], BIG));
  assert.deepEqual(diffFeatures(rec9({ d: '[a.js] - x (+0 -200)' }), BIG), B(['x:js', 'na:0', 'nd:6', 'nb:falsetrue', '-x'], BIG)); // the size step is capped at 6
  assert.deepEqual(diffFeatures(rec9({ d: '[a.js] + x (+64 -0)' }), BIG), B(['x:js', 'na:6', 'nd:0', 'nb:truefalse', '+x'], BIG));
  assert.ok(diffFeatures(rec9({ d: '[a.js] + x (+62 -0)' }), BIG).includes(B(['na:5'], BIG)[0])); // log2(63) = 5.98: step 5
  const kinds = (line) => { const f = diffFeatures(rec9({ d: '[a.js] ' + line + ' (+1 -0)' }), BIG); return ['comment', 'testcall', 'module', 'version', 'string'].filter((k) => f.includes(B(['+K:' + k], BIG)[0])); };
  assert.deepEqual(kinds('+ // c'), ['comment']); assert.deepEqual(kinds('+ # c'), ['comment']); assert.deepEqual(kinds('+ * c'), ['comment']); assert.deepEqual(kinds('+ /* c'), ['comment']); assert.deepEqual(kinds('+ <!-- c'), ['comment']); assert.deepEqual(kinds('+ x // c'), []);
  assert.deepEqual(kinds('+ it(\'a\')'), ['testcall']); assert.deepEqual(kinds('+ test (x)'), ['testcall']); assert.deepEqual(kinds('+ describe.skip'), ['testcall']); assert.deepEqual(kinds('+ expect(a)'), ['testcall']); assert.deepEqual(kinds('+ assert.ok'), ['testcall']); assert.deepEqual(kinds('+ itx(a)'), []); assert.deepEqual(kinds('+ test x'), []);
  assert.deepEqual(kinds('+ import a'), ['module']); assert.deepEqual(kinds('+ export b'), ['module']); assert.deepEqual(kinds('+ require(c)'), ['module']); assert.deepEqual(kinds('+ from d'), ['module']); assert.deepEqual(kinds('+ x import'), []); assert.deepEqual(kinds('+ imports'), []);
  assert.deepEqual(kinds('+ v1.2.3'), ['version']); assert.deepEqual(kinds('+ 1.2'), []);
  assert.deepEqual(kinds('+ "a"'), ['string']); assert.deepEqual(kinds("+ 'a'"), ['string']); assert.deepEqual(kinds('+ `a`'), ['string']); assert.deepEqual(kinds('+ key: "v"'), ['string']); assert.deepEqual(kinds('+ key:   \'v\''), ['string']); assert.deepEqual(kinds('+ key = "v"'), []);
  const many = rec9({ d: '[a.js] + ' + Array.from({ length: 14 }, (_, i) => 'w' + i).join(' ') + ' (+1 -0)' });
  assert.ok(diffFeatures(many, BIG).includes(B(['+w11'], BIG)[0])); assert.ok(!diffFeatures(many, BIG).includes(B(['+w12'], BIG)[0])); // the first 12 words of a line
  assert.deepEqual(diffFeatures(r, 0), []);
});
test('forgeFeatures: labels, their words, the issue words; markers when absent', () => {
  assert.deepEqual(forgeFeatures(rec9({ l: 'Bug, pkg: core', i: 'Crash on Save' }), BIG), B(['L:bug', 'l:bug', 'L:pkg: core', 'l:pkg', 'l:core', 'i:crash', 'i:on', 'i:save'], BIG));
  assert.deepEqual(forgeFeatures(rec9({}), BIG), B(['nolabel', 'noissue'], BIG));
  assert.deepEqual(forgeFeatures('plain', BIG), B(['nolabel', 'noissue'], BIG));
  assert.deepEqual(forgeFeatures([ 's', 'labels: ', 'issue: '].join(SEP), BIG), B(['nolabel', 'noissue'], BIG));
  assert.deepEqual(forgeFeatures(rec9({ l: 'a, , b' }), BIG), B(['L:a', 'l:a', 'L:b', 'l:b', 'noissue'], BIG));
  const nine = rec9({ l: Array.from({ length: 9 }, (_, i) => 'x' + i).join(', ') });
  assert.ok(forgeFeatures(nine, BIG).includes(B(['L:x7'], BIG)[0])); assert.ok(!forgeFeatures(nine, BIG).includes(B(['L:x8'], BIG)[0]));
  const longI = rec9({ i: Array.from({ length: 30 }, (_, i) => 'q' + i).join(' ') });
  assert.ok(forgeFeatures(longI, BIG).includes(B(['i:q23'], BIG)[0])); assert.ok(!forgeFeatures(longI, BIG).includes(B(['i:q24'], BIG)[0]));
  assert.deepEqual(forgeFeatures(rec9({ i: '!!' }), BIG), B(['nolabel', 'noissue'], BIG));
  assert.deepEqual(forgeFeatures(rec9({ l: 'x' }), 0), []);
});
test('the files sub-views: each sees one aspect, exactly', () => {
  const r = rec9({ f: 'M packages/core/src/Index.ts, A packages/core/test/a.test.ts, D README.md (+3 more)' });
  assert.deepEqual(filesPathFeatures(r, BIG), B(['w:packages', 'w:core', 'w:src', 'w:index', 'w:ts', 'w:packages', 'w:core', 'w:test', 'w:a', 'w:test', 'w:ts', 'w:readme', 'w:md'], BIG));
  assert.deepEqual(filesExtFeatures(r, BIG), B(['x:ts', 'sx:Mts', 'x:ts', 'sx:Ats', 'x:md', 'sx:Dmd'], BIG));
  assert.deepEqual(filesTopFeatures(r, BIG), B(['t:packages', 't2:packages/core', 't:packages', 't2:packages/core', 't:.', 't2:'], BIG));
  assert.deepEqual(filesTopFeatures(rec9({ f: 'M src/a.ts' }), BIG), B(['t:src', 't2:src'], BIG));
  assert.deepEqual(filesCountFeatures(r, BIG), B(['n:2', 'nA:1', 'nM:1', 'nD:1', 'only:AMD', 'more:true'], BIG));
  assert.deepEqual(filesCountFeatures(rec9({ f: 'M a, M b, M c' }), BIG), B(['n:2', 'nA:0', 'nM:2', 'nD:0', 'only:M', 'more:false'], BIG));
  assert.deepEqual(filesCountFeatures(rec9({}), BIG), B(['n:0', 'nA:0', 'nM:0', 'nD:0', 'only:', 'more:false'], BIG));
  assert.deepEqual(filesTestFeatures(r, BIG), B(['test:some', 'src:some', 'tq:1'], BIG));
  assert.deepEqual(filesTestFeatures(rec9({ f: 'M test/a.js' }), BIG), B(['test:all', 'src:none', 'tq:4'], BIG));
  assert.deepEqual(filesTestFeatures(rec9({ f: 'M a.js' }), BIG), B(['test:none', 'src:all', 'tq:0'], BIG));
  assert.deepEqual(filesTestFeatures(rec9({}), BIG), B(['test:none', 'src:none', 'tq:-1'], BIG));
  assert.deepEqual(filesTestFeatures(rec9({ f: 'M docs/a.md, M b.js' }), BIG), B(['test:none', 'src:some', 'tq:0'], BIG));
  assert.deepEqual(filesMaintFeatures(rec9({ f: 'M pnpm-lock.yaml, M package.json' }), BIG), B(['lock:some', 'pkg:some', 'ci:some', 'cfg:none', 'typ:none'], BIG));
  assert.deepEqual(filesMaintFeatures(rec9({}), BIG), B(['lock:none', 'pkg:none', 'ci:none', 'cfg:none', 'typ:none'], BIG));
  const cfg = (p) => filesMaintFeatures(rec9({ f: 'M ' + p }), BIG).includes(B(['cfg:all'], BIG)[0]);
  for (const p of ['tsconfig.json', 'a/tsconfig.build.json', '.eslintrc.js', 'eslint.config.mjs', '.prettierrc', 'biome.json', 'vite.config.ts', 'x/rollup.config.cjs', '.editorconfig', '.npmrc', '.nvmrc', 'renovate.json', 'turbo.json', 'nx.json', 'lerna.json', 'pnpm-workspace.yaml']) assert.ok(cfg(p), p);
  for (const p of ['src/config.ts', 'tsconfig.ts', 'a.config', 'mytsconfig.jsonx']) assert.ok(!cfg(p), p);
  assert.deepEqual(filesMaintFeatures(rec9({ f: 'M types/a.d.ts' }), BIG), B(['lock:none', 'pkg:none', 'ci:none', 'cfg:none', 'typ:all'], BIG));
  assert.deepEqual(filesDocFeatures(rec9({ f: 'M docs/a.md, M examples/b.js, M c.ts, M d.ts' }), BIG), B(['doc:some', 'ex:some', 'dq:1'], BIG));
  assert.deepEqual(filesDocFeatures(rec9({ f: 'M README.md' }), BIG), B(['doc:all', 'ex:none', 'dq:4'], BIG));
  assert.deepEqual(filesDocFeatures(rec9({}), BIG), B(['doc:none', 'ex:none', 'dq:-1'], BIG));
  const ex = (p) => filesDocFeatures(rec9({ f: 'M ' + p }), BIG).includes(B(['ex:all'], BIG)[0]);
  for (const p of ['example/a.js', 'x/examples/a', 'playground/a', 'demo/a', 'demos/a', 'benchmark/a', 'benchmarks/a', 'bench/a', 'sandbox/a', 'apps/docs/a', 'apps/doc/a']) assert.ok(ex(p), p);
  for (const p of ['myexamples/a', 'src/example.ts', 'apps/web/a']) assert.ok(!ex(p), p);
  assert.deepEqual(filesNameFeatures(r, BIG), B(['b:index.ts', 'sb:Mindex.ts', 'dp:4', 'b:a.test.ts', 'sb:Aa.test.ts', 'dp:4', 'b:readme.md', 'sb:Dreadme.md', 'dp:1'], BIG));
  assert.deepEqual(filesNameFeatures(rec9({ f: 'M a/b/c/d/e/f/g/h.js' }), BIG), B(['b:h.js', 'sb:Mh.js', 'dp:6'], BIG));
  for (const fn of [filesPathFeatures, filesExtFeatures, filesTopFeatures, filesNameFeatures]) assert.deepEqual(fn(rec9({}), BIG), B(['nofiles'], BIG), fn.name);
  for (const fn of [filesPathFeatures, filesExtFeatures, filesTopFeatures, filesCountFeatures, filesTestFeatures, filesMaintFeatures, filesDocFeatures, filesNameFeatures]) assert.deepEqual(fn(r, 0), [], fn.name);
  assert.deepEqual([...FILES_SUBVIEWS], [11, 12, 13, 14, 15, 16, 17, 18]); assert.ok(Object.isFrozen(FILES_SUBVIEWS));
});
test('filesFlatFeatures and allFeatures: one bag, each part in its own slice of the buckets', () => {
  const r = rec9({ s: 'Fix it now', f: 'M src/a.ts', l: 'bug', i: 'crash', d: '[a.ts] + x (+1 -0)' });
  const subs = [filesPathFeatures, filesExtFeatures, filesTopFeatures, filesCountFeatures, filesTestFeatures, filesMaintFeatures, filesDocFeatures, filesNameFeatures];
  assert.deepEqual(filesFlatFeatures(r, 800), subs.flatMap((fn, j) => fn(r, 100).map((i) => i + 100 * j)));
  assert.deepEqual(filesFlatFeatures(r, 807), filesFlatFeatures(r, 800));
  assert.deepEqual(filesFlatFeatures(r, 7), []);
  const all = [textFeatures, filesFlatFeatures, bodyFeatures, authorFeatures, forgeFeatures, diffFeatures];
  assert.deepEqual(allFeatures(r, 4800), all.flatMap((fn, j) => fn(r, 800).map((i) => i + 800 * j)));
  assert.deepEqual(allFeatures(r, 4805), allFeatures(r, 4800)); assert.deepEqual(allFeatures(r, 5), []);
  assert.ok(allFeatures(r, 4800).every((i) => i >= 0 && i < 4800));
});
test('viewFeatures: views 9-20 are the round-9 views', () => {
  const r = rec9({ s: 'Fix it now', f: 'M src/a.ts, A test/b.test.ts', l: 'bug', i: 'crash', d: '[a.ts] + x (+1 -0)' });
  const fns = [diffFeatures, forgeFeatures, filesPathFeatures, filesExtFeatures, filesTopFeatures, filesCountFeatures, filesTestFeatures, filesMaintFeatures, filesDocFeatures, filesNameFeatures, filesFlatFeatures, allFeatures];
  fns.forEach((fn, j) => assert.deepEqual(viewFeatures(9 + j, r, 960), fn(r, 960), fn.name));
  assert.equal(N_VIEWS, 30); assert.deepEqual(viewFeatures(N_VIEWS, r, 960), []);
  assert.deepEqual(viewFeatures(0, r, 960), textFeatures(r, 960)); // the older views are unchanged
  assert.deepEqual(viewFeatures(8, r, 960), unionFeatures(r, 960));
});

// ---------------- round 11: the diff-shape views, against an independent reference ----------------
const KEYS = ['a', 'd', 'mv', 'ws', 'rn', 'rr', 'nm', 'cm', 'im', 'sa', 'sd', 'hp', 'hn', 'bn', 'ht', 'n', 'big'];
const seg11 = (o) => KEYS.map((k) => k + '=' + o[k]).join(' ');
const rec11 = (o, subj = 'tidy the cache layer') => [subj, 'files: M src/a.js', 'dshape: ' + seg11(o)].join(SEP);
const Z = { a: 0, d: 0, mv: 0, ws: 0, rn: 0, rr: 0, nm: 0, cm: 0, im: 0, sa: 0, sd: 0, hp: 0, hn: 0, bn: 0, ht: 0, n: 1, big: 0 };
const L2 = (n) => Math.min(Math.floor(Math.log2(n + 1)), 6);
const Q5 = (x, tot) => (tot > 0 ? Math.min(4, Math.floor((5 * x) / tot)) : -1);
const M1 = (...xs) => Math.max(1, ...xs);
const REF = {
  21: (d) => ['mv:' + L2(d.mv), 'mvd:' + Q5(d.mv, d.d), 'mva:' + Q5(d.mv, d.a), 'mvpure:' + (d.mv > 0 && d.mv === d.a && d.mv === d.d)],
  22: (d) => ['rn:' + L2(d.rn), 'rr:' + L2(d.rr), 'rnq:' + Q5(d.rn, M1(d.a, d.d)), 'nm:' + L2(d.nm), 'nmq:' + Q5(d.nm, M1(d.a, d.d)), 'rrany:' + (d.rr > 0)],
  23: (d) => ['a:' + L2(d.a), 'd:' + L2(d.d), 'bal:' + (d.a + d.d > 0 ? Math.round((3 * (d.a - d.d)) / (d.a + d.d)) : 'none'), 'pureadd:' + (d.d === 0 && d.a > 0), 'puredel:' + (d.a === 0 && d.d > 0), 'tot:' + L2(d.a + d.d)],
  24: (d) => ['hp:' + L2(d.hp), 'hn:' + L2(d.hn), 'hpq:' + Q5(d.hp, d.a), 'hpgt:' + (d.hp > d.hn) + (d.hn > 0), 'bn:' + Math.min(d.bn, 3), 'ht:' + Math.min(d.ht, 3)],
  25: (d) => ['ws:' + L2(d.ws), 'wsq:' + Q5(d.ws, M1(d.a, d.d)), 'cm:' + L2(d.cm), 'cmq:' + Q5(d.cm, M1(d.a + d.d)), 'im:' + L2(d.im), 'imq:' + Q5(d.im, M1(d.a + d.d))],
  26: (d) => ['sa:' + L2(d.sa), 'sd:' + L2(d.sd), 'sg:' + (d.sa > 0) + (d.sd > 0), 'sgq:' + Q5(d.sa + d.sd, M1(d.a + d.d))],
  27: (d) => ['n:' + Math.min(d.n, 3), 'big:' + d.big, 'sz:' + L2(d.a + d.d), 'nz:' + Math.min(d.n, 3) + '-' + L2(d.a + d.d)],
  28: (d) => ['bal:' + (Math.abs(d.a - d.d) * 5 <= M1(d.a, d.d)), 'grow:' + (d.a > 2 * d.d), 'shrink:' + (d.d > 2 * d.a), 'reshape:' + ((d.mv + d.rn + d.ws + d.nm) * 2 >= M1(d.a, d.d)), 'mvrn:' + (d.mv > 0) + (d.rn > 0), 'hot:' + (d.hp > 0) + (d.bn > 0) + (d.ht > 0)],
};
const FNS = { 21: dsMoveFeatures, 22: dsRenameFeatures, 23: dsBalanceFeatures, 24: dsHotFeatures, 25: dsNoiseFeatures, 26: dsStructFeatures, 27: dsSizeFeatures, 28: dsCrossFeatures };
test('the diff-shape sub-views: the exact features, on a hand-made record', () => {
  const d = { ...Z, a: 10, d: 8, mv: 4, rn: 2, rr: 1, nm: 1, im: 1, sa: 1, sd: 1, hp: 2, ht: 1, ws: 0, cm: 3 };
  const t = rec11(d);
  assert.deepEqual(dsMoveFeatures(t, BIG), B(['mv:2', 'mvd:2', 'mva:2', 'mvpure:false'], BIG));
  assert.deepEqual(dsRenameFeatures(t, BIG), B(['rn:1', 'rr:1', 'rnq:1', 'nm:1', 'nmq:0', 'rrany:true'], BIG));
  assert.deepEqual(dsBalanceFeatures(t, BIG), B(['a:3', 'd:3', 'bal:0', 'pureadd:false', 'puredel:false', 'tot:4'], BIG));
  assert.deepEqual(dsHotFeatures(t, BIG), B(['hp:1', 'hn:0', 'hpq:1', 'hpgt:truefalse', 'bn:0', 'ht:1'], BIG));
  assert.deepEqual(dsNoiseFeatures(t, BIG), B(['ws:0', 'wsq:0', 'cm:2', 'cmq:0', 'im:1', 'imq:0'], BIG));
  assert.deepEqual(dsStructFeatures(t, BIG), B(['sa:1', 'sd:1', 'sg:truetrue', 'sgq:0'], BIG));
  assert.deepEqual(dsSizeFeatures(t, BIG), B(['n:1', 'big:0', 'sz:4', 'nz:1-4'], BIG));
  assert.deepEqual(dsCrossFeatures(t, BIG), B(['bal:true', 'grow:false', 'shrink:false', 'reshape:true', 'mvrn:truetrue', 'hot:truefalsetrue'], BIG));
});
test('the diff-shape sub-views match an independent reference on random records, at the quintile and log steps', () => {
  let seed = 4242; const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const pick = (max) => (rnd() < 0.3 ? Math.floor(rnd() * 4) : rnd() < 0.5 ? Math.floor(rnd() * 40) : Math.floor(rnd() * max));
  for (let k = 0; k < 600; k++) {
    const a = pick(200), dd = pick(200), o = { ...Z, a, d: dd, mv: Math.min(pick(60), a, dd), ws: pick(10), rn: pick(30), rr: pick(5), nm: pick(10), cm: pick(10), im: pick(10), sa: pick(6), sd: pick(6), hp: pick(20), hn: pick(8), bn: pick(5), ht: pick(5), n: 1 + pick(3), big: rnd() < 0.2 ? 1 : 0 };
    if (k % 7 === 0) { o.mv = a; o.d = a; } // a pure move
    const t = rec11(o);
    for (const v of Object.keys(REF)) assert.deepEqual(FNS[v](t, 4099), B(REF[v](o), 4099), v + ' ' + seg11(o));
  }
});
test('the quintile steps, exactly', () => {
  const at = (mv, d) => dsMoveFeatures(rec11({ ...Z, a: 9, d, mv }), BIG);
  for (const [mv, d, q] of [[0, 10, 0], [1, 10, 0], [1, 5, 1], [2, 10, 1], [3, 10, 1], [4, 10, 2], [5, 10, 2], [6, 10, 3], [8, 10, 4], [9, 10, 4], [10, 10, 4], [7, 5, 4]]) assert.ok(at(mv, d).includes(B(['mvd:' + q], BIG)[0]), mv + '/' + d);
  assert.ok(dsMoveFeatures(rec11({ ...Z, a: 9, d: 0, mv: 0 }), BIG).includes(B(['mvd:-1'], BIG)[0])); // nothing removed: no share
});
test('the diff-shape views answer a marker when there is no shape, and read nothing else', () => {
  for (const t of ['subject only', 'subj' + SEP + 'files: M a.js', rec9({ s: 'x', d: 'a=1' }), 'x' + SEP + 'dshape: (none)', 'x' + SEP + 'dshape: a=1 d=2', 'x' + SEP + 'dshape: ' + seg11(Z) + ' z=1', 'x' + SEP + 'dshape: ' + seg11(Z).replace('a=0', 'a=x')]) for (const v of Object.keys(FNS)) assert.deepEqual(FNS[v](t, 512), B(['nods'], 512), v + ' ' + t.slice(0, 30));
  const a = rec11({ ...Z, a: 3 }, 'one subject'), b = rec11({ ...Z, a: 3 }, 'another subject');
  for (const v of Object.keys(FNS)) assert.deepEqual(FNS[v](a, 512), FNS[v](b, 512)); // the subject does not matter
  assert.deepEqual(subjectOf(a), 'one subject');
  assert.deepEqual(textFeatures(rec11(Z, 'fix the bug'), 512), textFeatures('fix the bug' + SEP + 'files: M src/a.js', 512)); // the older views do not see the segment
});
test('viewFeatures 21-29: the eight shape sub-views and the flat bag', () => {
  const t = rec11({ ...Z, a: 12, d: 3, mv: 2, hp: 1, bn: 1 });
  DS_SUBVIEWS.forEach((v, j) => assert.deepEqual(viewFeatures(v, t, 960), FNS[21 + j](t, 960)));
  assert.deepEqual([...DS_SUBVIEWS], [21, 22, 23, 24, 25, 26, 27, 28]);
  assert.deepEqual(viewFeatures(29, t, 960), dsFlatFeatures(t, 960));
  const flat = dsFlatFeatures(t, 960);
  assert.deepEqual(flat, Object.keys(FNS).flatMap((v, j) => FNS[v](t, 120).map((i) => i + j * 120)));
  assert.ok(flat.every((i) => i >= 0 && i < 960)); assert.deepEqual(dsFlatFeatures(t, 7), Object.keys(FNS).flatMap((v, j) => FNS[v](t, 0).map((i) => i + j * 0))); // fewer buckets than sub-views
  assert.deepEqual(dsFlatFeatures('plain', 800), Object.keys(FNS).flatMap((v, j) => FNS[v]('plain', 100).map((i) => i + j * 100)));
});
