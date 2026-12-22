// rd-r12.mjs — ROUND 12, PRE-SEAL DEVELOPMENT on VALIDATION ONLY. The rate-distortion curve of a trained femto (an FMT7 or FMT8 file): its leaf weights snapped, after training, to multiples of `snap` int8 units, the LIGHT-coded size of the file, and the
// accuracy on (a) the 800 balanced validation decisions and (b) the natural-mix records of the same 40 validation repositories that are not among those 800 (data/commit-val-natural.json), by class (macro) and overall. More decisions, less noise.
// usage: node tools/rd-r12.mjs <model.fmt> [snaps=1,2,3,4,6,8,12,16,24] [corr=0]   (symmetric rounding; bias correction over training records unless corr=0)
import fs from 'node:fs';
import { LANE_LABELS } from '../src/gate.mjs';
import * as light from '../vendor/light/codec.mjs';
import { unpack, pack, predict } from '../src/femto.mjs';
import { inspect8, pack8 } from '../src/sedenion.mjs';
import { packModel, sampleTexts } from './pack-lib.mjs';
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const CLS = LANE_LABELS.commit, val = J('data/commit-val.json'), have = new Set(val.map((r) => r.text)), nat = J('data/commit-val-natural.json').filter((r) => !have.has(r.text));
const leavesOf = (m) => m.nodes.flatMap((v) => (v.nodes === undefined ? [v] : v.nodes));
export const evalSets = (m) => {
  const one = (rows) => { const per = Object.fromEntries(CLS.map((k) => [k, [0, 0]])); let hit = 0; for (const r of rows) { const o = m.sed === 1 ? inspect8(m, r.text) : predict(m, [], r.text), ok = CLS[o.top] === r.label; per[r.label][1]++; if (ok) { hit++; per[r.label][0]++; } } return { acc: hit / rows.length, macro: CLS.reduce((a, k) => a + (per[k][1] ? per[k][0] / per[k][1] : 0), 0) / CLS.filter((k) => per[k][1]).length, n: rows.length }; };
  return { val: one(val), nat: one(nat) };
};
export const snapModel = (m0, snap, texts) => packModel(m0, snap, texts); // symmetric rounding; with texts, the leaves' biases are corrected over those training records (tools/pack-lib.mjs)
if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('tools/rd-r12.mjs')) {
  const [file, ...kv] = process.argv.slice(2), A = Object.fromEntries(kv.map((x) => x.split('=')));
  const m0 = unpack(new Uint8Array(fs.readFileSync(file)));
  console.log('model', file, 'buckets', leavesOf(m0).reduce((a, l) => a + l.D, 0), 'val', val.length, 'nat-extra', nat.length, 'bias correction', A.corr === '0' ? 'off' : 'on');
  const texts = A.corr === '0' ? null : sampleTexts();
  for (const snap of (A.snaps || '1,2,3,4,6,8,12,16,24').split(',').map(Number)) {
    const m = snapModel(m0, snap, texts), raw = m.sed === 1 ? pack8({ ...m, coded: 0 }) : pack(m), enc = light.encode(raw, null).bytes.length, e = evalSets(m);
    console.log(JSON.stringify({ snap, light: enc, val: +e.val.acc.toFixed(4), valMacro: +e.val.macro.toFixed(4), nat: +e.nat.acc.toFixed(4), natMacro: +e.nat.macro.toFixed(4) }));
  }
}
