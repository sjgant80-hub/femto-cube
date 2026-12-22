// fit-r12.mjs — ROUND 12. Fits the commit lane's femtos on the laptop CPU, for every ARM of the attribution ladder (tools/arms-r12.mjs), on the same records, the same targets and the same recipe as round 10's shipped femto and round 11's arms
// (class-balanced records of 500 repositories + the unlabeled pool, vertex 7's logits at T = 2 mixed 50/50 with the hard label, 8 epochs, lamV 0.5, predictors 0.03 on the cube edges, GEP beta 4 / gamma 2 / coast 0.05, seed 41). What is new is how the
// leaf is STORED: after training, the leaf weights sit on a grid of a few levels (snapped after training to the grid whose LIGHT-coded file is CLOSEST to round 10's 16,867 bytes, within the 95-105 % of equal bytes: the rule needs no accuracy; symmetric rounding and a bias correction over training records, tools/pack-lib.mjs), and the
// file is one LIGHT stream (src/sedenion.mjs, coded): the same bytes hold more buckets. Then, as in round 11, tol = the largest tolerance (a multiple of 1/256) whose refused share of the 800 commit VALIDATION decisions is at most round 10's coordinator's
// hand-off share (0.515); and the DOUBT head is fitted on the validation records (tools/doubt-lib.mjs: a ridge logistic regression of "the answer is wrong" on nine statistics of the forward pass, seven the softmax does not read and the answer's own top probability and entropy, and a bias for each class answered).
// env FC_HARD=1 hard labels (pre-seal development), FC_EP epochs. Nothing here reads a test item.
// usage: node tools/fit-r12.mjs <ARM> [<ARM> ...]      writes out/arms12/<ARM>.fmt and .json   (out/arms12-hard with FC_HARD=1)
import fs from 'node:fs';
import { LANE_LABELS } from '../src/gate.mjs';
import * as light from '../vendor/light/codec.mjs';
import { pack, unpack, predict } from '../src/femto.mjs';
import { unpack8, pack8, inspect8 } from '../src/sedenion.mjs';
import { J, T_SOFT, ALPHA } from './fit-lib.mjs';
import { softmax } from './cube-lib.mjs';
import { prepSed, trainSed2, sedModel2, records, at, chooseTol, auc, leavesOf } from './sed2-lib.mjs';
import { openModel } from './open-lib.mjs';
import { fitDoubt } from './doubt-lib.mjs';
import { packModel, chooseSnap } from './pack-lib.mjs';
import { SPECS, scaleSpec } from './specs-r12.mjs';
import { ARMS, BYTES } from './arms-r12.mjs';
const CLS = LANE_LABELS.commit, K = CLS.length, HARD = !!process.env.FC_HARD, EPOCHS = +(process.env.FC_EP || 8);
const bucketsOf = (m) => m.nodes.flatMap((v) => (v.nodes === undefined ? [v] : v.nodes)).reduce((a, l) => a + l.D, 0);
const leaves = (m) => m.nodes.flatMap((v) => (v.nodes === undefined ? [v] : v.nodes));
let SAMPLE = null; // training records the biases are corrected over (tools/pack-lib.mjs): every 40th class-balanced record, the same sample tools/rd-r12.mjs reads
const val = J('data/commit-val.json');
const arms = process.argv.slice(2);
if (arms.length) {
  let T = HARD ? null : J('out/teacher/vertex7.json').commit_logits_by_id;
  let train = J('data/commit-train.json').filter((x) => x.bal);
  const pool = HARD ? [] : J('data/commit-pool.json'), dir = process.env.FC_DIR || (HARD ? 'out/arms12-hard' : 'out/arms12'); fs.mkdirSync(dir, { recursive: true });
  const hardT = (r) => { const h = new Array(K).fill(0); h[CLS.indexOf(r.label)] = 1; return h; };
  const teach = (id) => { const z = T[id]; if (!z) throw new Error('vertex 7 has no logits for ' + id); return softmax(z, T_SOFT); };
  const targets = HARD ? train.map(hardT) : [...train.map((r) => teach(r.id).map((v, k) => ALPHA * v + (1 - ALPHA) * hardT(r)[k])), ...pool.map((p) => teach(p.id))];
  const texts = [...train.map((r) => r.text), ...pool.map((p) => p.text)], nRows = train.length, nPool = pool.length;
  SAMPLE = train.filter((_, i) => i % 40 === 0).map((r) => r.text);
  T = null; train = null; // the teacher's logits (300 MB as objects) are in the targets now, the records are in the texts
  for (const arm of arms) {
    const A = ARMS[arm]; if (!A) throw new Error('no arm ' + arm);
    const spec = scaleSpec(SPECS[A.spec], process.env.FC_K ? +process.env.FC_K : A.k), t0 = Date.now(), idx = prepSed(texts, spec), log = [], control = !!A.control;
    const params = trainSed2({ spec, K, idx, targets, h: A.h, Hs: control ? 8 : 16, packed: A.packed === 1, lift: A.lift === 1, reader: !control, sel: A.sel, qat: A.qat || null, epochs: EPOCHS, seed: 41, log: (s) => { log.push(s); console.log(arm, JSON.stringify(s)); } });
    // ---- the grid and the file ----
    let model, bytesOf, snap = 1;
    if (control) { model = openModel({ spec, H: 8, K, params }); bytesOf = (m) => light.encode(pack(m), null).bytes.length; }
    else { model = sedModel2({ spec, K, h: A.h, params, seam: 0, packed: A.packed, lift: A.lift, S: 32, tol: 0 }); bytesOf = (m) => pack8({ ...m, coded: 1 }).length; }
    if (!A.qat) { const c = chooseSnap(model, bytesOf, SAMPLE, BYTES); snap = c.snap; model = c.model; }
    let out, rep;
    if (control) { // round 10's own leaf at the same grid: an FMT7 file, counted at the size LIGHT stores it in
      const bytes = pack(model); if (!bytes) throw new Error('could not pack ' + arm);
      const m = unpack(bytes), per = Object.fromEntries(CLS.map((k) => [k, +(val.filter((x) => x.label === k && CLS[predict(m, [], x.text).top] === k).length / val.filter((x) => x.label === k).length).toFixed(3)])), hit = val.filter((x) => CLS[predict(m, [], x.text).top] === x.label).length;
      fs.writeFileSync(`${dir}/${arm}.fmt`, bytes); out = { bytes: bytes.length, light: bytesOf(model) };
      rep = { arm, control: true, spec: A.spec, k: A.k, buckets: bucketsOf(model), fileBytes: bytes.length, lightBytes: out.light, snap, valGuess: +(hit / val.length).toFixed(4), perClassGuess: per };
    } else {
      // the seam: tol by the budget rule on the validation decisions of THIS packed femto; the doubt head fitted on the same records
      const raw = unpack8(pack8({ ...model, coded: 0, seam: 0, tol: 0, doubt: null })), recs = records(raw, val, CLS), tol = A.seam ? chooseTol(recs, CLS) : 0;
      const fr = val.map((r) => { const o = inspect8(raw, r.text, { feats: true }); return { feats: o.feats, top: o.top, wrong: CLS[o.top] !== r.label, repo: r.repo }; }), d = fitDoubt(fr, { K }), d9 = fitDoubt(fr, { K, classBias: false }), d7 = fitDoubt(fr.map((x) => ({ ...x, feats: x.feats.slice(0, 7) })), { K, classBias: false });
      const final = { ...model, seam: A.seam, tol, doubt: { b: d.b, w: d.w, c: d.c }, coded: 1 }, bytes = pack8(final);
      if (!bytes) throw new Error('could not pack ' + arm);
      const m = unpack8(bytes), fin = records(m, val, CLS), rho = tol / 65536, r = at(fin, A.seam ? rho : -1, CLS);
      const per = Object.fromEntries(CLS.map((k) => [k, +(fin.filter((x) => x.label === k && x.hit).length / fin.filter((x) => x.label === k).length).toFixed(3)]));
      fs.writeFileSync(`${dir}/${arm}.fmt`, bytes); out = { bytes: bytes.length };
      rep = { arm, spec: A.spec, k: A.k, h: A.h, lift: A.lift, buckets: bucketsOf(final), fileBytes: bytes.length, snap, qat: A.qat || null, tol, rho: +rho.toFixed(5), valGuess: r.accGuess, valRefused: r.refusedShare, valAccAnswered: r.accAnswered, aucSeam: r.aucDoubt, aucShadow: r.aucShadow, aucEntropy: r.aucEntropy, doubt: { cv: +d.cv.toFixed(4), inSample: +d.auc.toFixed(4), cvWithoutTheClassBias: +d9.cv.toFixed(4), cvTheSevenTheSoftmaxDoesNotRead: +d7.cv.toFixed(4), n: d.n, b: d.b, w: Array.from(d.w), c: Array.from(d.c) }, perClassGuess: per };
    }
    Object.assign(rep, { rows: nRows, pool: nPool, hard: HARD, epochs: EPOCHS, seconds: Math.round((Date.now() - t0) / 1000), sel: A.sel, log });
    fs.writeFileSync(`${dir}/${arm}.json`, JSON.stringify(rep));
    console.log(JSON.stringify({ ...rep, log: undefined }));
  }
}
