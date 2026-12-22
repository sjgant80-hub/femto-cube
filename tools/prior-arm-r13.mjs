// prior-arm-r13.mjs — ROUND 13. The +PRIOR arm: round 12's commit femto (rounds/r12/out/femtos/commit.fmt, as it shipped) with the eight class offsets of the prior its training targets carried added to its head, NOTHING retrained and every other byte
// of the body the same. The offsets are tools/sealed-r13.json offsets.r12: minus the log of K times the class share of the targets round 12 trained on (calib-lib priorOffsets of the mean target), a zero-parameter rule that reads no validation item.
// The head's int8 bias takes the shift (bias + d / scale, rounded); if a shifted bias would leave the int8 range the head is rescaled as a whole. The seam and the doubt head are NOT carried: this arm answers every decision (the claims
// compare forced answers) and its file says so. Writes out/arms13/PRIOR.fmt.
// usage: node tools/prior-arm-r13.mjs
import fs from 'node:fs';
import { unpack8, pack8 } from '../src/sedenion.mjs';
import { shiftHead } from '../src/calib.mjs';
const S = JSON.parse(fs.readFileSync('tools/sealed-r13.json', 'utf8')), d = S.offsets.r12, K = d.length;
const m = unpack8(new Uint8Array(fs.readFileSync('rounds/r12/out/femtos/commit.fmt')));
if (!m || m.sed !== 1 || m.head.bias.length !== K) throw new Error('round 12\'s commit femto does not unpack');
const shifted = shiftHead(m, d), head = shifted.head, f = head.scale / m.head.scale; // src/calib.mjs: bias + d / scale, the head rescaled as a whole if a bias would leave the int8 range
const out = pack8({ ...m, head, seam: 0, tol: 0, doubt: null, coded: 1 });
if (!out) throw new Error('could not pack the +PRIOR arm');
fs.mkdirSync('out/arms13', { recursive: true }); fs.writeFileSync('out/arms13/PRIOR.fmt', out);
console.log('PRIOR.fmt', out.length, 'bytes; head rescaled by', f.toFixed(4), '; offsets', d.map((v) => v.toFixed(3)).join(' '));
