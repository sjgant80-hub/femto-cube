// dshape.mjs — ROUND 11. The SHAPE of a change: what it DID, in a dozen counts. Computed from the lines a change removed and added — either found here by a sequence diff of the full old and
// new text of each file (dshape, what the miner does) or read from a unified patch the user already has (dshapeOfEdits, what the command line and the page do); the two agree because the
// diff is white-space sensitive and optimal, like git's. (The mined records keep only about four changed lines a file, and a multiset diff cancels a moved line: neither can say what moved.)
//   a d    lines added / removed (blank lines are not counted)
//   mv     lines removed in one place and added in another, character for character: code that MOVED
//   ws     lines that differ only in white space (an indentation change, a re-spaced expression)
//   rn rr  lines that differ from their partner in one or two identifiers only (a RENAME), and how many identifier pairs were renamed in at least two lines
//   nm     lines that differ from their partner in a number only (a tuned constant)
//   cm     comment-only lines among the real changes
//   im     import / export / require / use lines among the real changes
//   sa sd  definition lines (function, class, struct, ...) added / removed
//   hp hn  lines with a performance word (cache, memo, lazy, batch, pool, reuse, avoid, optimise, alloc, parallel, inline, ..., O(n)) added / removed
//   bn ht  files on a benchmark / profiling path, files on a hot-path directory (core, runtime, engine, render, parser, lexer, compiler, vm, kernel, native, simd, gpu)
//   n big  how many files were read, and 1 when a file was too long to diff in order (its moves are then not counted)
// The segment reads "a=14 d=9 mv=3 ... n=2 big=0", or "(none)". Pure and total: never throws, bounded work (at most LINES lines a side, one DP table of at most CELLS cells).
export const LINES = 4000, CELLS = 3000000, CAP = 9999;
const IDENT = /[A-Za-z_$][A-Za-z0-9_$]*/g;
const COMMENT = /^\s*(\/\/|#|\*|\/\*|<!--|--|;)/;
const IMPORT = /^\s*(import\b|export\s+(\{|\*)|from\s|require\(|use\s|#include\b|using\s)/;
const SIG = /^\s*(export\s+)?(default\s+)?(pub\s+)?(async\s+)?(def|fn|func|function|class|struct|interface|enum|trait|impl|type|public|private|protected|static)\b/;
const PERF = /\b(cache[ds]?|caching|memo\w*|lazy|lazily|batch\w*|pool\w*|reuse[ds]?|avoid\w*|skip\w*|fast\w*|optimi[sz]\w*|alloc\w*|parallel\w*|concurren\w*|inline[ds]?|buffer\w*|precomput\w*|throttl\w*|debounc\w*|defer\w*|simd)\b/i, BIGO = /\bO\([^)]*\)/;
const BENCH = /(^|\/)(bench\w*|perf\w*|profil\w*)(\/|\.|$)|[._-](bench|benchmark|perf)\b/i;
const HOT = /(^|\/)(core|runtime|engine|render\w*|parser|lexer|compiler|vm|kernel|hot|fast|native|simd|gpu)\//i;

const norm = (l) => l.trim().replace(/\s+/g, ' ');
const nowhite = (l) => l.replace(/\s+/g, '');
const same = (l) => l;
const bump = (m, k) => m.set(k, (m.get(k) || 0) + 1);
/** pairUp(xs, ys, keyOf) → how many of ys are matched one to one by key against xs, and what is left of each; each y takes the first unmatched x with its key */
function pairUp(xs, ys, keyOf) {
  const q = new Map();
  xs.forEach((x, i) => { const k = keyOf(x); if (!q.has(k)) q.set(k, []); q.get(k).push(i); });
  const usedX = new Set(), usedY = new Set();
  ys.forEach((y, j) => { const l = q.get(keyOf(y)); if (l && l.length) { usedX.add(l.shift()); usedY.add(j); } });
  return { n: usedX.size, xs: xs.filter((_, i) => !usedX.has(i)), ys: ys.filter((_, j) => !usedY.has(j)) };
}

/** editShape(removed, added, ren, big) → the counts of one file's edit; ren collects the identifier renames of the whole change */
function editShape(rem0, add0, ren, big) {
  let rem = rem0.filter((l) => norm(l) !== ''), add = add0.filter((l) => norm(l) !== '');
  const s = { a: add.length, d: rem.length, mv: 0, ws: 0, rn: 0, nm: 0, cm: 0, im: 0, sa: 0, sd: 0, hp: 0, hn: 0, big };
  let p = pairUp(rem, add, same); s.mv = p.n; rem = p.xs; add = p.ys;
  p = pairUp(rem, add, norm); s.ws = p.n; rem = p.xs; add = p.ys;
  p = pairUp(rem, add, nowhite); s.ws += p.n; rem = p.xs; add = p.ys;
  const skel = (l) => l.replace(IDENT, '\u0001'), q = new Map();
  rem.forEach((l, i) => { const k = skel(l); if (!q.has(k)) q.set(k, []); q.get(k).push(i); });
  const usedR = new Set(), usedA = new Set();
  add.forEach((l, j) => {
    const lst = q.get(skel(l)) || [], b = l.match(IDENT) || [];
    for (let k = 0; k < lst.length; k++) { // the first removed line with the same skeleton that differs from this one in one or two identifiers
      const a = rem[lst[k]].match(IDENT) || [], diff = [];
      a.forEach((x, m) => { if (x !== b[m]) diff.push(x + '>' + b[m]); });
      if (diff.length < 1 || diff.length > 2) continue;
      usedR.add(lst[k]); usedA.add(j); lst.splice(k, 1); s.rn++; for (const d of diff) bump(ren, d);
      break;
    }
  });
  rem = rem.filter((_, i) => !usedR.has(i)); add = add.filter((_, j) => !usedA.has(j));
  p = pairUp(rem, add, (l) => l.replace(/\d+(\.\d+)?/g, '#')); s.nm = p.n; rem = p.xs; add = p.ys;
  for (const l of [...rem, ...add]) { if (IMPORT.test(l)) s.im++; else if (COMMENT.test(l)) s.cm++; }
  for (const l of add) { if (SIG.test(l)) s.sa++; if (PERF.test(l) || BIGO.test(l)) s.hp++; }
  for (const l of rem) { if (SIG.test(l)) s.sd++; if (PERF.test(l) || BIGO.test(l)) s.hn++; }
  return s;
}

const END_OLD = Symbol('end of the old file'), END_NEW = Symbol('end of the new file'); // distinct from every line, so the end of one side never matches the end of the other
/** one file: the removed and added lines of a white-space sensitive sequence diff (longest common subsequence after the equal head and tail are cut) */
function fileEdit(oldText, newText) {
  let o = oldText.split(/\r?\n/), n = newText.split(/\r?\n/), big = 0;
  if (o.length > LINES || n.length > LINES) { big = 1; o = o.slice(0, LINES); n = n.slice(0, LINES); }
  let rem = [], add = [];
  if (!(o.length === n.length && o.every((x, i) => x === n[i]))) { // identical files have nothing to diff (and the equal head below would never stop)
    let h = 0; while (o[h] === n[h]) h++;
    let t = 0; while (t < o.length - h && t < n.length - h && o[o.length - 1 - t] === n[n.length - 1 - t]) t++;
    const om = o.slice(h, o.length - t), nm = n.slice(h, n.length - t);
    if (om.length * nm.length > CELLS) { big = 1; const p = pairUp(om, nm, same); rem = p.xs; add = p.ys; } // too long to diff in order: the multiset difference; moves are not counted
    else {
      const on = [...om, END_OLD], nn = [...nm, END_NEW], L = Array.from({ length: om.length + 1 }, () => new Array(nm.length + 1).fill(0)); // L[i][j]: the longest common subsequence of om[i..] and nm[j..]
      for (let i = om.length - 1; i >= 0; i--) for (let j = nm.length - 1; j >= 0; j--) L[i][j] = on[i] === nn[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
      let i = 0, j = 0;
      while (i < om.length || j < nm.length) {
        if (on[i] === nn[j]) { i++; j++; }
        else if (j === nm.length) rem.push(om[i++]);
        else if (i === om.length || L[i + 1][j] < L[i][j + 1]) add.push(nm[j++]); // a tie between two optimal alignments goes to the removal first: the choice is pinned by a test, the other one can count a rename fewer
        else rem.push(om[i++]);
      }
    }
  }
  return { rem, add, big };
}

/** shapeOf(edits) → the segment for [{ path, rem, add, big }] (the removed and added lines of each file) */
function shapeOf(edits) {
  const tot = { a: 0, d: 0, mv: 0, ws: 0, rn: 0, nm: 0, cm: 0, im: 0, sa: 0, sd: 0, hp: 0, hn: 0, big: 0 }, ren = new Map();
  let n = 0, bn = 0, ht = 0;
  for (const e of edits) {
    const s = editShape(e.rem, e.add, ren, e.big);
    n++;
    for (const k of Object.keys(tot)) tot[k] = k === 'big' ? Math.max(tot[k], s[k]) : tot[k] + s[k];
    if (BENCH.test(e.path)) bn++;
    if (HOT.test(e.path)) ht++;
  }
  if (n === 0) return '(none)';
  const rr = [...ren.values()].filter((c) => c >= 2).length, c = (x) => Math.min(x, CAP);
  return `a=${c(tot.a)} d=${c(tot.d)} mv=${c(tot.mv)} ws=${c(tot.ws)} rn=${c(tot.rn)} rr=${c(rr)} nm=${c(tot.nm)} cm=${c(tot.cm)} im=${c(tot.im)} sa=${c(tot.sa)} sd=${c(tot.sd)} hp=${c(tot.hp)} hn=${c(tot.hn)} bn=${bn} ht=${ht} n=${n} big=${tot.big}`;
}
const pathOf = (f) => (typeof f.path === 'string' ? f.path : '');

/** dshape(files) → the shape segment of a change; files = [{ path, old, neu }] with the full text of each side ('' for a file that did not exist), others skipped. "(none)" when nothing was read. */
export function dshape(files) {
  if (!Array.isArray(files)) return '(none)';
  return shapeOf(files.filter((f) => f && typeof f === 'object' && typeof f.old === 'string' && typeof f.neu === 'string').map((f) => ({ path: pathOf(f), ...fileEdit(f.old, f.neu) })));
}

/** dshapeOfEdits(files) → the same segment from a patch: files = [{ path, rem, add }] with the removed and added LINES of each file (what `git log -p` shows); others skipped */
export function dshapeOfEdits(files) {
  if (!Array.isArray(files)) return '(none)';
  const ok = (x) => Array.isArray(x) && x.every((l) => typeof l === 'string');
  return shapeOf(files.filter((f) => f && typeof f === 'object' && ok(f.rem) && ok(f.add)).map((f) => ({ path: pathOf(f), rem: f.rem.slice(0, LINES), add: f.add.slice(0, LINES), big: Math.max(f.rem.length, f.add.length) > LINES ? 1 : 0 })));
}

/** parseShape(segment) → { a, d, mv, ... } as numbers, or null when the segment is absent, "(none)" or malformed */
export function parseShape(s) {
  if (typeof s !== 'string') return null;
  const o = {};
  for (const kv of s.trim().split(' ')) { const m = /^([a-z]+)=(\d+)$/.exec(kv); if (!m || Object.hasOwn(o, m[1])) return null; o[m[1]] = +m[2]; }
  const keys = ['a', 'd', 'mv', 'ws', 'rn', 'rr', 'nm', 'cm', 'im', 'sa', 'sd', 'hp', 'hn', 'bn', 'ht', 'n', 'big'];
  return keys.every((k) => Object.hasOwn(o, k)) && Object.keys(o).length === keys.length ? o : null;
}
