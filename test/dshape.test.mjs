import test from 'node:test';
import assert from 'node:assert/strict';
import { dshape, dshapeOfEdits, parseShape, LINES, CELLS, CAP } from '../src/dshape.mjs';

const sh = (oldT, newT, path = 'a.js') => parseShape(dshape([{ path, old: oldT, neu: newT }]));
const lines = (...xs) => xs.join('\n') + '\n';
const ZERO = { a: 0, d: 0, mv: 0, ws: 0, rn: 0, rr: 0, nm: 0, cm: 0, im: 0, sa: 0, sd: 0, hp: 0, hn: 0, bn: 0, ht: 0, n: 1, big: 0 };
const is = (got, over) => assert.deepEqual(got, { ...ZERO, ...over });

test('nothing to read: the segment is "(none)"', () => {
  for (const x of [undefined, null, 5, 'x', {}, [], [null], [undefined], [5], [{}], [{ path: 'a', old: 'x' }], [{ path: 'a', neu: 'x' }], [{ path: 'a', old: 1, neu: 'x' }], [{ path: 'a', old: 'x', neu: null }]]) assert.equal(dshape(x), '(none)');
  assert.equal(parseShape('(none)'), null);
});
test('the exact segment', () => {
  assert.equal(dshape([{ path: 'src/core/a.js', old: lines('a', 'b'), neu: lines('a', 'c', 'd') }]), 'a=2 d=1 mv=0 ws=0 rn=1 rr=0 nm=0 cm=0 im=0 sa=0 sd=0 hp=0 hn=0 bn=0 ht=1 n=1 big=0');
  assert.equal(dshape([{ path: 'a.js', old: 'x', neu: 'x' }]), 'a=0 d=0 mv=0 ws=0 rn=0 rr=0 nm=0 cm=0 im=0 sa=0 sd=0 hp=0 hn=0 bn=0 ht=0 n=1 big=0');
});
test('additions, deletions, a new file, a deleted file, blank lines do not count', () => {
  is(sh(lines('a', 'b'), lines('a', 'b', 'c', 'd', 'e')), { a: 3 });
  is(sh(lines('a', 'b', 'c', 'd'), lines('a', 'd')), { d: 2 });
  is(sh('', lines('one', 'two', 'three')), { a: 3 });
  is(sh(lines('one', 'two'), ''), { d: 2 });
  is(sh(lines('a', 'b'), lines('a', '', '   ', 'b')), {});
  is(sh('same', 'same'), {});
  is(sh(lines('a', 'x', 'b'), lines('a', 'y', 'b')), { a: 1, d: 1, rn: 1 }); // a one-word line is a rename too
  is(sh(lines('(', '))', '((('), lines('(', '[[', '(((')), { a: 1, d: 1 });
});
test('CRLF is not a change; indentation and re-spacing are white-space changes', () => {
  is(sh('a\r\nb\r\n', 'a\nb\n'), {});
  is(sh('  foo()\n', '    foo()\n'), { a: 1, d: 1, ws: 1 });
  is(sh('x   =   1\n', 'x = 1\n'), { a: 1, d: 1, ws: 1 });
  is(sh('  foo()\n', 'foo()\n'), { a: 1, d: 1, ws: 1 });
});
test('moved code: removed in one place, added in another', () => {
  is(sh(lines('A', 'B', 'C', 'D'), lines('C', 'D', 'A', 'B')), { a: 2, d: 2, mv: 2 });
  is(sh(lines('f1', 'f2', 'g1', 'g2', 'h'), lines('g1', 'g2', 'f1', 'f2', 'h')), { a: 2, d: 2, mv: 2 });
  is(sh(lines('a', 'b', 'c'), lines('b', 'c', 'a')), { a: 1, d: 1, mv: 1 });
  is(sh(lines('a', 'b', 'c'), lines('c', 'b', 'a')), { a: 2, d: 2, mv: 2 }); // a full reversal keeps one line in place
  is(sh(lines('a', 'x'), lines('a', 'y', 'z')), { a: 2, d: 1, rn: 1 }); // nothing moved
  is(sh(lines('a', 'b', 'a'), lines('a', 'a', 'b')), { a: 1, d: 1, mv: 1 });
});
test('white space only: the same line once its spaces are gone', () => {
  is(sh(lines('x=1', 'y'), lines('x = 1', 'y')), { a: 1, d: 1, ws: 1 });
  is(sh(lines('f(a,b)'), lines('f( a , b )')), { a: 1, d: 1, ws: 1 });
  is(sh(lines('foo bar'), lines('foobar')), { a: 1, d: 1, ws: 1 });
});
test('a rename: a line that differs from its partner in one or two identifiers', () => {
  is(sh(lines('const user = get(x);'), lines('const person = get(x);')), { a: 1, d: 1, rn: 1 });
  is(sh(lines('const user = get(x);', 'return user.name;'), lines('const person = get(x);', 'return person.name;')), { a: 2, d: 2, rn: 2, rr: 1 });
  is(sh(lines('a(b, c);'), lines('a(d, e);')), { a: 1, d: 1, rn: 1 }); // two identifiers
  is(sh(lines('a(b, c, d);'), lines('a(e, f, g);')), { a: 1, d: 1 }); // three: not a rename
  is(sh(lines('foo(1);'), lines('foo(1); bar();')), { a: 1, d: 1 }); // another skeleton
  is(sh(lines('foo(1);'), lines('foo(1)')), { a: 1, d: 1 });
  is(sh(lines('r(u);', 'r(w);'), lines('r(v);')), { a: 1, d: 2, rn: 1 }); // the first partner that fits
  is(sh(lines('p(a, b, c);', 'p(a, x, c);'), lines('p(q, r, s);', 'p(a, y, c);')), { a: 2, d: 2, rn: 1 }); // the three-way line is skipped for the one-way partner
  is(sh(lines('x = old1;', 'y = old2;'), lines('x = new1;', 'y = new2;')), { a: 2, d: 2, rn: 2 }); // two different renames: none repeats
  is(sh(lines('one(a);', 'two(a);', 'three(a);'), lines('one(b);', 'two(b);', 'three(c);')), { a: 3, d: 3, rn: 3, rr: 1 });
});
test('a retuned number: the same line with other digits', () => {
  is(sh(lines('timeout = 10;'), lines('timeout = 20;')), { a: 1, d: 1, nm: 1 });
  is(sh(lines('size = 1.5 * n;'), lines('size = 2.25 * n;')), { a: 1, d: 1, nm: 1 });
  is(sh(lines('a = 1;'), lines('b = 1;')), { a: 1, d: 1, rn: 1 }); // an identifier, not a number
});
test('comments and imports among the real changes', () => {
  is(sh('', lines('// a', '# b', '/* c', ' * d', '<!-- e', '-- f', '; g', 'x // trailing', 'plain')), { a: 9, cm: 7 });
  is(sh(lines('// gone'), ''), { d: 1, cm: 1 });
  is(sh('', lines('import a from "a";', 'export { b };', 'export * from "c";', 'from d import e', 'require("f");', '#include <g>', 'use std::io;', 'using System;')), { a: 8, im: 8 });
  is(sh('', lines('important();', 'export const x = 1;', 'const y = require("z");', 'imports = 1;')), { a: 4 });
  is(sh(lines('import a from "a";'), lines('import b from "b";')), { a: 1, d: 1, rn: 1, rr: 1 }); // a rename is not counted as an import
});
test('definitions added and removed', () => {
  is(sh('', lines('function a() {}', 'def b(x):', 'fn c()', 'func d()', 'class E', 'struct F', 'interface G', 'enum H', 'trait I', 'impl J', 'type K = L', 'public void m()', 'private int n', 'protected o', 'static p', 'export default async function q()', 'pub async fn r()', '  async def s()')), { a: 18, sa: 18 });
  is(sh(lines('class Old {', 'def gone():'), ''), { d: 2, sd: 2 });
  is(sh('', lines('classic()', 'define x', 'typeof y', 'functional', 'declare z')), { a: 5 });
});
test('performance words, added and removed', () => {
  is(sh('', lines('cache it', 'memoize(f)', 'lazy load', 'batch the calls', 'pool of workers', 'reuse the buffer', 'avoid copying', 'skip empty', 'fast path', 'optimise it', 'optimize it', 'allocate once', 'run in parallel', 'concurrent map', 'inline it', 'a buffer', 'precompute x', 'throttle', 'debounce', 'defer work', 'simd lanes', 'O(n log n)', 'O(1) lookup')), { a: 23, hp: 23 });
  is(sh('', lines('foo(x)', 'o(1)', 'Hello(world)', 'zero(y)')), { a: 4 }); // big-O notation is a capital O and a bracket on its own
  is(sh(lines('no cache here'), lines('plain')), { a: 1, d: 1, hn: 1 });
  is(sh('', lines('cacheline', 'cachemiss', 'recached', 'a pooling', 'batching x', 'precomputed', 'fastest', 'avoided', 'skipping')), { a: 9, hp: 6 }); // a word boundary on each side, with the endings the pattern lists
  is(sh('', lines('nothing special', 'x = 1 + 2')), { a: 2 });
});
test('paths: benchmark and hot-path files', () => {
  const bn = (p) => parseShape(dshape([{ path: p, old: 'a', neu: 'b' }])).bn, ht = (p) => parseShape(dshape([{ path: p, old: 'a', neu: 'b' }])).ht;
  for (const p of ['bench/a.js', 'src/benchmarks/x.rs', 'perf/a.py', 'profiling/x.go', 'a.bench.js', 'x_perf.go', 'a-perf.js', 'perf.md', 'src/bench.ts', 'src/benched/x.js', 'x.benchmark.ts', 'a/profile.js', 'a/performance_test.go']) assert.equal(bn(p), 1, p);
  for (const p of ['src/utils/a.js', 'README.md', 'x/superb.js', 'src/sbench/x.js']) assert.equal(bn(p), 0, p);
  for (const p of ['core/x.js', 'src/runtime/y.rs', 'render/a.js', 'renderer/a.js', 'rendering/a.js', 'parser/z.go', 'lexer/a', 'compiler/b.c', 'vm/c.c', 'kernel/d.c', 'hot/e', 'fast/f', 'native/a.cc', 'simd/b', 'gpu/c', 'engine/d.js']) assert.equal(ht(p), 1, p);
  for (const p of ['src/utils/a.js', 'core.js', 'a/coreutils/x.js', 'hotel/a.js', 'x/vmware/a.js']) assert.equal(ht(p), 0, p);
  assert.equal(parseShape(dshape([{ path: 7, old: 'a', neu: 'b' }])).bn, 0); // a path that is not a string
});
test('several files add up; a rename that repeats across files counts once', () => {
  const r = parseShape(dshape([
    { path: 'bench/a.js', old: lines('v = user;'), neu: lines('v = person;') },
    { path: 'core/b.js', old: lines('w = user;', 'x'), neu: lines('w = person;', 'x', 'y') },
    { path: 'c.js', old: '', neu: lines('// n') },
  ]));
  assert.deepEqual(r, { ...ZERO, a: 4, d: 2, rn: 2, rr: 1, cm: 1, bn: 1, ht: 1, n: 3 });
  assert.deepEqual(parseShape(dshape([{ path: 'a', old: 'x', neu: 'y' }, null, { path: 'b', old: 'p', neu: 'q' }])), { ...ZERO, a: 2, d: 2, rn: 2, n: 2 });
});
test('a very long file: the diff is cut, the shape says so', () => {
  const many = (p, n) => Array.from({ length: n }, (_, i) => p + i).join('\n');
  assert.equal(sh('', many('x', LINES - 1)).big, 0);
  assert.equal(sh('', many('x', LINES + 1)).big, 1);
  assert.equal(sh(many('x', LINES + 1), '').big, 1);
  assert.equal(sh('', many('x', LINES + 50)).a, LINES);
  assert.equal(sh(many('x', LINES), many('x', LINES)).big, 0);
  // too many cells for the in-order diff: the multiset difference, no moves counted
  const half = Math.floor(Math.sqrt(CELLS)) + 10;
  const r = sh(many('o', half), many('n', half));
  assert.equal(r.big, 1); assert.equal(r.a, half); assert.equal(r.d, half); assert.equal(r.mv, 0);
  const ok = sh(many('o', 100), many('n', 100)); assert.equal(ok.big, 0);
  const mixed = sh(many('o', half) + '\nkeep1\nkeep2', 'keep1\nkeep2\n' + many('n', half));
  assert.equal(mixed.big, 1); assert.equal(mixed.mv, 0);
  assert.ok(mixed.a >= half && mixed.d >= half);
  // a shared head and tail are cut before the table is sized
  const cutHeadTail = sh(many('h', 3000) + '\nchanged-old\n' + many('t', 3000), many('h', 3000) + '\nchanged-new\n' + many('t', 3000));
  assert.deepEqual([cutHeadTail.big, cutHeadTail.a, cutHeadTail.d], [1, 1, 1]); // the lines past LINES were cut first
});
test('every count is capped', () => {
  const big = 'x'.repeat(5);
  const f = (i) => ({ path: 'p' + i, old: '', neu: Array.from({ length: LINES }, (_, k) => big + i + '_' + k).join('\n') });
  const r = parseShape(dshape([f(1), f(2), f(3)]));
  assert.equal(r.a, CAP); assert.equal(CAP, 9999);
  assert.equal(parseShape(dshape([f(1), f(2)])).a, 2 * LINES);
});
test('never throws on garbage, always a segment or "(none)"', () => {
  const weird = ['\u0000\u0001', '\ud800', 'é'.repeat(50), '{'.repeat(300), '\n\n\n', ' ', '\t', 'a\u2028b'];
  for (const a of weird) for (const b of weird) { const s = dshape([{ path: a, old: a, neu: b }]); assert.ok(s === '(none)' || parseShape(s) !== null); }
});
test('parseShape: the whole segment or nothing', () => {
  const good = 'a=1 d=2 mv=3 ws=4 rn=5 rr=6 nm=7 cm=8 im=9 sa=10 sd=11 hp=12 hn=13 bn=14 ht=15 n=16 big=0';
  assert.deepEqual(parseShape(good), { a: 1, d: 2, mv: 3, ws: 4, rn: 5, rr: 6, nm: 7, cm: 8, im: 9, sa: 10, sd: 11, hp: 12, hn: 13, bn: 14, ht: 15, n: 16, big: 0 });
  assert.deepEqual(parseShape('  ' + good + '  '), parseShape(good));
  for (const bad of [undefined, null, 5, '', '(none)', good + ' z=1', good.replace(' big=0', ''), good.replace('a=1', 'a=x'), good.replace('a=1', 'a=-1'), good.replace('a=1', 'a=1.5'), good.replace('a=1', 'A=1'), good.replace('big=0', 'big='), good.replace('a=1 ', 'a=1 a=1 '), good.replace('d=2', 'e=2'), good.replace(/ /g, ',')]) assert.equal(parseShape(bad), null, String(bad));
});

