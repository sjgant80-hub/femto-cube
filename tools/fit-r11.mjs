// fit-r11.mjs — ROUND 11. Fits the commit lane's SEDENION femtos on the laptop CPU, for every ARM of the attribution ladder. Every arm is fitted on the same records, the same targets and the same recipe as round 10's shipped femto
// (tools/fit-r10.mjs: class-balanced records of 500 repositories + the unlabeled pool, vertex 7's logits at T = 2 mixed 50/50 with the hard label, 8 epochs, lamV 0.5, predictors 0.03 on the cube edges, GEP beta 4 / gamma 2 /
// coast 0.05, seed 41); what differs between two neighbouring arms is ONE piece:
//   SED   the 16-dimensional state read through the zero-divisor a (e1 + e10), every decision answered: no seam               (the flat cube R8's eight readings at half the buckets, equal bytes)
//   ABS   SED + the seam: the doubt channel trained (selective risk + the share of the state the reader sees regressed on the femto's own correctness), the femto refuses when its lit share is at most tol / 65536
//   FOLD  ABS + the vertex-is-a-cube fold: the files vertex is a cube of eight readings, packed by golden roles
//   FULL  FOLD + the diff-shape views (src/dshape.mjs): the shape vertex is a cube of eight shape readings              (what ships)
// tol is NOT tuned on the arm's own test: it is the largest tolerance (a multiple of 1/256) whose refused share of the 800 commit VALIDATION decisions is at most round 10's coordinator's hand-off share of them (the same budget, a
// different selector). env FC_HARD=1 hard labels (pre-seal development), FC_EP epochs. Nothing here reads a test item.
import fs from 'node:fs';
import { LANE_LABELS } from '../src/gate.mjs';
import { unpack8, pack8 } from '../src/sedenion.mjs';
import { J, T_SOFT, ALPHA } from './fit-lib.mjs';
import { softmax } from './cube-lib.mjs';
import { prepSed, trainSed, sedModel, records, at, chooseTol } from './sed-lib.mjs';
import { SPECS } from './specs-r11.mjs';
import { ARMS } from './arms-r11.mjs';
const arms = process.argv.slice(2), HARD = !!process.env.FC_HARD, EPOCHS = +(process.env.FC_EP || 8);
if (arms.length) {
  const CLS = LANE_LABELS.commit, K = CLS.length, val = J('data/commit-val.json');
  let T = HARD ? null : J('out/teacher/vertex7.json').commit_logits_by_id;
  const train = J('data/commit-train.json').filter((x) => x.bal), pool = HARD ? [] : J('data/commit-pool.json');
  const dir = HARD ? 'out/arms11-hard' : 'out/arms11'; fs.mkdirSync(dir, { recursive: true });
  const hardT = (r) => { const h = new Array(K).fill(0); h[CLS.indexOf(r.label)] = 1; return h; };
  const teach = (id) => { const z = T[id]; if (!z) throw new Error('vertex 7 has no logits for ' + id); return softmax(z, T_SOFT); };
  const targets = HARD ? train.map(hardT) : [...train.map((r) => teach(r.id).map((v, k) => ALPHA * v + (1 - ALPHA) * hardT(r)[k])), ...pool.map((p) => teach(p.id))];
  const texts = [...train.map((r) => r.text), ...pool.map((p) => p.text)];
  T = null; // the teacher's logits (300 MB as objects) are in the targets now
  for (const arm of arms) {
    const A = ARMS[arm]; if (!A) throw new Error('no arm ' + arm);
    const spec = SPECS[A.spec], t0 = Date.now(), idx = prepSed(texts, spec), log = [];
    const params = trainSed({ spec, K, idx, targets, packed: A.packed === 1, reader: true, sel: A.sel, epochs: EPOCHS, seed: 41, log: (s) => { log.push(s); console.log(arm, JSON.stringify(s)); } });
    const raw = sedModel({ spec, K, params, seam: 0, packed: A.packed, S: 32, tol: 0 }), recs = records(unpack8(pack8(raw)), val, CLS);
    const tol = A.seam ? chooseTol(recs, CLS) : 0, model = sedModel({ spec, K, params, seam: A.seam, packed: A.packed, S: 32, tol }), bytes = pack8(model);
    if (!bytes) throw new Error('could not pack ' + arm);
    const m = unpack8(bytes), final = records(m, val, CLS), rho = tol / 65536, r = at(final, A.seam ? rho : -1, CLS), per = Object.fromEntries(CLS.map((k) => [k, +(final.filter((x) => x.label === k && x.hit).length / final.filter((x) => x.label === k).length).toFixed(3)]));
    fs.writeFileSync(`${dir}/${arm}.fmt`, bytes);
    const rep = { arm, spec: A.spec, bytes: bytes.length, tol, rho: +rho.toFixed(5), valGuess: r.accGuess, valRefused: r.refusedShare, valAccAnswered: r.accAnswered, aucDoubt: r.aucDoubt, aucShadow: r.aucShadow, aucEntropy: r.aucEntropy, perClassGuess: per, rows: train.length, pool: pool.length, hard: HARD, epochs: EPOCHS, seconds: Math.round((Date.now() - t0) / 1000), sel: A.sel, log };
    fs.writeFileSync(`${dir}/${arm}.json`, JSON.stringify(rep));
    console.log(JSON.stringify({ ...rep, log: undefined }));
  }
}
