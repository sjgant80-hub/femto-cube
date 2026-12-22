// fit-r13.mjs — ROUND 13. Fits the commit lane's femtos of the round's arms (tools/arms-r13.mjs) on the laptop CPU by the round's RECIPE (tools/recipe-r13.mjs: the same function the development runs used), then stores each at round 10's bytes by
// round 12's grid (tools/pack-lib.mjs, accuracy-blind) as one LIGHT stream. What is new against round 12 (tools/fit-r12.mjs): the class prior the targets carry is matched (the logit-adjusted loss, and/or the eight zero-parameter offsets
// of tools/calib-lib.mjs baked into the head's float bias before it is quantised), and the unpacked weights of DIST are kept so the grid's cost can be read. The seam's tolerance (round 10's hand-off budget on the 800 validation decisions) and
// the doubt head (the 800 validation decisions) are fitted on the CALIBRATED femto, after its offsets are in. Nothing here reads a test item.
// usage: node --max-old-space-size=4000 tools/fit-r13.mjs <ARM> [<ARM> ...]      writes out/arms13/<ARM>.fmt and .json   (env FC_DIR, FC_EP, FC_K)
import fs from 'node:fs';
import { LANE_LABELS } from '../src/gate.mjs';
import * as light from '../vendor/light/codec.mjs';
import { pack, unpack, predict } from '../src/femto.mjs';
import { unpack8, pack8, inspect8 } from '../src/sedenion.mjs';
import { J } from './fit-lib.mjs';
import { prepSed, trainSed3, sedModel2, records, at, chooseTol, auc } from './sed3-lib.mjs';
import { openModel } from './open-lib.mjs';
import { fitDoubt } from './doubt-lib.mjs';
import { chooseSnap, sampleTexts } from './pack-lib.mjs';
import { SPECS, scaleSpec } from './specs-r12.mjs';
import { ARMS, BYTES } from './arms-r13.mjs';
import { buildTargets } from './recipe-r13.mjs';
import os from 'node:os';
try { os.setPriority(process.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch (e) { /* not allowed here: normal priority */ } // a good neighbour: the laptop is shared, a local model must never wait for this job
const CLS = LANE_LABELS.commit, K = CLS.length, EPOCHS = +(process.env.FC_EP || 8);
const leavesOf = (m) => m.nodes.flatMap((v) => (v.nodes === undefined ? [v] : v.nodes)), bucketsOf = (m) => leavesOf(m).reduce((a, l) => a + l.D, 0);
const val = J('data/commit-val.json'), dir = process.env.FC_DIR || 'out/arms13'; fs.mkdirSync(dir, { recursive: true });
for (const arm of process.argv.slice(2)) {
  const A = ARMS[arm]; if (!A) throw new Error('no arm ' + arm);
  const t0 = Date.now(), control = A.fam !== 'full', R = buildTargets(A.recipe), SAMPLE = sampleTexts(), log = [];
  const spec = scaleSpec(SPECS[A.spec], process.env.FC_K ? +process.env.FC_K : A.k), idx = prepSed(R.texts, spec); R.texts.length = 0;
  console.log(arm, 'recipe', JSON.stringify(A.recipe), 'rows', R.nRows, 'pool', R.nPool, 'prior', R.prior.map((v) => v.toFixed(3)).join(' '), 'offsets', R.offsets.map((v) => v.toFixed(2)).join(' '));
  const params = trainSed3({ la: R.la, spec, K, idx, targets: R.targets, h: A.h, Hs: control ? 8 : 16, packed: A.packed === 1, lift: false, reader: !control, sel: A.sel, qat: null, epochs: EPOCHS, seed: 41, log: (s) => { log.push(s); console.log(arm, JSON.stringify(s)); } });
  for (let k = 0; k < K; k++) params.b2[k] += R.offsets[k]; // the class prior matched: the eight offsets go into the head's float bias, then the head is quantised
  let model, bytesOf;
  if (control) { model = openModel({ spec, H: 8, K, params }); bytesOf = (m) => light.encode(pack(m), null).bytes.length; }
  else { model = sedModel2({ spec, K, h: A.h, params, seam: 0, packed: A.packed, lift: 0, S: 32, tol: 0 }); bytesOf = (m) => pack8({ ...m, coded: 1 }).length; }
  if (A.unpacked) { const u = pack8({ ...model, seam: 0, tol: 0, doubt: null, coded: 1 }); fs.writeFileSync(`${dir}/${arm}.unpacked.fmt`, u); console.log(arm, 'unpacked bytes', u.length); }
  const c = chooseSnap(model, bytesOf, SAMPLE, BYTES); model = c.model;
  let rep;
  if (control) {
    const bytes = pack(model), m = unpack(bytes), hit = val.filter((x) => CLS[predict(m, [], x.text).top] === x.label).length;
    fs.writeFileSync(`${dir}/${arm}.fmt`, bytes);
    rep = { arm, control: true, fileBytes: bytes.length, lightBytes: bytesOf(model), valGuess: +(hit / val.length).toFixed(4) };
  } else {
    let final = { ...model, seam: 0, tol: 0, doubt: null, coded: 1 }, tol = 0, d = null, d9 = null, d7 = null;
    if (A.seam) {
      const raw = unpack8(pack8({ ...model, coded: 0, seam: 0, tol: 0, doubt: null })), recs = records(raw, val, CLS); tol = chooseTol(recs, CLS);
      const fr = val.map((r) => { const o = inspect8(raw, r.text, { feats: true }); return { feats: o.feats, top: o.top, wrong: CLS[o.top] !== r.label, repo: r.repo }; });
      d = fitDoubt(fr, { K }); d9 = fitDoubt(fr, { K, classBias: false }); d7 = fitDoubt(fr.map((x) => ({ ...x, feats: x.feats.slice(0, 7) })), { K, classBias: false });
      final = { ...model, seam: 1, tol, doubt: { b: d.b, w: d.w, c: d.c }, coded: 1 };
    }
    const bytes = pack8(final); if (!bytes) throw new Error('could not pack ' + arm);
    const m = unpack8(bytes), fin = records(m, val, CLS), rho = tol / 65536, r = at(fin, A.seam ? rho : -1, CLS);
    fs.writeFileSync(`${dir}/${arm}.fmt`, bytes);
    rep = { arm, fileBytes: bytes.length, tol, rho: +rho.toFixed(5), valGuess: r.accGuess, valRefused: r.refusedShare, valAccAnswered: r.accAnswered, aucSeam: r.aucDoubt, aucShadow: r.aucShadow, aucEntropy: r.aucEntropy,
      doubt: d ? { cv: +d.cv.toFixed(4), inSample: +d.auc.toFixed(4), cvWithoutTheClassBias: +d9.cv.toFixed(4), cvTheSevenTheSoftmaxDoesNotRead: +d7.cv.toFixed(4), n: d.n, b: d.b, w: d.w, c: d.c } : null };
  }
  Object.assign(rep, { spec: A.spec, k: A.k, h: A.h, recipe: A.recipe, prior: R.prior.map((v) => +v.toFixed(4)), offsets: R.offsets.map((v) => +v.toFixed(3)), buckets: bucketsOf(model), snap: c.snap, bytesGrid: c.bytes, rows: R.nRows, pool: R.nPool, epochs: EPOCHS, seconds: Math.round((Date.now() - t0) / 1000), log });
  fs.writeFileSync(`${dir}/${arm}.json`, JSON.stringify(rep)); console.log(JSON.stringify({ ...rep, log: undefined }));
}
