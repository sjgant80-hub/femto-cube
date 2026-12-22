// gate-r11.mjs — ROUND 11: the witness MUTATION gate over every kernel round 11 adds or changes, each in its own throwaway copy of the repository's kernels and tests (the gate mutates a source file
// in place: a copy means a training run, a build or a page can read the real file while it runs). One job per kernel, several at a time. A kernel is clean when every mutant is killed by its tests;
// a survivor is listed, never hidden, and `witness.baseline.json` entries (each with a written reason) are the only thing that excuses one (the vendored fifth-number kernels carry their upstream file).
// usage: node scripts/gate-r11.mjs [--only name,name] [--jobs N]            writes out/gate-r11.json
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WITNESS = process.env.WITNESS || 'C:/Users/sjgan/.si-didy/witness-v0.6/witness.mjs';
// name, kernel, its test, the directory the test runs in (the kernel's path is relative to it)
export const JOBS = [
  ['sedenion', 'src/sedenion.mjs', 'test/sedenion.test.mjs', '.'],
  ['claims-r11', 'src/claims-r11.mjs', 'test/claims-r11.test.mjs', '.'],
  ['dshape', 'src/dshape.mjs', 'test/dshape.test.mjs', '.'],
  ['featurize', 'src/featurize.mjs', 'test/featurize.test.mjs', '.'],
  ['femto', 'src/femto.mjs', 'test/femto.test.mjs', '.'],
  ...['cd', 'rat', 'rng', 'zerodiv', 'seam', 'value', 'quasi'].map((k) => ['fifth-' + k, `src/${k}.mjs`, `tests/${k}.test.mjs`, 'vendor/fifth-number']),
];
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
if (args.includes('--child')) { // one kernel, in this process, in a copy: witness v0.6, the estate's gate (every earlier round's counts are its)
  const [name] = [opt('child')], job = JOBS.find((j) => j[0] === name), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fcgate-'));
  for (const d of ['src', 'test', 'vendor', 'tools']) fs.cpSync(path.join(ROOT, d), path.join(tmp, d), { recursive: true });
  const cwd = path.join(tmp, job[3]), t0 = Date.now();
  const p = spawnSync(process.execPath, [WITNESS, 'mutate', job[1], '--cap', '5000', '--timeout', '120000', '--test', 'node', '--test', job[2]], { cwd, encoding: 'utf8', maxBuffer: 1 << 28 });
  let r = null; try { r = JSON.parse(p.stdout); } catch (e) { /* no json */ }
  const none = r !== null && r.total === 0; // no operator site to mutate (fifth-number's rng.mjs: a pinned-stream test and the fuzz gate carry it, as upstream)
  const out = JSON.stringify(r ? { name, src: job[1], killed: r.killed, total: r.total, survived: r.survived, ignored: (r.ignored || []).map((x) => ({ line: x.line, mutation: x.mutation, reason: x.reason })), capped: r.capped, clean: none ? true : r.clean, none, seconds: Math.round((Date.now() - t0) / 1000) } : { name, src: job[1], error: 'witness gave no result: ' + String(p.stderr).slice(0, 300), clean: false, killed: 0, total: 0, survived: [], ignored: [] });
  process.stdout.write(out);
  try { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }); } catch (e) { /* a Windows file lock: the result is already written */ }
  process.exit(0);
}
const only = opt('only', ''), jobs = JOBS.filter((j) => !only || only.split(',').includes(j[0])), N = +opt('jobs', 4);
const results = [], queue = [...jobs];
async function worker() {
  while (queue.length) {
    const j = queue.shift();
    const out = await new Promise((resolve) => { let s = ''; const p = spawn(process.execPath, [fileURLToPath(import.meta.url), '--child', j[0]], { stdio: ['ignore', 'pipe', 'inherit'] }); p.stdout.on('data', (d) => { s += d; }); p.on('close', () => resolve(s)); });
    let r; try { r = JSON.parse(out); } catch (e) { r = { name: j[0], src: j[1], error: 'no result: ' + out.slice(0, 200), clean: false, killed: 0, total: 0, survived: [], ignored: [] }; }
    results.push(r);
    console.log(`${r.clean ? '✓' : '✗'} ${r.name.padEnd(16)} ${String(r.killed).padStart(4)}/${String(r.total).padEnd(4)} killed${r.ignored.length ? ` · ${r.ignored.length} reviewed-equivalent` : ''} · ${r.seconds}s`);
    for (const s of r.survived) console.log(`    SURVIVED line ${s.line}: ${s.mutation} :: ${s.snippet}`);
  }
}
await Promise.all(Array.from({ length: N }, worker));
results.sort((a, b) => a.name.localeCompare(b.name));
const killed = results.reduce((a, r) => a + r.killed, 0), total = results.reduce((a, r) => a + r.total, 0), clean = results.every((r) => r.clean && !r.capped);
console.log(`\n${clean ? 'WITNESS CLEAN' : 'WITNESS NOT CLEAN'} — ${killed}/${total} mutants killed across ${results.length} kernel(s)`);
if (!only) fs.writeFileSync(path.join(ROOT, 'out/gate-r11.json'), JSON.stringify({ at: new Date().toISOString(), clean, killed, total, files: Object.fromEntries(results.map((r) => [r.name, { killed: r.killed, total: r.total, ignored: r.ignored.length, survived: r.survived.length }])), results }, null, 1));
process.exit(clean ? 0 : 1);
