// gate-sum-r11.mjs — ROUND 11. Writes out/gate.json (what the page and the cube law read) from this round's gate run (out/gate-r11.json) and round 10's counts for the kernels round 11 does not change (byte-identical to their gated
// round-10 copies, checked by scripts/seal.mjs). The total is the sum over every kernel the swarm runs.
import fs from 'node:fs';
const g11 = JSON.parse(fs.readFileSync('out/gate-r11.json', 'utf8')), g10 = JSON.parse(fs.readFileSync('rounds/r10/out/gate.json', 'utf8'));
const parse = (s) => { const m = /^(\d+)\/(\d+)/.exec(String(s)); return { killed: +m[1], total: +m[2] }; };
const KEPT = ['validate', 'gate', 'router', 'emit', 'build', 'claims', 'claims-fold', 'claims-stitch', 'claims-cube', 'coordinator', 'claims-open', 'bpe', 'claims-r10'];
const files = {}; for (const k of KEPT) files[k] = g10.files[k];
const own = ['sedenion', 'claims-r11', 'dshape', 'featurize', 'femto'], fifth = Object.keys(g11.files).filter((k) => k.startsWith('fifth-'));
for (const k of [...own, ...fifth]) { const f = g11.files[k]; files[k] = f.ignored ? `${f.killed}/${f.total} (+${f.ignored} reviewed-equivalent)` : `${f.killed}/${f.total}`; }
let killed = 0, total = 0; for (const [k, v] of Object.entries(files)) { const p = parse(v); killed += p.killed; total += p.total; }
const note = `Round 11. New kernels: src/sedenion.mjs ${files.sedenion}, src/claims-r11.mjs ${files['claims-r11']}, src/dshape.mjs ${files.dshape}. Changed: src/featurize.mjs (views 21-29) ${files.featurize}, src/femto.mjs (the FMT8 door) ${files.femto}. The vendored fifth-number kernels, byte for byte, re-run here against their own tests and their upstream reviewed-equivalent baseline: ${fifth.map((k) => k.replace('fifth-', '') + ' ' + files[k]).join(', ')}. Every other kernel (validate, gate, router, emit, build, claims, claims-fold, claims-stitch, claims-cube, coordinator, claims-open, bpe, claims-r10) is byte-identical to its gated round-10 copy, checked by scripts/seal.mjs. ${killed} of ${total} mutants killed across the kernels.`;
fs.writeFileSync('out/gate.json', JSON.stringify({ killed, total, at: new Date().toISOString(), files, note }));
console.log(killed, 'of', total, JSON.stringify(files));
