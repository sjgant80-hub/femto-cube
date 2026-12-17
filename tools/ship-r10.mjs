// ship-r10.mjs — ROUND 10. Ships the commit lane's femto: the architecture sealed in tools/sealed-r10.json, fitted on the round-10 substrate (hundreds of repositories, class-balanced),
// distilled from vertex 7 (out/arms10/<ARCH>_bal.fmt), as out/femtos/commit.fmt, and sets the gate's confidence floor by round 2's rule on VALIDATION (the largest floor whose rejected
// set is at most 10% right; tools/cube-lib.mjs calibrateTau). Scaffold and config ship round 8's files, byte for byte, with their floors.
import fs from 'node:fs';
import { unpack } from '../src/femto.mjs';
import { LANE_LABELS } from '../src/gate.mjs';
import { evalRows, calibrateTau } from './cube-lib.mjs';
const { arch } = JSON.parse(fs.readFileSync('tools/sealed-r10.json', 'utf8'));
fs.copyFileSync(`out/arms10/${arch}_bal.fmt`, 'out/femtos/commit.fmt');
const v = evalRows(unpack(new Uint8Array(fs.readFileSync('out/femtos/commit.fmt'))), JSON.parse(fs.readFileSync('data/commit-val.json', 'utf8')), LANE_LABELS.commit);
const prior = JSON.parse(fs.readFileSync('rounds/r8/out/taus.json', 'utf8'));
const taus = { ...prior, commit: calibrateTau(v.margins) };
fs.writeFileSync('out/taus.json', JSON.stringify(taus));
for (const l of ['scaffold', 'config']) if (Buffer.compare(fs.readFileSync(`out/femtos/${l}.fmt`), fs.readFileSync(`rounds/r8/out/femtos/${l}.fmt`)) !== 0) throw new Error(l + ' is not round 8\'s file');
console.log('shipped', arch + '@bal', 'validation', v.acc.toFixed(4), 'taus', JSON.stringify(taus));
