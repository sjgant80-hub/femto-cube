// fit-cube.mjs — ROUND 8. Fits, on the laptop CPU, every ARM of the round on the same data and the same targets, so that each piece of the design can be isolated.
//   The design under test (FULL, shipped for commit and scaffold; config is the single femto of rounds 4-7, unchanged):
//     GOOD VIEWS      the 8 vertices of a cube each read an independent observation of one commit (subject / files touched / shape of the change / body / author, plus the subject's
//                     characters, order and surface), not eight re-reads of one string (scaffold: no independent second observation of a project brief exists in any data the design may use,
//                     so its 8 vertices read the four text views of the one brief, twice — said plainly on the page);
//     JOINT TRAINING  the 8 nodes are trained TOGETHER, JEPA-style, into ONE shared latent: the shared head decodes the mean latent AND every node's latent alone (lamV), and along each
//                     of the 12 CUBE EDGES a small predictor must predict the neighbour's latent from this node's (lamA, stop-gradient target);
//     GEP COMBINER    at run time the entropy surface over the nodes decides: coast on the plain mean while it is flat, intervene (weights from entropy and gradient) when it steepens;
//     CUBE            the gradient is read across the cube's edges (each vertex against its 3 neighbours), the centre combines.
//   The ARMS (all on the same targets; out/arms/<arm>/<lane>.fmt):
//     S0 single femto reading the subject alone   S1 single femto reading every observation in one bag (commit only)      — the best single femto at equal bytes
//     A2 the same nodes trained SEPARATELY, answers averaged in the output lane (the plain vote)
//     A3 the same nodes trained separately, one orthogonal map each by Procrustes, mean in the latent (ROUND 7's rotation-average, on the new views)
//     J0 joint training, no alignment, plain mean        J1 + JEPA alignment on all pairs, plain mean        J2 + JEPA alignment on the cube edges, plain mean
//     FULL = J2's weights + the GEP combine on the cube topology (no extra training)        J4 = J1's weights + GEP on all-pairs topology        J5 = J0's weights + GEP on all-pairs topology
//     B0, BFULL = J0 and FULL but with the SAME-STRING views (the bad-views control, commit only)
// Hyperparameters were fixed before the seal (VAL-only development, disclosed in CLAIMS.md) and nothing here is chosen on a test item.
// Output: out/femtos/<lane>.fmt (FULL), out/arms/<arm>/<lane>.fmt, out/arms/<arm>-taus.json, out/taus.json, out/cube-report.json, out/fit-report.json.
import fs from 'node:fs';
import { pack, unpack, CUBE_MEAN, CUBE_GEP, CUBE_VOTE } from '../src/femto.mjs';
import { LANE_LABELS } from '../src/gate.mjs';
import { J, T_SOFT, ALPHA } from './fit-lib.mjs';
import { prep, trainCube, cubeModel, nodeOf, headOf, ownOf, latentsOf, alignRotations, unshared, f32, ident, applyR, evalRows, calibrateTau, softmax, CUBE_EDGES, ALL_EDGES, rng } from './cube-lib.mjs';

const H = 8, EPOCHS = +(process.env.FC_EP || 8), LAMV = 0.5, LAMA = 0.03, GEP = { beta: 4, gamma: 2, coast: 0.05 };
const HARD = !!process.env.FC_HARD, NOTEST = !!process.env.FC_NOTEST, SEED = 41;
const NODES = {
  commit: [[0, 480], [4, 480], [5, 192], [7, 16], [6, 288], [2, 288], [1, 240], [3, 96]],
  commitBad: [[0, 400], [0, 400], [1, 240], [1, 240], [2, 288], [2, 288], [3, 96], [3, 96]],
  scaffold: [[0, 320], [1, 160], [2, 192], [3, 64], [0, 320], [1, 160], [2, 192], [3, 64]],
};
const SINGLE_D = { commit: 2080, scaffold: 1472 };
const asNodes = (l) => l.map(([view, D]) => ({ view, D }));
const lanes = process.argv.slice(2).length ? process.argv.slice(2) : ['commit', 'scaffold'];
fs.mkdirSync('out/arms', { recursive: true }); fs.mkdirSync('out/femtos', { recursive: true });
const report = {}, armTaus = {}, shippedTaus = {};

// the shared decoder for a set of carried latents (Procrustes arm): a softmax over the H shared (post-ReLU) units
function fitHeadOnLatents(feats, tg, K, seed) {
  const W = new Float64Array(K * H), G = new Float64Array(K * H).fill(1e-8), b = new Float64Array(K), Gb = new Float64Array(K).fill(1e-8), z = new Float64Array(K), p = new Float64Array(K);
  const r = rng(seed), order = Array.from({ length: feats.length }, (_, i) => i);
  for (let ep = 0; ep < 30; ep++) {
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    for (const n of order) {
      const x = feats[n]; let mx = -Infinity;
      for (let k = 0; k < K; k++) { let s = b[k]; for (let q = 0; q < H; q++) s += W[k * H + q] * x[q]; z[k] = s; if (s > mx) mx = s; }
      let tot = 0; for (let k = 0; k < K; k++) { p[k] = Math.exp(z[k] - mx); tot += p[k]; }
      for (let k = 0; k < K; k++) { const g = p[k] / tot - tg[n][k]; for (let q = 0; q < H; q++) { const gg = g * x[q], i = k * H + q; G[i] += gg * gg; W[i] -= (0.1 * gg) / Math.sqrt(G[i]); } Gb[k] += g * g; b[k] -= (0.1 * g) / Math.sqrt(Gb[k]); }
    }
  }
  return headOf(W, b, K, H);
}

