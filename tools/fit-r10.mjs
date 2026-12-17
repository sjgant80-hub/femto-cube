// fit-r10.mjs — ROUND 10. Fits the commit lane's femto, on the laptop CPU, for every ARM of the round: an ARM is <ARCH>@<DATA>. ARCH is one of round 9's cube specs (tools/fit-open.mjs
// SPECS, the recipe unchanged: H = 8, 8 epochs, lamV 0.5, predictors 0.03 on cube edges, the sub-cube recipe, GEP beta 4 / gamma 2 / coast 0.05). DATA is the TRAINING SUBSTRATE, the one
// thing round 10 changes:
//   bal      every training repository's class-balanced 400 records + the unlabeled pool                    (what ships: HUNDREDS of repositories, balanced per repository and per class)
//   nat      every training repository's newest 400 records in their natural class mix + the same pool       (C26: class balance)
//   r9       round 9's training + pool records (38 repositories, natural mix)                                (C23: round 9's substrate, the same recipe, the same teacher)
//   few38    38 training repositories drawn by seed, their class-balanced records, no pool                    (C25: few repositories ...)
//   manyeq   EVERY training repository, the SAME number of records as few38 in total, spread evenly, no pool  (C25: ... against many, at equal records)
//   repN     N training repositories drawn by seed (nested: rep50 ⊂ rep150 ⊂ rep300), class-balanced, no pool (the scaling curve, reported only)
// env FC_HARD=1 hard labels (pre-seal development, no teacher exists yet; and the C6 hard arm), FC_EP epochs. Targets otherwise: vertex 7's logits (out/teacher/vertex7.json, keyed by id),
// alpha 0.5 with the hard label, T as in every round. Every arm is read on validation SCORED LIKE THE TEST (data/commit-val.json). Nothing here reads a test item.
import fs from 'node:fs';
import { pack, unpack, predict } from '../src/femto.mjs';
import { LANE_LABELS } from '../src/gate.mjs';
import { J, T_SOFT, ALPHA } from './fit-lib.mjs';
import { softmax } from './cube-lib.mjs';
import { prepOpen, trainOpen, openModel } from './open-lib.mjs';
// round 9's cube specs, copied from tools/fit-open.mjs (importing that file would run its own arms on this command line)
const FILES_SUB = { leaves: [[11, 160], [12, 48], [13, 96], [14, 24], [15, 16], [16, 24], [17, 16], [18, 144]].map(([view, D]) => ({ view, D })) };
const V = (view, D) => ({ view, D });
export const SPECS = {
  FULL: [V(0, 400), FILES_SUB, V(9, 400), V(10, 160), V(6, 240), V(7, 16), V(2, 200), V(1, 136)],
  FLAT: [V(0, 400), V(19, 528), V(9, 400), V(10, 160), V(6, 240), V(7, 16), V(2, 200), V(1, 136)],
  NODIFF: [V(0, 400), FILES_SUB, V(3, 400), V(10, 160), V(6, 240), V(7, 16), V(2, 200), V(1, 136)],
  NOFORGE: [V(0, 400), FILES_SUB, V(9, 400), V(5, 160), V(6, 240), V(7, 16), V(2, 200), V(1, 136)],
  R8: [V(0, 480), V(4, 480), V(5, 192), V(7, 16), V(6, 288), V(2, 288), V(1, 240), V(3, 96)],
  S1: [V(20, 2080)],
};