// ---------- the sequence diff against an independent reference ----------
const PUNCT = ['(', '((', '(((', ')', '))', '[', ']', '{', '}', '<', '>', '|', '~', '^', '%', '@', '!', '?'];
const lcsLen = (A, B) => { const M = Array.from({ length: A.length + 1 }, () => new Array(B.length + 1).fill(0)); for (let i = 1; i <= A.length; i++) for (let j = 1; j <= B.length; j++) M[i][j] = A[i - 1] === B[j - 1] ? M[i - 1][j - 1] + 1 : Math.max(M[i - 1][j], M[i][j - 1]); return M[A.length][B.length]; };
test('the diff is a longest common subsequence: added and removed match an independent reference on random files', () => {
  let seed = 12345; const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let k = 0; k < 400; k++) {
    const alpha = PUNCT.slice(0, 3 + Math.floor(rnd() * (PUNCT.length - 2)));
    const mk = () => Array.from({ length: Math.floor(rnd() * 14) }, () => alpha[Math.floor(rnd() * alpha.length)]);
    const A = mk(), B = k % 3 === 0 ? [...A.slice(0, 3), ...mk(), ...A.slice(-2)] : mk(); // every third pair shares a head and a tail
    const r = sh(A.join('\n'), B.join('\n')), L = lcsLen(A, B);
    assert.equal(r.a, B.length - L, JSON.stringify([A, B])); assert.equal(r.d, A.length - L, JSON.stringify([A, B]));
    assert.ok(r.mv <= Math.min(r.a, r.d)); assert.equal(r.big, 0);
    const swap = sh(B.join('\n'), A.join('\n')); assert.equal(swap.a, r.d); assert.equal(swap.d, r.a); assert.equal(swap.mv, r.mv);
  }
});
test('the diff: a shared head and tail never overlap, the first lines may differ, the end of one side never matches the end of the other', () => {
  is(sh(lines('(', '('), lines('(', '(', '(')), { a: 1 });
  is(sh(lines('(', '(', '('), lines('(', '(')), { d: 1 });
  is(sh(lines('(', '(', ')'), lines('(', ')')), { d: 1 });
  is(sh(lines('(', ')', ')'), lines(')', ')')), { d: 1 });
  is(sh(lines('(', '))'), lines('[[', '(', ']')), { a: 2, d: 1 }); // one line in common
  is(sh(lines('(', '['), lines('[[', '(', ']')), { a: 2, d: 1 }); // the first old line matches the second new line
  is(sh(lines('[[', '(', ']'), lines('(', '[')), { a: 1, d: 2 });
  is(sh(lines('(', '[', '{'), lines('<', '(', '[', '>')), { a: 2, d: 1 });
  is(sh(lines('<', '(', '[', '>'), lines('(', '[', '{')), { a: 1, d: 2 });
  is(sh(lines('(', '(', ')', ')'), lines(')', ')', '(', '(')), { a: 2, d: 2, mv: 2 });
  is(sh(lines('(', ')', '('), lines(')', '(', ')')), { a: 1, d: 1 });
});
test('the diff table: the in-order diff up to CELLS cells, the multiset difference past it', () => {
  const ids = (p, n) => Array.from({ length: n }, (_, i) => `[${p}${i}]`).join('\n');
  assert.equal(sh(ids('a', 1500), ids('b', CELLS / 1500)).big, 0); // exactly CELLS cells: still in order
  assert.equal(sh(ids('a', 1501), ids('b', CELLS / 1500)).big, 1);
  assert.equal(sh(ids('a', 1500), ids('b', CELLS / 1500 + 1)).big, 1);
  assert.equal(sh(ids('a', 1500), ids('b', CELLS / 1500)).a, CELLS / 1500);
});
test('the shared tail is cut before the table is sized: a long file with a short change still diffs in order', () => {
  const tail = Array.from({ length: 3000 }, (_, i) => `[t${i}]`).join('\n'), ids = (p, n) => Array.from({ length: n }, (_, i) => `[${p}${i}]`).join('\n');
  assert.equal(sh(ids('a', 50) + '\n' + tail, ids('b', 50) + '\n' + tail).big, 0);
  assert.equal(sh(tail + '\n' + ids('a', 50), tail + '\n' + ids('b', 50)).big, 0); // and the shared head
  const bothEnds = sh(tail + '\n' + ids('a', 50) + '\n' + tail, tail + '\n' + ids('b', 50) + '\n' + tail);
  assert.equal(bothEnds.big, 1); // 6,050 lines: over LINES, cut first
});

