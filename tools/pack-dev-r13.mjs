// pack-dev-r13.mjs — ROUND 13, PRE-SEAL DEVELOPMENT on VALIDATION ONLY. Takes the float weights of a femto trained by tools/dev-r13.mjs (out/dev13/<name>.params.json) and stores the SAME weights two ways at round 10's bytes: round 12's one global grid
// (tools/pack-lib.mjs) and the dense pack (tools/pack2-lib.mjs) for several kappa, and reads, for each: the bytes, the mean KL divergence of its probabilities from the unpacked model's on the training sample (fidelity; no label), and the validation
// accuracy as it comes and with the zero-parameter class-prior offsets of the targets. Nothing here reads a test item.
// usage: node --max-old-space-size=3000 tools/pack-dev-r13.mjs <name> [kappas=0,0.3,1,3] [bytes=16867]
import fs from 'node:fs';
import { LANE_LABELS } from '../src/gate.mjs';
import * as light from '../vendor/light/codec.mjs';
import { pack, predict } from '../src/femto.mjs';
import { openModel } from './open-lib.mjs';
import { packModel, chooseSnap, sampleTexts } from './pack-lib.mjs';
import { chooseDense } from './pack2-lib.mjs';
import { priorOffsets, accuracy } from './calib-lib.mjs';
import { J } from './fit-lib.mjs';
import os from 'node:os';
try { os.setPriority(process.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch (e) { /* not allowed here: normal priority */ } // a good neighbour: the laptop is shared, a local model must never wait for this job
const CLS = LANE_LABELS.commit, K = CLS.length;
const [name, ...kv] = process.argv.slice(2), A = Object.fromEntries(kv.map((x) => x.split('=')));
const kappas = (A.kappas || '0,0.3,1,3').split(',').map(Number), gammas = (A.gammas || 'null').split(',').map((x) => (x === 'null' ? null : +x)), BYTES = A.bytes ? +A.bytes : 16867;
const P = J(`out/dev13/${name}.params.json`);
if (!P.control) throw new Error('pack-dev-r13 reads the control family (FMT7) first');
const f64 = (a) => Float64Array.from(a), params = { W1: P.W1.map(f64), b1: P.b1.map(f64), W2: f64(P.W2), b2: f64(P.b2), G1: P.G1 ? P.G1.map(f64) : null, h: P.h };
const model0 = openModel({ spec: P.spec, H: 8, K, params }), texts = sampleTexts(), val = J('data/commit-val.json');
const bytesOf = (m) => light.encode(pack(m), null).bytes.length;
const ref = texts.map((t) => predict(model0, [], t).probs);
const kl = (m) => { let s = 0; texts.forEach((t, i) => { const q = predict(m, [], t).probs, p = ref[i]; for (let k = 0; k < K; k++) if (p[k] > 1e-12) s += p[k] * Math.log(p[k] / Math.max(q[k], 1e-12)); }); return s / texts.length; };
const d0 = priorOffsets(P.prior), zero = new Array(K).fill(0);
const evalv = (m) => { const rows = val.map((r) => ({ z: predict(m, [], r.text).probs.map((p) => Math.log(p + 1e-12)), y: CLS.indexOf(r.label), repo: r.repo })), a = accuracy(rows, zero), b = accuracy(rows, d0); return { raw: +a.acc.toFixed(4), withD0: +b.acc.toFixed(4), macroD0: +b.macro.toFixed(4) }; };
const rows = [];
const float = evalv(model0); rows.push({ pack: 'unpacked (snap 1)', bytes: bytesOf(model0), kl: 0, ...float });
const c = chooseSnap(model0, bytesOf, texts, BYTES); rows.push({ pack: `r12 grid snap ${c.snap}`, bytes: c.bytes, kl: +kl(c.model).toFixed(5), ...evalv(c.model) });
for (const gamma of gammas) for (const kappa of kappas) { const d = chooseDense(model0, params, bytesOf, texts, BYTES, kappa, gamma); rows.push({ pack: `dense kappa ${kappa} gamma ${gamma} rho ${d.rho.toFixed(2)}`, bytes: d.bytes, kl: +kl(d.model).toFixed(5), ...evalv(d.model) }); }
for (const r of rows) console.log(r.pack.padEnd(28), 'bytes', String(r.bytes).padEnd(7), 'KL', String(r.kl).padEnd(8), 'val raw', r.raw, 'withD0', r.withD0, 'macroD0', r.macroD0);
fs.writeFileSync(`out/dev13/${name}.pack.json`, JSON.stringify(rows));
