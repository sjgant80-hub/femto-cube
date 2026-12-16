// fit-stitch.mjs — ROUND 7. Builds, on the laptop CPU and with NO labels used for the alignment, the rotation-stitch of ROUND 6's three members per lane.
//   Mechanism under test (Balestriero & LeCun, "Proving and Improving the Platonic Representation Hypothesis with JEPAs", Brown / NYU / AMI Labs, 2026):
//   models trained separately on good views converge to one representation up to a single rotation, so they are combined by a learned rotation into a shared latent,
//   not by a vote in the output lane. Here: (a) each member reads its own view of the same text, (b) ONE orthogonal map per member is learned by generalised
//   orthogonal Procrustes over the unlabeled train + pool texts (all members' latents of the same text are pulled to their common mean), (c) the mean carried latent is decoded
//   by ONE shared head fitted on the distillation targets. The members themselves are NOT retrained: they are round 6's three members, read out of rounds/r6/out/femtos/.
//   SHIPPED   commit + scaffold: FMT5 stitch (rotation). config: the single femto of rounds 4-6, byte for byte.
//   CONTROLS  (same members, same views, not shipped; out/stitch-controls/):
//             voteViews  FMT5 mode 1: the SAME members' answers averaged in the output lane (the "commit-lane vote");
//             identity   FMT5 mode 0 with the identity map for every member and its own decoder head fitted the same way (the shared-latent combine WITHOUT the rotation);
//             seeds      the stitch of round 6's vote members (three seeds of the plain-words femto, all reading view 0), a diagnostic of whether SEPARATELY trained members of the same view align.
// Test accuracy of everything is recorded and used for nothing: nothing here is chosen on it. Output: out/femtos/<lane>.fmt, out/stitch-controls/<arm>/<lane>.fmt, out/stitch-report.json, out/taus.json.
import fs from 'node:fs';
import { pack, unpack, predict, quantize, STITCH_ROTATE, STITCH_VOTE } from '../src/femto.mjs';
import { viewFeatures } from '../src/featurize.mjs';
import { LANE_LABELS } from '../src/gate.mjs';
import { J, softmax, rng, T_SOFT, ALPHA } from './fit-lib.mjs';

const NOTEST = !!process.env.FC_NOTEST;
const HEAD_EPOCHS = 30, HEAD_LR = 0.1, GPA_ITERS = 30; // fixed before the seal, chosen on nothing
const lanes = process.argv.slice(2).length ? process.argv.slice(2) : ['commit', 'scaffold'];

function calibrateTau(margins) { // the gate's confidence floor, round 2's rule (as in fit-gep.mjs): the largest tau whose rejected set on VAL is at most 10% right
  let best = 0;
  for (let t = 0.02; t <= 0.5001; t += 0.02) {
    const rej = margins.filter((m) => m.margin < t);
    if (rej.length >= 10 && rej.filter((m) => m.hit).length / rej.length <= 0.10) best = Math.round(t * 100) / 100;
  }
  return best;
}
const evalOn = (model, rows, labels) => { let ok = 0; const margins = []; for (const r of rows) { const o = predict(model, [], r.text); const hit = labels[o.top] === r.label; if (hit) ok++; margins.push({ margin: o.margin, hit }); } return { acc: ok / rows.length, margins }; };

// ---- small dense linear algebra, H x H, plain arrays ----
const mat = (n) => Array.from({ length: n }, () => new Array(n).fill(0));
const ident = (n) => mat(n).map((r, i) => (r[i] = 1, r));
// the orthogonal polar factor of A (A = Q S with S symmetric positive): Q = A (A^T A)^(-1/2), by a Jacobi eigendecomposition of A^T A
function polar(A) {
  const n = A.length, S = mat(n), V = ident(n);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) S[i][j] += A[k][i] * A[k][j];
  for (let sweep = 0; sweep < 80; sweep++) {
    let off = 0; for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += S[p][q] ** 2;
    if (off < 1e-26) break;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      if (Math.abs(S[p][q]) < 1e-300) continue;
      const th = (S[q][q] - S[p][p]) / (2 * S[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < n; k++) { const a = S[k][p], b = S[k][q]; S[k][p] = c * a - s * b; S[k][q] = s * a + c * b; }
      for (let k = 0; k < n; k++) { const a = S[p][k], b = S[q][k]; S[p][k] = c * a - s * b; S[q][k] = s * a + c * b; }
      for (let k = 0; k < n; k++) { const a = V[k][p], b = V[k][q]; V[k][p] = c * a - s * b; V[k][q] = s * a + c * b; }
    }
  }
  const inv = mat(n); // (A^T A)^(-1/2) = V diag(1/sqrt(ev)) V^T; an eigenvalue at zero (a dead latent direction) is floored, never divided by
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) inv[i][j] += (V[i][k] * V[j][k]) / Math.sqrt(Math.max(S[k][k], 1e-12));
  const Q = mat(n); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) Q[i][j] += A[i][k] * inv[k][j];
  return Q;
}
const apply = (R, a) => R.map((row) => row.reduce((s, v, k) => s + v * a[k], 0));