// ---------- the same shape from a patch: the lines a unified diff shows ----------
const ed = (files) => parseShape(dshapeOfEdits(files));
test('dshapeOfEdits: the same counts from the removed and added lines of a patch', () => {
  assert.equal(dshapeOfEdits(undefined), '(none)'); assert.equal(dshapeOfEdits([]), '(none)'); assert.equal(dshapeOfEdits([null, 5, {}, { path: 'a', rem: 'x', add: [] }, { path: 'a', rem: [1], add: [] }, { path: 'a', rem: [], add: [null] }]), '(none)');
  assert.deepEqual(ed([{ path: 'a.js', rem: [], add: ['x1', 'x2'] }]), { ...ZERO, a: 2, nm: 0 });
  assert.deepEqual(ed([{ path: 'a.js', rem: ['  foo()'], add: ['    foo()'] }]), { ...ZERO, a: 1, d: 1, ws: 1 });
  assert.deepEqual(ed([{ path: 'core/a.js', rem: ['f(1)', 'const user = get(x);', 'return user.name;'], add: ['const person = get(x);', 'return person.name;', 'f(1)', '// done', 'import q from "q";'] }]), { ...ZERO, a: 5, d: 3, mv: 1, rn: 2, rr: 1, cm: 1, im: 1, ht: 1 });
  assert.deepEqual(ed([{ path: 'a', rem: ['x'], add: [''] }, { path: 'bench/b', rem: [], add: ['  '] }]), { ...ZERO, d: 1, bn: 1, n: 2 }); // blank lines do not count
  assert.deepEqual(ed([{ path: 7, rem: ['x'], add: ['y'] }]), { ...ZERO, a: 1, d: 1, rn: 1 });
  const many = Array.from({ length: LINES + 5 }, (_, i) => `[${i}]`);
  const big = ed([{ path: 'a', rem: [], add: many }]); assert.equal(big.big, 1); assert.equal(big.a, LINES);
  assert.equal(ed([{ path: 'a', rem: many, add: [] }]).big, 1); assert.equal(ed([{ path: 'a', rem: [], add: many.slice(0, LINES) }]).big, 0);
});
test('a diff of full texts and the lines of its patch give one shape', () => {
  const cases = [ // [old text, new text, the lines git would show removed, the lines it would show added]
    [lines('const user = get(x);', 'return user.name;', 'z'), lines('const person = get(x);', 'return person.name;', '// done', 'z'), ['const user = get(x);', 'return user.name;'], ['const person = get(x);', 'return person.name;', '// done']],
    [lines('a', 'b', 'c'), lines('a', 'B', 'c', 'd'), ['b'], ['B', 'd']],
    [lines('  x();', 'y();'), lines('x();', '  y();', 'import q from "q";'), ['  x();', 'y();'], ['x();', '  y();', 'import q from "q";']],
    [lines('timeout = 10;', 'cache = 1;'), lines('timeout = 20;', 'cache = 1;', 'function fast() {}'), ['timeout = 10;'], ['timeout = 20;', 'function fast() {}']],
    [lines('m();', 'n();', 'k();', 'p();', 'q();'), lines('k();', 'p();', 'q();', 'm();', 'n();'), ['m();', 'n();'], ['m();', 'n();']],
  ];
  for (const [o, n, rem, add] of cases.slice(0, 5)) assert.deepEqual(ed([{ path: 'a.js', rem, add }]), sh(o, n), o);
});

test('a tie between two optimal alignments is broken one way, the removal first (the other choice counts one rename fewer on this pair)', () => {
  const old = ['y(z)', '  a', 'y(z)', 'a', '  a', '}'], neu = ['b', 'e', 'a  ', 'x = 1', '  a'];
  assert.equal(dshape([{ path: 'src/x.js', old: old.join('\n'), neu: neu.join('\n') }]), 'a=4 d=5 mv=0 ws=1 rn=1 rr=0 nm=0 cm=0 im=0 sa=0 sd=0 hp=0 hn=0 bn=0 ht=0 n=1 big=0');
});