for (const lane of lanes) {
  const labels = LANE_LABELS[lane], K = labels.length;
  const train = J(`data/${lane}-train.json`), val = J(`data/${lane}-val.json`), pool = HARD ? [] : J(`data/${lane}-pool.json`);
  const test = J(lane === 'scaffold' ? 'data/scaffold-test-flat.json' : `data/${lane}-test.json`);
  const T = HARD ? null : J(`out/teacher/teacher-${lane}.json`);
  const texts = [...train.map((r) => r.text), ...pool.map((p) => (typeof p === 'string' ? p : p.text))];
  const hardT = train.map((r) => { const h = new Array(K).fill(0); h[labels.indexOf(r.label)] = 1; return h; });
  const distT = HARD ? hardT : [...train.map((r, i) => softmax(T.train_logits[i], T_SOFT).map((v, k) => ALPHA * v + (1 - ALPHA) * hardT[i][k])), ...pool.map((p, i) => softmax(p.allow ? T.pool_logits[i].map((v, k) => (p.allow.includes(labels[k]) ? v : -1e9)) : T.pool_logits[i], T_SOFT))];
  const rep = report[lane] = { arms: {}, K, H, trainRows: texts.length, hard: HARD };
  const rec = (arm, model, extra = {}) => {
    const bytes = pack(model); if (!bytes) throw new Error('could not pack ' + lane + '/' + arm);
    const back = unpack(bytes); // evaluate what ships, not what was fitted
    const v = evalRows(back, val, labels), te = NOTEST ? { acc: NaN } : evalRows(back, test, labels);
    const dir = `out/arms/${arm}`; fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(`${dir}/${lane}.fmt`, bytes);
    const tau = calibrateTau(v.margins);
    (armTaus[arm] ||= {})[lane] = tau;
    rep.arms[arm] = { bytes: bytes.length, val: +v.acc.toFixed(4), test: Number.isNaN(te.acc) ? null : +te.acc.toFixed(4), tau, ...extra };
    console.log(lane, arm, JSON.stringify(rep.arms[arm]));
  };
  const good = asNodes(NODES[lane]);
  const idxGood = prep(texts, good);
  const run = (nodes, idx, targets, o) => ({ nodes, params: trainCube({ nodes, H, K, idx, targets, epochs: EPOCHS, seed: SEED, ...o }) });
  const joint = (name, nodes, idx, targets, o, model) => { const t = run(nodes, idx, targets, o); return t; };

  // ---- the single femtos: the best single femto at equal bytes (hard and distilled, for the C6 ablation) ----
  const singles = lane === 'commit' ? [['S0', 0], ['S1', 8]] : [['S0', 0]];
  const singleRes = {};
  for (const [name, view] of singles) for (const mode of ['hard', 'distill']) {
    const nodes = [{ view, D: SINGLE_D[lane] }], idx = prep(mode === 'hard' ? texts.slice(0, train.length) : texts, nodes), tg = mode === 'hard' ? hardT : distT;
    const t = run(nodes, idx, tg, {});
    const m = cubeModel({ nodes, H, K, params: t.params });
    if (mode === 'distill') rec(name, m, { mode }); else { const v = evalRows(unpack(pack(m)), val, labels), te = NOTEST ? { acc: NaN } : evalRows(unpack(pack(m)), test, labels); rep.arms[name + '-hard'] = { bytes: pack(m).length, val: +v.acc.toFixed(4), test: Number.isNaN(te.acc) ? null : +te.acc.toFixed(4) }; singleRes[name] = true; console.log(lane, name + '-hard', JSON.stringify(rep.arms[name + '-hard'])); }
  }

  // ---- A2 / A3: the same nodes trained SEPARATELY ----
  const sep = good.map((n, j) => { const t = run([n], [idxGood[j]], distT, {}); return { node: nodeOf(n, t.params.W1[0], t.params.b1[0]), own: ownOf(t.params.W2, t.params.b2) }; });
  rec('A2', { mode: CUBE_VOTE, K, H, topo: 0, beta: 0, gamma: 0, coast: 0, nodes: sep.map((s) => ({ ...s.node, own: s.own })) });
  const sepModel = { H, nodes: sep.map((s) => s.node) };
  const sample = texts.slice(0, Math.min(20000, texts.length)), Ls = latentsOf(sepModel, sample), Rs = alignRotations(Ls, 8, H);
  rep.sepUnshared = { rotation: +unshared(Ls, Rs, 8, H).toFixed(4), identity: +unshared(Ls, Rs.map(() => ident(H)), 8, H).toFixed(4) };
  const feats = Ls.map((ls) => { const u = new Array(H).fill(0); ls.forEach((a, j) => { const b = applyR(Rs[j], a); for (let k = 0; k < H; k++) u[k] += b[k] / 8; }); return u.map((v) => Math.max(0, v)); });
  rec('A3', { mode: CUBE_MEAN, K, H, topo: 0, beta: 0, gamma: 0, coast: 0, nodes: sepModel.nodes, rots: Rs.map(f32), head: fitHeadOnLatents(feats, distT.slice(0, sample.length), K, SEED) });

  // ---- the joint arms ----
  const J0 = run(good, idxGood, distT, { lamV: LAMV });
  const J1 = run(good, idxGood, distT, { lamV: LAMV, lamA: LAMA, predictor: true, edges: ALL_EDGES(8) });
  const J2 = run(good, idxGood, distT, { lamV: LAMV, lamA: LAMA, predictor: true, edges: CUBE_EDGES });
  const cm = (t, o) => cubeModel({ nodes: good, H, K, params: t.params, ...o });
  rec('J0', cm(J0, {})); rec('J1', cm(J1, {})); rec('J2', cm(J2, {}));
  rec('J5', cm(J0, { mode: CUBE_GEP, topo: 0, ...GEP })); rec('J4', cm(J1, { mode: CUBE_GEP, topo: 0, ...GEP }));
  rec('FULL', cm(J2, { mode: CUBE_GEP, topo: 1, ...GEP }), { gep: GEP });

  // ---- the same-string-views control (commit): bad views, same recipe ----
  if (lane === 'commit') {
    const bad = asNodes(NODES.commitBad), idxBad = prep(texts, bad);
    const B0 = run(bad, idxBad, distT, { lamV: LAMV }), B2 = run(bad, idxBad, distT, { lamV: LAMV, lamA: LAMA, predictor: true, edges: CUBE_EDGES });
    const bm = (t, o) => cubeModel({ nodes: bad, H, K, params: t.params, ...o });
    rec('B0', bm(B0, {})); rec('BFULL', bm(B2, { mode: CUBE_GEP, topo: 1, ...GEP }), { gep: GEP });
  }
  // what ships. COMMIT ships FULL: the design under test, imposed, never selected. SCAFFOLD has no independent second observation, so the cube's central claim (good views) cannot be applied to it and its structure
  // is SELECTED on validation, by a rule fixed before the seal: the arm with the highest validation accuracy among the arms that read the brief (S0, A2, A3, J0-J2, J4, J5, FULL); a tie goes to the first listed.
  const cand = lane === 'commit' ? ['FULL'] : ['S0', 'A2', 'A3', 'J0', 'J1', 'J2', 'J4', 'J5', 'FULL'];
  const shipArm = cand.reduce((b, k) => (rep.arms[k].val > rep.arms[b].val ? k : b), cand[0]);
  fs.copyFileSync(`out/arms/${shipArm}/${lane}.fmt`, `out/femtos/${lane}.fmt`); shippedTaus[lane] = armTaus[shipArm][lane]; rep.shippedArm = shipArm;
  console.log(lane, 'SHIPS', shipArm);
  // the C6 ablation numbers (hard vs distilled single femto) and the teacher, in the shape scripts/run.mjs reads
  const sBest = lane === 'commit' ? 'S1' : 'S0';
  rep.bestHard = rep.arms[sBest + '-hard']; rep.bestDistill = rep.arms[sBest];
  rep.shipped = rep.arms[shipArm];
  rep.teacher = HARD ? null : { base: T.base, val_acc: T.val_acc, test_acc: T.test_acc, seconds: T.seconds };
}

