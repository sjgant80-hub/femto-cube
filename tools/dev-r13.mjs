// dev-r13.mjs — ROUND 13, PRE-SEAL DEVELOPMENT on VALIDATION ONLY (data/commit-val.json: 40 held-out repositories, 100 a class; data/commit-val-natural.json: the same kind of repositories at their natural class mix). Trains one femto on a
// named RECIPE, stores it at round 10's bytes by round 12's grid (tools/pack-lib.mjs, or the dense pack with pack=2), and reads its accuracy three ways: as it comes (raw), with the zero-parameter class-prior offsets of the targets it
// learned from (tools/calib-lib.mjs priorOffsets: no validation item read), and with offsets fitted on the validation decisions and read by cross-validation over whole repositories (cvFit). Nothing here reads a test item.
// usage: node --max-old-space-size=6000 tools/dev-r13.mjs <name> [fam=r10p|full] [k=5] [mix=dist|hard] [alpha=0.5] [T=2] [pool=1] [tprior=0] [la=0] [cw=0] [ep=8] [seed=41] [bytes=16867] [save=1]
//   fam r10p: round 10's leaf in this trainer (8 numbers a bucket, FMT7: the control); fam full: round 12's shipped topology (spec F3, 16 numbers a bucket, folds and the diff-shape cube, the seam's training loss) with the seam off.
//   mix hard: one-hot targets. mix dist: round 12's recipe: the training rows at alpha * softmax(vertex 7 logits / T) + (1 - alpha) * onehot, the unlabeled pool at softmax(vertex 7 logits / T) (pool=0: rows only).
//   tprior=1: vertex 7's probabilities are prior-corrected before they are mixed in (p_k * u_k with u the inverse of its mean probability on the training rows, renormalised). la=1: the logit-adjusted loss with the prior of the targets.
//   cw=1: class-weighted rows (1 / the class's share of the labelled rows). sel=0 (fam full): train without the seam's selective-risk loss (default 1: as round 12 shipped it).
import fs from 'node:fs';
import { LANE_LABELS } from '../src/gate.mjs';
import * as light from '../vendor/light/codec.mjs';
import { pack, unpack, predict } from '../src/femto.mjs';
import { unpack8, pack8, inspect8 } from '../src/sedenion.mjs';
import { J, T_SOFT, ALPHA } from './fit-lib.mjs';
import { softmax } from './cube-lib.mjs';
import { prepSed, trainSed3, sedModel2 } from './sed3-lib.mjs';
import { openModel } from './open-lib.mjs';
import { packModel, chooseSnap, sampleTexts } from './pack-lib.mjs';
import { SPECS, scaleSpec } from './specs-r12.mjs';
import { ARMS, BYTES as BYTES12 } from './arms-r12.mjs';
import { priorOffsets, meanTargets, accuracy, cvFit, fitOffsets } from './calib-lib.mjs';
import os from 'node:os';
try { os.setPriority(process.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch (e) { /* not allowed here: normal priority */ } // a good neighbour: the laptop is shared, a local model must never wait for this job
const CLS = LANE_LABELS.commit, K = CLS.length;
const [name, ...kv] = process.argv.slice(2), A = Object.fromEntries(kv.map((x) => x.split('=')));
const num = (k, d) => (A[k] === undefined ? d : +A[k]), str = (k, d) => (A[k] === undefined ? d : A[k]);
const leavesOf = (m) => m.nodes.flatMap((v) => (v.nodes === undefined ? [v] : v.nodes));
const bucketsOf = (m) => leavesOf(m).reduce((a, l) => a + l.D, 0);
const fam = str('fam', 'r10p'), kScale = num('k', fam === 'full' ? 6 : 5), mix = str('mix', 'dist'), alpha = num('alpha', ALPHA), Tt = num('T', T_SOFT), usePool = num('pool', 1) === 1, tprior = num('tprior', 0) === 1, laOn = num('la', 0) === 1, cw = num('cw', 0) === 1;
const BYTES = num('bytes', BYTES12), epochs = num('ep', 8), seed = num('seed', 41);
// vertex 7's logits keyed by id, from the flat file tools/teacher-compact-r13.mjs wrote (the same float32 numbers as out/teacher/vertex7.json)
function teacherLogits() {
  const meta = J('out/teacher/logits-r13.ids.json'), b = fs.readFileSync('out/teacher/logits-r13.f32'), Z = new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4), at = new Map(meta.ids.map((id, i) => [id, i]));
  return new Proxy({}, { get: (_, id) => { const i = at.get(id); return i === undefined ? undefined : Array.from(Z.subarray(i * K, i * K + K)); } });
}
const main = () => {
  const t0 = Date.now(), arm = fam === 'full' ? ARMS.FULL : ARMS.R10P, control = fam !== 'full';
  let train = J('data/commit-train.json').filter((x) => x.bal);
  const hardT = (r) => { const h = new Array(K).fill(0); h[CLS.indexOf(r.label)] = 1; return h; };
  let targets, texts, nRows = train.length, nPool = 0;
  if (mix === 'hard') { targets = train.map(hardT); texts = train.map((r) => r.text); }
  else {
    const T = teacherLogits();
    const pool = usePool ? J('data/commit-pool.json') : [];
    let u = new Array(K).fill(1);
    if (tprior) { const m = new Array(K).fill(0); for (const r of train) { const p = softmax(T[r.id], Tt); for (let k = 0; k < K; k++) m[k] += p[k]; } const s = m.reduce((a, b) => a + b, 0); u = m.map((v) => s / (K * v)); }
    const teach = (id) => { const p = softmax(T[id], Tt).map((v, k) => v * u[k]), s = p.reduce((a, b) => a + b, 0); return p.map((v) => v / s); };
    targets = [...train.map((r) => teach(r.id).map((v, k) => alpha * v + (1 - alpha) * hardT(r)[k])), ...pool.map((p) => teach(p.id))];
    texts = [...train.map((r) => r.text), ...pool.map((p) => p.text)]; nPool = pool.length;
  }
  const prior = meanTargets(targets, K), la = laOn ? Float64Array.from(prior, (p) => Math.log(p)) : null, d0 = laOn ? new Array(K).fill(0) : priorOffsets(prior);
  let rowW = null;
  if (cw) { const cnt = new Array(K).fill(0); for (const r of train) cnt[CLS.indexOf(r.label)]++; const w = cnt.map((c) => train.length / (K * c)); rowW = Float64Array.from({ length: targets.length }, (_, i) => (i < train.length ? w[CLS.indexOf(train[i].label)] : 1)); }
  const SAMPLE = sampleTexts();
  const spec = scaleSpec(SPECS[arm.spec], kScale), idx = prepSed(texts, spec); texts.length = 0; train = null;
  console.log('fam', fam, 'k', kScale, 'mix', mix, 'rows', nRows, 'pool', nPool, 'buckets', bucketsOf({ nodes: spec.map((v) => (v.leaves ? { nodes: v.leaves } : v)) }), JSON.stringify(A), 'prior', prior.map((v) => v.toFixed(3)).join(' '));
  const log = [];
  const params = trainSed3({ la, rowW, spec, K, idx, targets, h: arm.h, Hs: control ? 8 : 16, packed: arm.packed === 1, lift: false, reader: !control, sel: !control && num('sel', 1) === 1 ? arm.sel : null, qat: null, epochs, seed, log: (s) => { log.push(s); console.log(JSON.stringify(s)); } });
  const secs = Math.round((Date.now() - t0) / 1000);
  if (num('save', 1)) { fs.mkdirSync('out/dev13', { recursive: true }); fs.writeFileSync(`out/dev13/${name}.params.json`, JSON.stringify({ spec, h: arm.h, control, args: A, prior, W1: params.W1.map((w) => Array.from(w, Math.fround)), b1: params.b1.map((w) => Array.from(w, Math.fround)), W2: Array.from(params.W2, Math.fround), b2: Array.from(params.b2, Math.fround), G1: params.G1 ? params.G1.map((w) => Array.from(w, Math.fround)) : null })); }
  // ---- the file at round 10's bytes ----
  let model = control ? openModel({ spec, H: 8, K, params }) : sedModel2({ spec, K, h: arm.h, params, seam: 0, packed: arm.packed, lift: 0, S: 32, tol: 0 });
  const bytesOf = control ? (m) => light.encode(pack(m), null).bytes.length : (m) => pack8({ ...m, coded: 1 }).length;
  const c = chooseSnap(model, bytesOf, SAMPLE, BYTES); model = c.model;
  const raw = control ? unpack(pack(model)) : unpack8(pack8({ ...model, coded: 0 }));
  const probsOf = control ? (txt) => predict(raw, [], txt).probs : (txt) => inspect8(raw, txt).probs;
  const val = J('data/commit-val.json'), vnat = J('data/commit-val-natural.json');
  const rows = val.map((r) => ({ z: probsOf(r.text).map((p) => Math.log(p + 1e-12)), y: CLS.indexOf(r.label), repo: r.repo }));
  const natRows = vnat.map((r) => ({ z: probsOf(r.text).map((p) => Math.log(p + 1e-12)), y: CLS.indexOf(r.label), repo: r.repo }));
  const zero = new Array(K).fill(0), a0 = accuracy(rows, zero), ad = accuracy(rows, d0), dfit = fitOffsets(rows), af = accuracy(rows, dfit), cv = cvFit(rows, 4);
  const n0 = accuracy(natRows, zero), nd = accuracy(natRows, d0);
  const rep = { name, args: A, secs, buckets: bucketsOf(model), snap: c.snap, bytes: c.bytes, prior: prior.map((v) => +v.toFixed(4)), d0: d0.map((v) => +v.toFixed(3)),
    val: { raw: +a0.acc.toFixed(4), withD0: +ad.acc.toFixed(4), fittedInSample: +af.acc.toFixed(4), fittedCV: +cv.acc.toFixed(4), macroRaw: +a0.macro.toFixed(4), perClassRaw: a0.perClass.map((v) => +v.toFixed(2)), perClassD0: ad.perClass.map((v) => +v.toFixed(2)) },
    nat: { raw: +n0.acc.toFixed(4), withD0: +nd.acc.toFixed(4), macroRaw: +n0.macro.toFixed(4), macroD0: +nd.macro.toFixed(4) }, dfit: dfit.map((v) => +v.toFixed(2)) };
  fs.mkdirSync('out/dev13', { recursive: true }); fs.writeFileSync(`out/dev13/${name}.json`, JSON.stringify(rep));
  console.log('REPORT', JSON.stringify(rep));
};
main();