const H = 8, EPOCHS = +(process.env.FC_EP || 8), HARD = !!process.env.FC_HARD, GEP = { beta: 4, gamma: 2, coast: 0.05 }, SUB = { lamL: 0, subPred: false };
function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
const shuffleSeed = (xs, seed) => { const r = rng(seed), a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const CLS = LANE_LABELS.commit;
/** balancedOrder(rows) → the rows in the class round-robin order (newest-first is not known here, so the file order inside a class) */
const rrOrder = (rows) => { const by = Object.fromEntries(CLS.map((k) => [k, []])); for (const x of rows) by[x.label].push(x); const out = []; for (let i = 0; out.length < rows.length; i++) for (const k of CLS) if (by[k][i]) out.push(by[k][i]); return out; };
/** the training rows (labelled) and the pool rows (unlabeled) of one DATA substrate */
export function substrate(name) {
  if (name === 'r9') { const all = J('data/r9-commit-train.json'); return { rows: all.filter((x) => x.label), pool: all.filter((x) => !x.label) }; }
  const train = J('data/commit-train.json'), repos = [...new Set(train.map((x) => x.repo))].sort(), byRepo = {};
  for (const x of train) if (x.bal) (byRepo[x.repo] ||= []).push(x);
  const drawn = shuffleSeed(repos, 20261210);
  if (name === 'bal') return { rows: train.filter((x) => x.bal), pool: J('data/commit-pool.json') };
  if (name === 'nat') return { rows: train.filter((x) => x.nat), pool: J('data/commit-pool.json') };
  if (name === 'few38') return { rows: drawn.slice(0, 38).flatMap((rp) => byRepo[rp] || []), pool: [] };
  if (name === 'manyeq') {
    const n = drawn.slice(0, 38).reduce((a, rp) => a + (byRepo[rp] || []).length, 0), lists = repos.map((rp) => rrOrder(byRepo[rp] || [])), out = [];
    for (let i = 0; out.length < n && lists.some((l) => l[i]); i++) for (const l of lists) if (l[i] && out.length < n) out.push(l[i]);
    return { rows: out, pool: [] };
  }
  const m = /^rep(\d+)$/.exec(name); if (m) return { rows: drawn.slice(0, +m[1]).flatMap((rp) => byRepo[rp] || []), pool: [] };
  throw new Error('no substrate ' + name);
}
const arms = process.argv.slice(2);
if (arms.length) {
  const K = CLS.length, val = J('data/commit-val.json'), T = HARD ? null : J('out/teacher/vertex7.json');
  const tl = T && { ...T.commit_logits_by_id };
  const dir = HARD ? 'out/arms10-hard' : 'out/arms10'; fs.mkdirSync(dir, { recursive: true });
  for (const arm of arms) {
    const [arch, data] = arm.split('@'), spec = SPECS[arch]; if (!spec) throw new Error('no arch ' + arch);
    const { rows, pool: pool0 } = substrate(data), pool = HARD ? [] : pool0;
    const hardT = rows.map((r) => { const h = new Array(K).fill(0); h[CLS.indexOf(r.label)] = 1; return h; });
    const teach = (id) => { const z = tl[id]; if (!z) throw new Error('vertex 7 has no logits for ' + id); return softmax(z, T_SOFT); };
    const targets = HARD ? hardT : [...rows.map((r, i) => teach(r.id).map((v, k) => ALPHA * v + (1 - ALPHA) * hardT[i][k])), ...pool.map((p) => teach(p.id))];
    const texts = [...rows.map((r) => r.text), ...pool.map((p) => p.text)];
    const t0 = Date.now(), idx = prepOpen(texts, spec);
    const params = trainOpen({ spec, H, K, idx, targets, lamV: arch.startsWith('S1') ? 0 : 0.5, lamA: arch.startsWith('S1') ? 0 : 0.03, epochs: EPOCHS, seed: 41, ...SUB });
    const bytes = pack(openModel({ spec, H, K, params, ...GEP })); if (!bytes) throw new Error('could not pack ' + arm);
    const m = unpack(bytes); let ok = 0; const per = Object.fromEntries(CLS.map((k) => [k, [0, 0]]));
    for (const r of val) { const hit = CLS[predict(m, [], r.text).top] === r.label; per[r.label][1]++; if (hit) { ok++; per[r.label][0]++; } }
    const file = arm.replace('@', '_');
    fs.writeFileSync(`${dir}/${file}.fmt`, bytes);
    const rep = { arm, bytes: bytes.length, val: +(ok / val.length).toFixed(4), perClass: Object.fromEntries(CLS.map((k) => [k, +(per[k][0] / Math.max(1, per[k][1])).toFixed(3)])), rows: rows.length, pool: pool.length, repos: new Set(rows.map((x) => x.repo)).size || null, hard: HARD, epochs: EPOCHS, seconds: Math.round((Date.now() - t0) / 1000) };
    fs.writeFileSync(`${dir}/${file}.json`, JSON.stringify(rep));
    console.log(JSON.stringify(rep));
  }
}