const out = HARD ? 'out/cube-report-hard.json' : 'out/cube-report.json';
const prior = fs.existsSync(out) ? J(out) : {};
fs.writeFileSync(out, JSON.stringify({ ...prior, ...report }, null, 1));
if (!HARD) {
  // out/fit-report.json in the shape scripts/run.mjs reads (C6: hard vs distilled single femto; the teachers); the config lane keeps its round-6 entry, a single femto that did not change
  const fr = fs.existsSync('out/fit-report.json') ? J('out/fit-report.json') : {};
  for (const l of lanes) fr[l] = { bestHard: report[l].bestHard, bestDistill: report[l].bestDistill, teacher: report[l].teacher, shipped: report[l].shipped };
  fs.writeFileSync('out/fit-report.json', JSON.stringify(fr, null, 1));
  const priorT = fs.existsSync('out/taus.json') ? J('out/taus.json') : { config: 0 };
  fs.writeFileSync('out/taus.json', JSON.stringify({ ...priorT, ...shippedTaus, config: 0 }));
  for (const [arm, t] of Object.entries(armTaus)) { const f = `out/arms/${arm}-taus.json`; fs.writeFileSync(f, JSON.stringify({ ...(fs.existsSync(f) ? J(f) : {}), ...t, config: 0 })); }
}
