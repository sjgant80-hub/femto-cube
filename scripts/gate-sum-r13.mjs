// gate-sum-r13.mjs — ROUND 13. Writes out/gate.json (what the page and the cube law read) from this round's gate run (out/gate-r13.json: src/claims-r13.mjs and src/calib.mjs) and round 12's counts for every other kernel (byte-identical to its gated
// round-12 copy, checked by scripts/seal.mjs). The total is the sum over every kernel the swarm runs; a reviewed-equivalent mutant of the vendored fifth-number kernels is excused and counted on its own line (as rounds 11 and 12 did).
import fs from 'node:fs';
const g13 = JSON.parse(fs.readFileSync('out/gate-r13.json', 'utf8')), g12 = JSON.parse(fs.readFileSync('rounds/r12/out/gate.json', 'utf8'));
const parse = (s) => { const m = /^(\d+)\/(\d+)/.exec(String(s)); return { killed: +m[1], total: +m[2] }; };
const files = { ...g12.files };
for (const k of ['claims-r13', 'calib']) files[k] = `${g13.files[k].killed}/${g13.files[k].total}`;
let killed = 0, total = 0; for (const v of Object.values(files)) { const p = parse(v); killed += p.killed; total += p.total; }
const note = `Round 13. New: src/claims-r13.mjs ${files['claims-r13']} (the eight bars), src/calib.mjs ${files.calib} (the class-prior shift the page, the command line and the scorer share). Every other kernel (src/sedenion.mjs, validate, gate, router, emit, build, claims, claims-fold, claims-stitch, claims-cube, coordinator, claims-open, bpe, claims-r10, claims-r11, claims-r12, dshape, featurize, femto, the vendored LIGHT codec and the vendored fifth-number kernels) is byte-identical to its gated round-12 (or round-11) copy, checked by scripts/seal.mjs. ${killed} of ${total} mutants killed across the swarm's kernels; ${g12.excused} reviewed-equivalent mutants of the vendored fifth-number kernels are excused beside the total, as in rounds 11 and 12.`;
fs.writeFileSync('out/gate.json', JSON.stringify({ killed, total, excused: g12.excused, at: new Date().toISOString(), files, note }));
console.log(killed, 'of', total, JSON.stringify(files));