// member latents of a text: the hidden PRE-activation (the quantity the kernel carries), same arithmetic as src/femto.mjs latentOf
function latents(members, faces, text) {
  return members.map((m, j) => { const H = m.H, a = Array.from(m.b1); for (const i of viewFeatures(faces[j], text, m.D)) for (let q = 0; q < H; q++) a[q] += m.w1[i * H + q]; return a.map((v) => v * m.s1); });
}
// generalised orthogonal Procrustes: R_j minimising sum over texts of || R_j a_j - mean_k R_k a_k ||^2, starting from the identity
function alignRotations(L, M, H) {
  let Rs = Array.from({ length: M }, () => ident(H));
  for (let it = 0; it < GPA_ITERS; it++) {
    const means = L.map((ls) => { const acc = new Array(H).fill(0); ls.forEach((a, j) => { const b = apply(Rs[j], a); for (let k = 0; k < H; k++) acc[k] += b[k] / M; }); return acc; });
    Rs = Rs.map((_, j) => { const C = mat(H); for (let n = 0; n < L.length; n++) for (let p = 0; p < H; p++) for (let q = 0; q < H; q++) C[p][q] += means[n][p] * L[n][j][q]; return polar(C); });
  }
  return Rs;
}
// how much of the latents' energy is NOT shared after carrying them (0 = identical latents, 1 = unrelated)
function disagreement(L, Rs, M, H) {
  let num = 0, den = 0;
  for (const ls of L) { const bs = ls.map((a, j) => apply(Rs[j], a)), mean = Array.from({ length: H }, (_, k) => bs.reduce((s, b) => s + b[k], 0) / M); for (const b of bs) for (let k = 0; k < H; k++) num += (b[k] - mean[k]) ** 2; for (const a of ls) for (let k = 0; k < H; k++) den += a[k] ** 2; }
  return num / den;
}
const sharedOf = (ls, Rs, M, H) => { const u = new Array(H).fill(0); ls.forEach((a, j) => { const b = apply(Rs[j], a); for (let k = 0; k < H; k++) u[k] += b[k] / M; }); return u.map((v) => Math.max(0, v)); };
// the shared decoder: a softmax over the H shared (post-ReLU) units, Adagrad per example, on the distillation targets; quantised to an FMT1 head
function fitHead(feats, tg, K, H, seed) {
  const W = new Float64Array(K * H), G = new Float64Array(K * H).fill(1e-8), b = new Float64Array(K), Gb = new Float64Array(K).fill(1e-8), z = new Float64Array(K), p = new Float64Array(K);
  const r = rng(seed), order = Array.from({ length: feats.length }, (_, i) => i);
  for (let ep = 0; ep < HEAD_EPOCHS; ep++) {
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    for (const n of order) {
      const x = feats[n]; let mx = -Infinity;
      for (let k = 0; k < K; k++) { let s = b[k]; for (let q = 0; q < H; q++) s += W[k * H + q] * x[q]; z[k] = s; if (s > mx) mx = s; }
      let tot = 0; for (let k = 0; k < K; k++) { p[k] = Math.exp(z[k] - mx); tot += p[k]; }
      for (let k = 0; k < K; k++) {
        const g = p[k] / tot - tg[n][k];
        for (let q = 0; q < H; q++) { const gg = g * x[q], i = k * H + q; G[i] += gg * gg; W[i] -= (HEAD_LR * gg) / Math.sqrt(G[i]); }
        Gb[k] += g * g; b[k] -= (HEAD_LR * g) / Math.sqrt(Gb[k]);
      }
    }
  }
  return quantize(W, b, K, H);
}
const f32 = (R) => Float32Array.from(R.flat());
const stitchOf = (mode, K, members, faces, Rs, head) => ({ mode, K, D: members[0].D, H: members[0].H, faces, members, rots: Rs.map(f32), head });
const dir = 'out/stitch-controls'; for (const d of ['voteViews', 'identity', 'seeds']) fs.mkdirSync(`${dir}/${d}`, { recursive: true });
fs.mkdirSync('out/femtos', { recursive: true });
const report = {}, taus = {};
for (const lane of lanes) {
  const labels = LANE_LABELS[lane], K = labels.length;
  const train = J(`data/${lane}-train.json`), val = J(`data/${lane}-val.json`), pool = J(`data/${lane}-pool.json`);
  const test = J(lane === 'scaffold' ? 'data/scaffold-test-flat.json' : `data/${lane}-test.json`);
  const T = J(`out/teacher/teacher-${lane}.json`);
  const texts = [...train.map((r) => r.text), ...pool.map((p) => (typeof p === 'string' ? p : p.text))];
  const tg = []; // the SAME distillation targets round 6 fitted its members on
  train.forEach((r, i) => { const h = new Array(K).fill(0); h[labels.indexOf(r.label)] = 1; tg.push(softmax(T.train_logits[i], T_SOFT).map((v, k) => ALPHA * v + (1 - ALPHA) * h[k])); });
  pool.forEach((p, i) => { const lg = p.allow ? T.pool_logits[i].map((v, k) => (p.allow.includes(labels[k]) ? v : -1e9)) : T.pool_logits[i]; tg.push(softmax(lg, T_SOFT)); });
  const r6 = unpack(new Uint8Array(fs.readFileSync(`rounds/r6/out/femtos/${lane}.fmt`)));
  if (!r6 || !r6.views) throw new Error('round 6 router for ' + lane + ' does not unpack');
  const seedsM = unpack(new Uint8Array(fs.readFileSync(`rounds/r6/out/vote/${lane}.fmt`)));
  if (!seedsM || !seedsM.members) throw new Error('round 6 vote for ' + lane + ' does not unpack');
  const arms = { // name -> { members, faces }
    shipped: { members: r6.members, faces: r6.views }, seeds: { members: seedsM.members, faces: seedsM.members.map(() => 0) },
  };
  report[lane] = { arms: {} };
  for (const [name, { members, faces }] of Object.entries(arms)) {
    const M = members.length, H = members[0].H;
    const L = texts.map((tx) => latents(members, faces, tx));
    const Rs = alignRotations(L, M, H), Id = Array.from({ length: M }, () => ident(H));
    const dis = { rotation: +disagreement(L, Rs, M, H).toFixed(4), identity: +disagreement(L, Id, M, H).toFixed(4) };
    const heads = { rotation: fitHead(L.map((ls) => sharedOf(ls, Rs, M, H)), tg, K, H, 41), identity: fitHead(L.map((ls) => sharedOf(ls, Id, M, H)), tg, K, H, 41) };
    const built = { rotation: stitchOf(STITCH_ROTATE, K, members, faces, Rs, heads.rotation), identity: stitchOf(STITCH_ROTATE, K, members, faces, Id, heads.identity),
      voteViews: stitchOf(STITCH_VOTE, K, members, faces, Id, heads.identity) }; // a vote ignores the maps and the head; identity maps + the identity head keep the bytes equal and the model valid
    const out = {};
    for (const [k, model] of Object.entries(built)) {
      const bytes = pack(model); if (!bytes) throw new Error('could not pack ' + lane + '/' + name + '/' + k);
      const back = unpack(bytes); // evaluate what is shipped, not what was fitted
      const v = evalOn(back, val, labels), te = NOTEST ? { acc: NaN } : evalOn(back, test, labels);
      out[k] = { bytes: bytes.length, val: +v.acc.toFixed(4), test: Number.isNaN(te.acc) ? null : +te.acc.toFixed(4) };
      if (name === 'shipped') {
        const file = k === 'rotation' ? `out/femtos/${lane}.fmt` : k === 'identity' ? `${dir}/identity/${lane}.fmt` : `${dir}/voteViews/${lane}.fmt`;
        fs.writeFileSync(file, bytes);
        if (k === 'rotation') taus[lane] = calibrateTau(v.margins);
        if (k === 'identity') out[k].tau = calibrateTau(v.margins);
        if (k === 'voteViews') out[k].tau = calibrateTau(v.margins);
      } else if (k === 'rotation') { fs.writeFileSync(`${dir}/seeds/${lane}.fmt`, bytes); out[k].tau = calibrateTau(v.margins); }
      console.log(lane, name, k, JSON.stringify(out[k]));
    }
    report[lane].arms[name] = { members: M, H, faces, disagreement: dis, ...out };
  }
}
const prior = fs.existsSync('out/stitch-report.json') ? J('out/stitch-report.json') : {};
fs.writeFileSync('out/stitch-report.json', JSON.stringify({ ...prior, ...report }, null, 1));
const priorT = fs.existsSync('out/taus.json') ? J('out/taus.json') : {};
fs.writeFileSync('out/taus.json', JSON.stringify({ ...priorT, ...taus }));
const ctl = {}; for (const lane of lanes) { for (const k of ['identity', 'voteViews']) (ctl[k] ||= {})[lane] = report[lane].arms.shipped[k].tau ?? 0; (ctl.seeds ||= {})[lane] = report[lane].arms.seeds.rotation.tau ?? 0; }
for (const k of Object.keys(ctl)) fs.writeFileSync(`${dir}/${k}-taus.json`, JSON.stringify({ ...(fs.existsSync(`${dir}/${k}-taus.json`) ? J(`${dir}/${k}-taus.json`) : {}), ...ctl[k], config: 0 }));
