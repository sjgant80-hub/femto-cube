// pooled-r13.mjs — ROUND 13, A POST-RUN DIAGNOSTIC (written after the sealed run, disclosed in RESULT.md; it changes nothing that shipped and no verdict). The femtos' forced answers (every decision answered) on FOUR test sets of 240 commits: the round-13 fresh test
// and the three frozen tests of rounds 10, 11 and 12 (the offsets were not tuned on any of them: they are the zero-parameter rule). For the three pairs the round is about, the paired counts and the exact two-sided sign test on each set and pooled over the 960 decisions:
//   PRIOR vs R12 (what the eight offsets earn)    DIST vs HARD (what distilling earns, prior matched)    DIST vs R10P (the sedenion topology against round 10's leaf, same recipe, offsets, grid and bytes)
// Writes out/pooled-r13.json.
import fs from 'node:fs';
import { unpack, predict } from '../src/femto.mjs';
import { inspect8 } from '../src/sedenion.mjs';
import { LANE_LABELS } from '../src/gate.mjs';
const CLS = LANE_LABELS.commit, J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const FILES = { R12: 'rounds/r12/out/femtos/commit.fmt', PRIOR: 'out/arms13/PRIOR.fmt', DIST: 'out/femtos/commit.fmt', HARD: 'out/arms13/HARD.fmt', R10P: 'out/arms13/R10P.fmt' };
const SETS = { fresh: 'data/commit-test.json', r12: 'data/r12-commit-test.json', r11: 'data/r11-commit-test.json', r10: 'data/r10-commit-test.json' };
const load = (f) => unpack(new Uint8Array(fs.readFileSync(f)));
const hits = (file, rows) => { const m = load(file); return rows.map((x) => { const top = m.sed === 1 ? inspect8(m, x.text).top : predict(m, [], x.text).top; return CLS[top] === x.label; }); };
function signP(a, b) { const n = a + b, k = Math.min(a, b); if (n === 0) return 1; let c = 1, lo = 0; for (let i = 0; i <= k; i++) { lo += c; c = (c * (n - i)) / (i + 1); } return Math.min(1, (2 * lo) / 2 ** n); }
const H = {}; for (const [s, f] of Object.entries(SETS)) { const rows = J(f); H[s] = Object.fromEntries(Object.entries(FILES).map(([k, file]) => [k, hits(file, rows)])); }
const pair = (x, y) => { const per = {}; let A = 0, B = 0, dx = 0, dy = 0; for (const s of Object.keys(SETS)) { let a = 0, b = 0; H[s][x].forEach((h, i) => { if (h && !H[s][y][i]) a++; if (!h && H[s][y][i]) b++; }); per[s] = { delta: H[s][x].filter(Boolean).length - H[s][y].filter(Boolean).length, xOnly: a, yOnly: b, p: +signP(a, b).toFixed(4) }; A += a; B += b; dx += H[s][x].filter(Boolean).length; dy += H[s][y].filter(Boolean).length; } return { x, y, perSet: per, pooled: { delta: dx - dy, of: 240 * Object.keys(SETS).length, xOnly: A, yOnly: B, p: +signP(A, B).toFixed(5) } }; };
const out = { sets: Object.fromEntries(Object.entries(SETS).map(([s, f]) => [s, f])), pairs: [pair('PRIOR', 'R12'), pair('DIST', 'HARD'), pair('DIST', 'R10P')], note: 'post-run diagnostic: the sealed claims are in out/R13.json' };
fs.writeFileSync('out/pooled-r13.json', JSON.stringify(out, null, 1));
for (const p of out.pairs) console.log(p.x, 'vs', p.y, JSON.stringify(Object.fromEntries(Object.entries(p.perSet).map(([s, v]) => [s, v.delta + ' (p ' + v.p + ')']))), 'pooled', p.pooled.delta, 'of', p.pooled.of, 'p', p.pooled.p);
