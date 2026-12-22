// dev-r12.mjs — ROUND 12, PRE-SEAL DEVELOPMENT on VALIDATION ONLY (data/commit-val.json: 40 held-out repositories, 100 per class, scored like the test). Trains one femto (hard labels or the teacher's soft targets) and reads
// its RATE-DISTORTION curve: validation accuracy and the LIGHT-coded size of the file when its int8 weights are snapped to coarser grids after training. Nothing here reads a test item.
// usage: node tools/dev-r12.mjs <name> [spec=SED] [scale=1] [h=16] [hs=16] [lift=0] [packed=0] [sel=0] [qat=0] [L=7] [qfrom=4] [ep=8] [reps=0] [hard=1] [seed=41] [snaps=1,2,3,4,6,8,12,16,24]
//   hs=8 h=8 is the ROUND-10 CONTROL: a plain 8-dimensional state, an FMT7 file (src/femto.mjs), round 10's recipe in this trainer.
import fs from 'node:fs';
import { LANE_LABELS } from '../src/gate.mjs';
import * as light from '../vendor/light/codec.mjs';
import { prepSed, trainSed2, sedModel2, pack8, unpack8, inspect8, auc, leavesOf } from './sed2-lib.mjs';
import { openModel } from './open-lib.mjs';
import { pack, unpack, predict } from '../src/femto.mjs';
import { SPECS } from './specs-r11.mjs';
import { softmax } from './cube-lib.mjs';
import { T_SOFT, ALPHA } from './fit-lib.mjs';
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const [name, ...kv] = process.argv.slice(2), A = Object.fromEntries(kv.map((x) => x.split('=')));
const num = (k, d) => (A[k] === undefined ? d : +A[k]);
const CLS = LANE_LABELS.commit, K = CLS.length;
function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
const shuffleSeed = (xs, seed) => { const r = rng(seed), a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const scaleSpec = (sp, k) => sp.map((v) => (v.leaves ? { leaves: v.leaves.map((l) => ({ ...l, D: Math.max(4, Math.round(l.D * k)) })) } : { ...v, D: Math.max(4, Math.round(v.D * k)) }));
const main = async () => {
  const spec = scaleSpec(SPECS[A.spec || 'SED'], num('scale', 1)), hard = num('hard', 1) === 1, reps = num('reps', 0), Hs = num('hs', 16), h = num('h', Hs), control = Hs === 8;
  let train = J('data/commit-train.json').filter((x) => x.bal);
  if (reps) { const repos = [...new Set(train.map((x) => x.repo))].sort(), keep = new Set(shuffleSeed(repos, 20261210).slice(0, reps)); train = train.filter((x) => keep.has(x.repo)); }
  const T = hard ? null : J('out/teacher/vertex7.json').commit_logits_by_id, pool = hard ? [] : J('data/commit-pool.json');
  const hardT = (r) => { const v = new Array(K).fill(0); v[CLS.indexOf(r.label)] = 1; return v; };
  const targets = hard ? train.map(hardT) : [...train.map((r) => softmax(T[r.id], T_SOFT).map((v, k) => ALPHA * v + (1 - ALPHA) * hardT(r)[k])), ...pool.map((p) => softmax(T[p.id], T_SOFT))];
  const texts = [...train.map((r) => r.text), ...pool.map((p) => p.text)];
  const nb = leavesOf(spec).reduce((a, l) => a + l.D, 0), nRows = train.length, nRepos = new Set(train.map((x) => x.repo)).size;
  console.log('rows', nRows, 'pool', pool.length, 'repos', nRepos, 'buckets', nb, 'spec', A.spec || 'SED', JSON.stringify(A));
  const t0 = Date.now(), idx = prepSed(texts, spec);
  texts.length = 0; train = null; // the records are in idx now: give the memory back (the laptop is shared)
  const sel = num('sel', 0) ? { alpha: num('alpha', 0.5), lamC: num('lamC', 32), lamB: num('lamB', 0), lamBV: num('lamBV', 0), soft: num('soft', 0), cLo: num('cLo', 0.4), cHi: num('cHi', 0.9), from: num('from', 1) } : null;
  const qat = num('qat', 0) ? { L: num('L', 7), from: num('qfrom', 4) } : null;
  const params = trainSed2({ spec, K, idx, targets, h, Hs, packed: num('packed', 0) === 1, lift: num('lift', 0) === 1, reader: !control && num('reader', 1) === 1, sel, qat, epochs: num('ep', 8), seed: num('seed', 41), log: (s) => console.log(JSON.stringify(s)) });
  const secs = Math.round((Date.now() - t0) / 1000);
  fs.mkdirSync('out/dev12', { recursive: true });
  fs.writeFileSync(`out/dev12/${name}.params.json`, JSON.stringify({ spec, h, Hs, args: A, W1: params.W1.map((w) => Array.from(w, Math.fround)), b1: params.b1.map((w) => Array.from(w, Math.fround)), W2: Array.from(params.W2, Math.fround), b2: Array.from(params.b2, Math.fround), steps: params.steps }));
  const val = J('data/commit-val.json');
  const build = (snap) => (control ? openModel({ spec, H: 8, K, params }) : sedModel2({ spec, K, h, params, seam: 0, packed: num('packed', 0), lift: num('lift', 0), S: 32, snap, coded: 0 }));
  const acc = (m) => { let hit = 0; for (const r of val) { const o = control ? predict(m, [], r.text) : inspect8(m, r.text); if (CLS[o.top] === r.label) hit++; } return hit / val.length; };
  const rows = [];
  for (const snap of (A.snaps || '1,2,3,4,6,8,12,16,24').split(',').map(Number)) {
    let m = build(1);
    if (snap > 1) { // snap the int8 weights of every leaf to multiples of `snap`, after training
      const clamp = (v) => Math.max(-127, Math.min(127, v));
      const leaves = m.nodes.flatMap((v) => (v.nodes === undefined ? [v] : v.nodes));
      for (const l of leaves) for (let i = 0; i < l.w1.length; i++) l.w1[i] = clamp(Math.round(l.w1[i] / snap) * snap);
    }
    const raw = control ? pack(m) : pack8(m), enc = light.encode(raw, null).bytes.length, a = acc(control ? unpack(raw) : unpack8(raw));
    rows.push({ snap, bytes: raw.length, light: enc, acc: +a.toFixed(4) });
    console.log(JSON.stringify(rows[rows.length - 1]));
  }
  const rep = { name, args: A, buckets: nb, seconds: secs, rows };
  fs.writeFileSync(`out/dev12/${name}.json`, JSON.stringify(rep));
  const m1 = build(1); fs.writeFileSync(`out/dev12/${name}.fmt`, control ? pack(m1) : pack8(m1));
  console.log('DONE', name, secs, 's');
};
if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('tools/dev-r12.mjs')) await main();
