// ship-r9.mjs — ROUND 9. Ships the commit lane's FULL arm (imposed, never selected) as out/femtos/commit.fmt and sets the gate's confidence floor by round 2's rule on VALIDATION
// (the largest floor whose rejected set is at most 10% right; tools/cube-lib.mjs calibrateTau). Scaffold and config ship round 8's files, byte for byte, with their floors.
import fs from 'node:fs';
import { unpack } from '../src/femto.mjs';
import { LANE_LABELS } from '../src/gate.mjs';
import { evalRows, calibrateTau } from './cube-lib.mjs';
fs.copyFileSync('out/arms9/FULL.fmt', 'out/femtos/commit.fmt');
const v = evalRows(unpack(new Uint8Array(fs.readFileSync('out/femtos/commit.fmt'))), JSON.parse(fs.readFileSync('data/commit-val.json', 'utf8')), LANE_LABELS.commit);
const prior = JSON.parse(fs.readFileSync('rounds/r8/out/taus.json', 'utf8'));
const taus = { ...prior, commit: calibrateTau(v.margins) };
fs.writeFileSync('out/taus.json', JSON.stringify(taus));
for (const l of ['scaffold', 'config']) if (Buffer.compare(fs.readFileSync(`out/femtos/${l}.fmt`), fs.readFileSync(`rounds/r8/out/femtos/${l}.fmt`)) !== 0) throw new Error(l + ' is not round 8\'s file');
console.log('shipped FULL; validation', v.acc.toFixed(4), 'taus', JSON.stringify(taus));
