// dev-to-arm.mjs — ROUND 11, pre-seal. Turns a development femto (tools/dev-r11.mjs: seam off, tol 0, hard labels, validation only) into an ARM file exactly as tools/fit-r11.mjs would write it: the seam switched on and the tolerance
// chosen by the budget rule on the 800 validation decisions. The pre-seal pipeline check (R11_DRY) and C6's hard-label arm read these files; nothing here reads a test item.
// usage: node tools/dev-to-arm.mjs <dev name> <SED|ABS|FOLD|FULL> [outdir=out/arms11-hard]
import fs from 'node:fs';
import { LANE_LABELS } from '../src/gate.mjs';
import { unpack8, pack8 } from '../src/sedenion.mjs';
import { records, at, chooseTol } from './sed-lib.mjs';
import { ARMS } from './arms-r11.mjs';
const [name, arm, dir = 'out/arms11-hard'] = process.argv.slice(2), CLS = LANE_LABELS.commit, A = ARMS[arm];
const m = unpack8(new Uint8Array(fs.readFileSync(`out/dev11/${name}.fmt`))), val = JSON.parse(fs.readFileSync('data/commit-val.json', 'utf8')), recs = records(m, val, CLS);
const tol = A.seam ? chooseTol(recs, CLS) : 0, out = pack8({ ...m, seam: A.seam, packed: A.packed, tol });
fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(`${dir}/${arm}.fmt`, out);
const r = at(records(unpack8(out), val, CLS), A.seam ? tol / 65536 : -1, CLS);
console.log(arm, 'from', name, 'bytes', out.length, 'tol', tol, 'valRefused', r.refusedShare, 'accAnswered', r.accAnswered, 'guess', r.accGuess, 'aucDoubt', r.aucDoubt);
