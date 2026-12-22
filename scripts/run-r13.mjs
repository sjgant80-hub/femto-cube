// run-r13.mjs — ROUND 13, THE SEALED RUN OF THE CALIBRATED, DENSE FEMTO. After scripts/run.mjs (the femtos alone, the CLOSED swarm of what ships, exactly as in rounds 1-12, C1-C7), this scores the arms of the round on the same 400 fresh decisions with the
// same build path and scorer, closed (vertex 7 unloaded) and open (vertex 7 loaded, int8 ONNX, out/vertex7-answers.json), and the claims of src/claims-r13.mjs on the 240 fresh commit decisions:
//   R10     round 10's shipped commit femto, hand-off by round 10's online entropy coordinator (continuity with every round since 10)
//   R12     round 12's shipped commit femto as it shipped (the prior unmatched), its seam's refusals handed to vertex 7 as it came
//   PRIOR   R12 with the eight class offsets of its targets' prior added to its head, nothing retrained, every decision answered (tools/prior-arm-r13.mjs)
//   DIST    what ships: round 12's topology fitted by the round's recipe with its prior matched (tools/arms-r13.mjs), the seam, the doubt head; its refusals go to vertex 7 WITH ITS OFFSETS (the calibrated teacher)
//   HARD    the same femto on hard labels, every decision answered          UNPACKED  the same trained weights at the finest grid                R10P  round 10's own leaf, the same recipe, offsets, grid and bytes
// and the 2 x 2 that says where the open cube's gain comes from: R12 / DIST  x  vertex 7 as it came / with its offsets. Controls as in rounds 11 and 12: ENT (DIST, seam off, the seam's number of hand-offs chosen by entropy), BES (round 10's coordinator on DIST),
// V7ALL (vertex 7 on everything). Scaffold and config femtos are round 10's, byte for byte, in every arm. Then C1 (src/claims.mjs, unchanged) on the open cube and the femtos alone, C-PRIOR .. C-SHADOW (src/claims-r13.mjs), the soundness sweep of
// the seam (C-ABS) against the independent reference over every record of the fresh and validation repositories, and the frozen round-12 / 11 / 10 checks (secondary, never the design). Writes out/R13.json. It computes numbers; it moves no bar.
// env R13_DRY=1: a PIPELINE CHECK before the seal on round 12's frozen test (already seen, never the design) with round 12's own femtos in the arms' places and round 12's frontier and vertex-7 answers: it writes out/R13-dry.json and never touches the fresh test.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { unpack, predict } from '../src/femto.mjs';
import { inspect8 } from '../src/sedenion.mjs';
import { LANE_LABELS, judge } from '../src/gate.mjs';
import { runBuild, classify, score, expectedArtifacts } from '../src/build.mjs';
import { evaluate } from '../src/claims.mjs';
import { evaluateR13 } from '../src/claims-r13.mjs';
import { shiftLogits, shiftProbs, negate } from '../src/calib.mjs';
import * as light from '../vendor/light/codec.mjs';
import { surprise, stream } from '../src/coordinator.mjs';
import { buildSheet, loadTests } from './sheet.mjs';
import { ref } from '../tools/ref8.mjs';
import { auc } from '../tools/sed-lib.mjs';
import os from 'node:os';
try { os.setPriority(process.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch (e) { /* not allowed here: normal priority */ } // a good neighbour: the laptop is shared, a local model must never wait for this job

const R = (f) => new URL('../' + f, import.meta.url);
const J = (f) => JSON.parse(fs.readFileSync(R(f), 'utf8'));
const sha = (b) => createHash('sha256').update(b).digest('hex');
const DRY = !!process.env.R13_DRY;
if (!DRY) for (const [f, h] of Object.entries(J('data/TEST-HASHES.json'))) if (sha(fs.readFileSync(R(f))) !== h) throw new Error('test set changed since the seal: ' + f);
const lanes = ['commit', 'scaffold', 'config'], CLS = LANE_LABELS.commit;
const tests = DRY ? { commit: J('data/r12-commit-test.json'), scaffold: J('rounds/r12/data/scaffold-test-flat.json'), config: J('rounds/r12/data/config-test.json') } : loadTests(), sheet = buildSheet(tests), taus = J('out/taus.json');
const frontier = DRY ? J('rounds/r12/out/frontier.json') : J('out/frontier.json');
const S13 = J('tools/sealed-r13.json'), D_V7 = S13.offsets.v7, D_FEMTO = S13.offsets.dist;
const V7 = DRY ? { ...J('rounds/r12/out/vertex7-answers.json') } : J('out/vertex7-answers.json'), streams = J('data/commit-streams.json');
if (DRY) { streams.test = streams.r12test; V7['commit-r12test'] = V7['commit-test']; }
const load = (f) => unpack(new Uint8Array(fs.readFileSync(R(f))));
const ARMDIR = 'out/arms13';
const FILES = DRY
  ? { R10: 'rounds/r10/out/femtos/commit.fmt', R12: 'rounds/r12/out/femtos/commit.fmt', PRIOR: ARMDIR + '/PRIOR.fmt', DIST: 'rounds/r12/out/femtos/commit.fmt', HARD: ARMDIR + '/PRIOR.fmt', R10P: 'rounds/r12/out/arms12/R10P.fmt', UNPACKED: ARMDIR + '/PRIOR.fmt' }
  : { R10: 'rounds/r10/out/femtos/commit.fmt', R12: 'rounds/r12/out/femtos/commit.fmt', PRIOR: ARMDIR + '/PRIOR.fmt', DIST: 'out/femtos/commit.fmt', HARD: ARMDIR + '/HARD.fmt', R10P: ARMDIR + '/R10P.fmt', UNPACKED: ARMDIR + '/DIST.unpacked.fmt' };
const PACKED = new Set(['R10P']); // a control stored as a plain round-10 file: its bytes are what LIGHT stores it in (round 10's own shipped file is counted as it ships, 16,867)
const filesBytes = (name, raw) => (PACKED.has(name) ? light.encode(new Uint8Array(raw), null).bytes.length : raw.length);
const SCAFFOLD = 'out/femtos/scaffold.fmt', CONFIG = 'out/femtos/config.fmt';
// vertex 7's answer for a set and an id: a commit answer takes the eight offsets of the calibrated teacher when `cal` is set (tools/sealed-r13.json offsets.v7), the scaffold answer never does
const V7ANS = (set, id, lane, cal) => { const lg = V7[set] && V7[set][id]; if (!lg) return null; const r = shiftLogits(lg, cal && lane === 'commit' ? D_V7 : null); return r === null ? null : { label: LANE_LABELS[lane][r.top], p: r.p, margin: r.margin }; };
// the unlabeled prior of an entropy coordinator: the femto's own mean and spread of entropy over the first 5,000 pool texts (round 10's rule, tools/coordinate-r10.mjs)
const pool = J('data/commit-pool.json').slice(0, S13.poolForPrior).map((x) => x.text), spool = J('data/scaffold-pool.json').slice(0, S13.poolForPrior).map((x) => x.text);
const msd = (xs) => { const v = xs.filter(Number.isFinite), m = v.reduce((a, b) => a + b, 0) / v.length; return { mean: m, sd: Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length), n: S13.n0 }; };
const scaffoldModel = load(SCAFFOLD), priorS = msd(spool.map((t) => surprise(scaffoldModel, t)));
const noSeam = (m) => (m.sed === 1 ? { ...m, seam: 0 } : m); // the same femto with the seam off: it answers every decision (the ENT control, the BES control)

function routesFor(commitModel, mode, scaffoldRoutes) { // commit: 'bes' = round 10's coordinator on the femto's entropy; scaffold: the same coordinator every time
  const out = { commit: {}, scaffold: scaffoldRoutes };
  if (mode === 'bes') {
    const pr = msd(pool.map((t) => surprise(commitModel, t)));
    for (const recs of Object.values(streams.test)) { const hs = recs.map((x) => surprise(commitModel, x.text)), rs = stream(hs, { prior: pr, k: S13.k, W: S13.W }); recs.forEach((x, i) => { if (x.id) out.commit[x.id] = { h: hs[i], route: rs[i].route }; }); }
  }
  return out;
}
const scaffoldRoutes = (() => { const hs = tests.scaffold.map((x) => surprise(scaffoldModel, x.text)), rs = stream(hs, { prior: priorS, k: S13.k, W: S13.W }), o = {}; tests.scaffold.forEach((x, i) => { o[x.id] = { h: hs[i], route: rs[i].route }; }); return o; })();

// one swarm. mode: 'closed' none · 'bes' round 10's coordinator · 'seam' the femto's refusals only · 'all' vertex 7 on every commit + scaffold decision · 'ent' (commit lane) the top-n entropies, n = refs. opt.cal: vertex 7 with its offsets
function swarm(name, commitFile, mode, opt = {}) {
  const files = { commit: commitFile, scaffold: SCAFFOLD, config: CONFIG }, bytes = Object.fromEntries(lanes.map((l) => [l, new Uint8Array(fs.readFileSync(R(files[l])))]));
  const models = Object.fromEntries(lanes.map((l) => [l, unpack(bytes[l])]));
  if (lanes.some((l) => !models[l])) throw new Error('a femto of ' + name + ' does not unpack');
  if (opt.seamOff) models.commit = noSeam(models.commit);
  const rt = mode === 'bes' ? routesFor(models.commit, 'bes', scaffoldRoutes) : { commit: {}, scaffold: scaffoldRoutes };
  let entPick = null;
  if (mode === 'ent') { const hs = tests.commit.map((x) => ({ id: x.id, h: surprise(models.commit, x.text) })).sort((a, b) => (b.h - a.h) || a.id.localeCompare(b.id)); entPick = new Set(hs.slice(0, opt.n).map((x) => x.id)); }
  let correct = 0, strict = 0, calls = 0, decisions = 0, refusals = 0, handedRefusals = 0, refusalWrongGuess = 0;
  const per = { commit: 0, scaffold: 0, config: 0 }, hits = { commit: {}, scaffold: {} }, by = { femto: { n: 0, right: 0 }, vertex7: { n: 0, right: 0 } }, items = [];
  for (const b of sheet) {
    const hand = { commit: [] }, refused = [];
    b.ids.commit.forEach((id, i) => {
      const out = classify('commit', models.commit, b.task.changes[i]), ok = judge('commit', b.task.changes[i], out, taus.commit).verdict === 'ACCEPT';
      refused[i] = out === null && models.commit.sed === 1 && models.commit.seam === 1;
      const go = mode === 'all' || (mode === 'seam' && !ok) || (mode === 'bes' && (!ok || rt.commit[id].route)) || (mode === 'ent' && entPick.has(id)) || (mode === 'closed' && false);
      hand.commit[i] = go ? V7ANS('commit-test', id, 'commit', opt.cal) : undefined;
    });
    { const id = b.ids.scaffold, out = classify('scaffold', models.scaffold, b.task.brief), ok = judge('scaffold', b.task.brief, out, taus.scaffold).verdict === 'ACCEPT';
      if (mode === 'all' || (mode !== 'closed' && (!ok || rt.scaffold[id].route))) hand.scaffold = V7ANS('scaffold-test', id, 'scaffold', false); }
    const r = runBuild(b.task, models, taus, hand), s = score(r.answers, b.truth);
    correct += s.correct; decisions += s.total; if (r.complete && JSON.stringify(r.artifacts) === JSON.stringify(expectedArtifacts(b.truth))) strict++;
    per.commit += s.commit.filter(Boolean).length; per.scaffold += s.scaffold ? 1 : 0; per.config += s.config ? 1 : 0;
    r.steps.forEach((st, i) => { const right = i < 3 ? s.commit[i] : i === 3 ? s.scaffold : s.config; by[st.by].n++; if (right) by[st.by].right++; if (st.by === 'vertex7') calls++; });
    b.ids.commit.forEach((id, i) => { hits.commit[id] = s.commit[i]; if (refused[i]) { refusals++; if (r.steps[i].by === 'vertex7') handedRefusals++; else if (!s.commit[i]) refusalWrongGuess++; } items.push({ id, label: b.truth.types[i], answer: r.answers.types[i], by: r.steps[i].by, refused: refused[i] }); });
    hits.scaffold[b.ids.scaffold] = s.scaffold;
  }
  const cb = filesBytes(opt.arm || '', bytes.commit); // the commit femto's bytes (what the equal-bytes bars compare), then the swarm's
  return { name, mode, correct, decisions, strict, builds: sheet.length, calls, femto: decisions - calls, perLane: per, by, bytes: cb + bytes.scaffold.length + bytes.config.length, commitBytes: cb, refusals, handedRefusals, refusalWrongGuess, hits, items };
}

const res = DRY ? { metrics: { frontier: { correct: 0, total: 400, strict: 0, builds: 80 }, swarm: {} }, verdicts: [] } : J('out/RESULT.json'); // run.mjs: the closed swarm of the shipped femtos (DIST, scaffold, config), C1-C7
const A = {};
A['R10-closed'] = swarm('R10-closed', FILES.R10, 'closed', { arm: 'R10' }); A['R10-open'] = swarm('R10-open', FILES.R10, 'bes', { arm: 'R10', cal: true });
for (const a of ['R12', 'DIST']) { A[a + '-closed'] = swarm(a + '-closed', FILES[a], 'closed', { arm: a }); A[a + '-open-raw'] = swarm(a + '-open-raw', FILES[a], 'seam', { arm: a, cal: false }); A[a + '-open'] = swarm(a + '-open', FILES[a], 'seam', { arm: a, cal: true }); }
for (const a of ['PRIOR', 'HARD', 'R10P', 'UNPACKED']) A[a + '-closed'] = swarm(a + '-closed', FILES[a], 'closed', { arm: a });
if (!DRY && A['DIST-closed'].correct !== res.metrics.swarm.correct) throw new Error('run.mjs and run-r13.mjs disagree on the closed swarm: ' + res.metrics.swarm.correct + ' vs ' + A['DIST-closed'].correct);
const nSeam = A['DIST-open'].items.filter((x) => x.by === 'vertex7').length; // the commit hand-offs of the shipped open cube
A['ENT'] = swarm('ENT', FILES.DIST, 'ent', { seamOff: true, n: nSeam, cal: true });
A['BES'] = swarm('BES', FILES.DIST, 'bes', { seamOff: true, cal: true });
A['V7ALL'] = swarm('V7ALL', FILES.DIST, 'all', { cal: true });
A['V7ALL-raw'] = swarm('V7ALL-raw', FILES.DIST, 'all', { cal: false });

// ---- C1 (unchanged bars) on the open cube and on the femtos alone ----
const F = DRY ? null : res.metrics.frontier, asSwarm = (x) => ({ correct: x.correct, total: x.decisions, strict: x.strict, builds: x.builds });
const frontierRun = (() => { let c = 0, t = 0, st = 0; for (const b of sheet) { const s = score({ types: b.ids.commit.map((id) => frontier.commit[id] ?? null), scaffold: frontier.scaffold[b.ids.scaffold] ?? null, defect: frontier.config[b.ids.config] ?? null }, b.truth); c += s.correct; t += s.total; if (s.strict) st++; } return { correct: c, total: t, strict: st, builds: sheet.length }; })();
const c1open = evaluate({ ...res.metrics, frontier: DRY ? frontierRun : res.metrics.frontier, swarm: asSwarm(A['DIST-open']) }).filter((v) => ['C1', 'C2'].includes(v.id)), c1closed = DRY ? evaluate({ ...res.metrics, frontier: frontierRun, swarm: asSwarm(A['DIST-closed']) }).filter((v) => ['C1', 'C2'].includes(v.id)) : res.verdicts.filter((v) => ['C1', 'C2'].includes(v.id));

// ---- the fresh commit decisions of every femto, every one answered (the forced answer: what the femto would say if it were not allowed to refuse): the records the claims are measured on ----
const sealedItems = (file, set = tests.commit) => { const m = load(file); return set.map((x) => { const o = m.sed === 1 ? inspect8(m, x.text) : null, p = predict(m, [], x.text); const probs = o ? o.probs : p.probs, top = o ? o.top : p.top, h = -probs.reduce((a, q) => a + (q > 0 ? q * Math.log(q) : 0), 0) / Math.log(probs.length); return { id: x.id, repo: x.repo, label: x.label, guess: CLS[top], hit: CLS[top] === x.label, refused: !!(o && o.abstain), share: o ? o.lit2 / (o.lit2 + o.shadow2 + 1e-12) : null, doubt: o && o.doubt !== null ? o.doubt : null, lit2: o ? o.lit2 : null, shadow2: o ? o.shadow2 : null, p: Math.max(...probs), h, probs }; }); };
const G = Object.fromEntries(Object.keys(FILES).map((k) => [k, sealedItems(FILES[k])])), full = G.DIST, right = (items) => items.filter((x) => x.hit).length;
const perClass = (items) => Object.fromEntries(CLS.map((k) => { const xs = items.filter((x) => x.label === k); return [k, { n: xs.length, right: xs.filter((x) => x.hit && !x.refused).length, refused: xs.filter((x) => x.refused).length, wrongAnswered: xs.filter((x) => !x.hit && !x.refused).length, guessRight: xs.filter((x) => x.hit).length }]; }));
const pcAll = Object.fromEntries(Object.keys(G).map((k) => [k, perClass(G[k])])), pcFull = pcAll.DIST;
const refusedShare = full.filter((x) => x.refused).length / full.length;
const aucDoubt = auc(full.map((x) => x.doubt), full.map((x) => !x.hit)), aucShare = auc(full.map((x) => 1 - x.share), full.map((x) => !x.hit)), aucShadow = auc(full.map((x) => x.shadow2), full.map((x) => !x.hit)), aucEntropy = auc(full.map((x) => x.h), full.map((x) => !x.hit)), aucP = auc(full.map((x) => -x.p), full.map((x) => !x.hit));
const guessRight = right(full);
// the doubt against the softmax at the SEAM'S OWN hand-off count: of the n decisions the shipped femto refuses, how many right answers are kept when the same number is handed over by (a) the seam, (b) the doubt, (c) the entropy of the answer, (d) the lowest top probability
const nRef = full.filter((x) => x.refused).length, keep = (order) => { const out = new Set(order.slice(0, nRef).map((x) => x.id)); const kept = full.filter((x) => !out.has(x.id)); return { handed: nRef, answered: kept.length, answeredRight: kept.filter((x) => x.hit).length, accAnswered: +(kept.filter((x) => x.hit).length / kept.length).toFixed(4) }; };
const bySeam = [...full].sort((a, b) => (b.refused - a.refused) || (a.share - b.share) || a.id.localeCompare(b.id)), byDoubt = [...full].sort((a, b) => (b.doubt - a.doubt) || a.id.localeCompare(b.id)), byEntropy = [...full].sort((a, b) => (b.h - a.h) || a.id.localeCompare(b.id)), byTopP = [...full].sort((a, b) => (a.p - b.p) || a.id.localeCompare(b.id));
const atCount = { seam: keep(bySeam), doubt: keep(byDoubt), entropy: keep(byEntropy), topP: keep(byTopP) };

// ---- C-TEACHER: vertex 7 on the 240 fresh commit decisions, as it came and with its eight offsets ----
const v7right = (cal) => tests.commit.filter((x) => { const a = V7ANS('commit-test', x.id, 'commit', cal); return a && a.label === x.label; }).length;
const teacher = { raw: v7right(false), withOffsets: v7right(true), n: tests.commit.length, perClassRaw: Object.fromEntries(CLS.map((k) => [k, tests.commit.filter((x) => x.label === k && V7ANS('commit-test', x.id, 'commit', false).label === k).length])), perClassWithOffsets: Object.fromEntries(CLS.map((k) => [k, tests.commit.filter((x) => x.label === k && V7ANS('commit-test', x.id, 'commit', true).label === k).length])) };

// ---- C-MIX: the class-mix presets on the natural-mix set of fresh commits (up to 25 of each fresh repository, at its own class mix): balanced = the femto as it ships, as trained = its offsets taken back out ----
const nat = J('data/commit-test-nat.json'), natModel = load(FILES.DIST);
const natRows = nat.map((x) => { const o = inspect8(natModel, x.text); return { y: CLS.indexOf(x.label), bal: o.top, asTrained: shiftProbs(o.probs, negate(D_FEMTO)).top }; });
const mixOf = (key) => { const hit = new Array(8).fill(0), n = new Array(8).fill(0); let all = 0; for (const r of natRows) { n[r.y]++; if (r[key] === r.y) { hit[r.y]++; all++; } } const seen = n.filter((v) => v > 0).length; return { acc: all / natRows.length, macro: hit.reduce((a, h, k) => a + (n[k] ? h / n[k] : 0), 0) / seen, perClass: Object.fromEntries(CLS.map((k, i) => [k, n[i] ? +(hit[i] / n[i]).toFixed(3) : null])) }; };
const mix = { n: natRows.length, balanced: mixOf('bal'), asTrained: mixOf('asTrained'), classes: Object.fromEntries(CLS.map((k) => [k, nat.filter((x) => x.label === k).length])) };

// ---- C-ABS: the soundness sweep. Every record of the fresh test repositories and of the validation repositories (none was in the femto's training) against the independent reference ----
function sweep() {
  const m = load(FILES.DIST); let n = 0, violations = 0, refused = 0, doubtOff = 0; const bad = []; // doubtOff: records on which the kernel's doubt differs from the reference's by more than 1e-9 (reported, not part of C-ABS)
  for (const kind of ['test', 'val']) for (const recs of Object.values(streams[kind])) for (const x of recs) {
    const o = inspect8(m, x.text), e = ref(m, x.text), p = predict(m, [], x.text);
    n++; if (o.abstain) refused++;
    if (!(Math.abs(o.doubt - e.doubt) <= 1e-9 * (1 + Math.abs(e.doubt)))) doubtOff++;
    const same = o.abstain === e.abstain && o.top === e.top && JSON.stringify(o.X) === JSON.stringify(e.X) && o.y2 === e.y2, door = (p === null) === o.abstain;
    if (!same || !door) { violations++; if (bad.length < 5) bad.push({ id: x.id, abstain: o.abstain, ref: e.abstain, door }); }
  }
  return { inputs: n, refused, violations, doubtOff, bad };
}
const sw = sweep();
const open = A['DIST-open'], abs = { inputs: sw.inputs, violations: sw.violations, refusals: open.refusals, handed: open.handedRefusals, scoredWrong: open.refusalWrongGuess };

const bytesOfArm = (k) => filesBytes(k, fs.readFileSync(R(FILES[k]))), arm = (k) => ({ correct: right(G[k]), bytes: bytesOfArm(k) }); // forced commit answers of the 240, the commit femto's bytes
const verdicts = evaluateR13({
  prior: { arm: arm('PRIOR'), ref: arm('R12') }, distill: { arm: arm('DIST'), ref: arm('HARD') }, grid: { packed: arm('DIST'), unpacked: arm('UNPACKED') },
  read: { perf: { n: pcFull.perf.n, right: pcFull.perf.guessRight }, refactor: { n: pcFull.refactor.n, right: pcFull.refactor.guessRight } },
  teacher: { withOffsets: { correct: teacher.withOffsets }, raw: { correct: teacher.raw } }, mix, abs, shadow: { doubt: aucDoubt, topP: aucP, entropy: aucEntropy },
});

// ---- paired comparisons: exact two-sided sign tests. Forced commit answers (the 240), and whole-sheet swarms (commit + scaffold decisions) ----
function signP(a, b) { const n = a + b, k = Math.min(a, b); if (n === 0) return 1; let c = 1, lo = 0; for (let i = 0; i <= k; i++) { lo += c; c = (c * (n - i)) / (i + 1); } return Math.min(1, (2 * lo) / 2 ** n); }
const pairG = (x, y) => { let a = 0, b = 0; G[x].forEach((it, i) => { if (it.hit && !G[y][i].hit) a++; if (!it.hit && G[y][i].hit) b++; }); return { delta: right(G[x]) - right(G[y]), xOnly: a, yOnly: b, p: +signP(a, b).toFixed(4) }; };
const pair = (x, y) => { let a = 0, b = 0; for (const l of ['commit', 'scaffold']) for (const id of Object.keys(A[x].hits[l])) { const hx = A[x].hits[l][id], hy = A[y].hits[l][id]; if (hx && !hy) a++; if (!hx && hy) b++; } return { delta: A[x].correct - A[y].correct, xOnly: a, yOnly: b, p: +signP(a, b).toFixed(4) }; };
const PAIRS_G = [['PRIOR', 'R12', 'matching the class prior: round 12\'s femto with its offsets, nothing retrained, every decision answered'], ['DIST', 'HARD', 'distilling from vertex 7 once the prior is matched, same femto, same bytes'], ['DIST', 'UNPACKED', 'the grid: the same weights stored on the grid against the finest grid'], ['DIST', 'R10P', 'the sedenion topology against round 10\'s leaf at the same recipe, offsets, grid and bytes'], ['DIST', 'R12', 'round 13\'s femto against round 12\'s as shipped'], ['DIST', 'R10', 'round 13\'s femto against round 10\'s as shipped'], ['R10P', 'R10', 'round 10\'s own leaf, packed and calibrated, against round 10 as shipped']];
const PAIRS = [['DIST-open', 'R12-open-raw', 'the product, round 13 against round 12 as shipped: the open cube (femto and vertex 7 both calibrated against both as they came)'], ['DIST-open', 'DIST-open-raw', 'the calibrated teacher alone: the same femto, vertex 7 with its offsets against as it came, open cube'], ['R12-open', 'R12-open-raw', 'the calibrated teacher alone, round 12\'s femto, open cube'], ['DIST-open-raw', 'R12-open-raw', 'the calibrated femto alone, vertex 7 as it came, open cube'], ['DIST-open', 'ENT', 'the seam\'s refusals against the same number of hand-offs chosen by entropy, same femto'], ['DIST-open', 'BES', 'the seam against round 10\'s online coordinator on the same femto'], ['V7ALL', 'DIST-open', 'vertex 7 on everything against the open cube (what the femtos cost)'], ['DIST-open', 'R10-open', 'the open cube against round 10\'s']];
const pairsG = PAIRS_G.map(([x, y, what]) => ({ x, y, what, ...pairG(x, y) })), pairs = PAIRS.map(([x, y, what]) => ({ x, y, what, ...pair(x, y) }));

// ---- the FROZEN checks (secondary, never the design): rounds 12, 11 and 10's 400 decisions byte for byte, against their own frontier answers ----
function frozen(items, v7set, frontierFile, scaffoldFile, configFile, streamsOf) {
  const t = { commit: items, scaffold: J(scaffoldFile), config: J(configFile) }, sh = buildSheet(t), fr = J(frontierFile), out = {};
  for (const [arm, file, mode, cal] of [['R10', FILES.R10, 'bes', true], ['R12', FILES.R12, 'seam', false], ['DIST', FILES.DIST, 'seam', true]]) for (const open of [false, true]) {
    const models = Object.fromEntries(lanes.map((l) => [l, load(l === 'commit' ? file : l === 'scaffold' ? SCAFFOLD : CONFIG)]));
    const byRepo = {}; for (const x of items) (byRepo[x.repo] ||= []).push(x);
    const pr = msd(pool.map((x) => surprise(models.commit, x)));
    const rc = {}; if (mode === 'bes') for (const xs of Object.values(streamsOf || byRepo)) { const rs = stream(xs.map((x) => surprise(models.commit, x.text)), { prior: pr, k: S13.k, W: S13.W }); xs.forEach((x, i) => { rc[x.id] = rs[i].route; }); }
    let correct = 0, fc = 0, calls = 0;
    for (const b of sh) {
      const hand = { commit: b.ids.commit.map((id, i) => { const o = classify('commit', models.commit, b.task.changes[i]), ok = judge('commit', b.task.changes[i], o, taus.commit).verdict === 'ACCEPT'; return open && (!ok || (mode === 'bes' && rc[id])) ? (calls++, V7ANS(v7set, id, 'commit', cal)) : undefined; }) };
      correct += score(runBuild(b.task, models, taus, hand).answers, b.truth).correct;
      fc += score({ types: b.ids.commit.map((id) => fr.commit[id] ?? null), scaffold: fr.scaffold[b.ids.scaffold] ?? null, defect: fr.config[b.ids.config] ?? null }, b.truth).correct;
    }
    out[arm + (open ? '-open (commit lane only)' : '-closed')] = { correct, frontier: fc, ratio: +(correct / fc).toFixed(4), calls };
  }
  return out;
}
const frozenR12 = frozen(J('data/r12-commit-test.json'), 'commit-r12test', 'rounds/r12/out/frontier.json', 'rounds/r12/data/scaffold-test-flat.json', 'rounds/r12/data/config-test.json', streams.r12test);
const frozenR11 = frozen(J('data/r11-commit-test.json'), 'commit-r11test', 'rounds/r11/out/frontier.json', 'rounds/r11/data/scaffold-test-flat.json', 'rounds/r11/data/config-test.json', streams.r11test);
const frozenR10 = frozen(J('data/r10-commit-test.json'), 'commit-r10test', 'rounds/r10/out/frontier.json', 'rounds/r10/data/scaffold-test-flat.json', 'rounds/r10/data/config-test.json', streams.r10test);
// the forced commit answers of every femto on each frozen test too (the calibration's effect on sets it was not tuned on)
const frozenGuess = Object.fromEntries([['r12', 'data/r12-commit-test.json'], ['r11', 'data/r11-commit-test.json'], ['r10', 'data/r10-commit-test.json']].map(([k, f]) => [k, Object.fromEntries(['R12', 'PRIOR', 'DIST', 'HARD', 'R10P'].map((a) => [a, right(sealedItems(FILES[a], J(f)))]))]));

// ---- per test repository, the commit lane: round 12's femto, round 13's femto alone, the open cube, the frontier ----
const perRepo = {};
for (const x of tests.commit) { const p = (perRepo[x.repo] ||= { n: 0, r12: 0, closed: 0, open: 0, frontier: 0, refused: 0, guess: 0 }); p.n++; if (A['R12-closed'].hits.commit[x.id]) p.r12++; if (A['DIST-closed'].hits.commit[x.id]) p.closed++; if (A['DIST-open'].hits.commit[x.id]) p.open++; if (frontier.commit && frontier.commit[x.id] === x.label) p.frontier++; const it = full.find((y) => y.id === x.id); if (it.refused) p.refused++; if (it.hit) p.guess++; }

const lane = (x) => ({ correct: x.correct, perLane: x.perLane, calls: x.calls, femto: x.femto, strict: x.strict, by: x.by, bytes: x.bytes, commitBytes: x.commitBytes, refusals: x.refusals, handedRefusals: x.handedRefusals });
const slim = (items) => items.map(({ probs, ...r }) => r);
const out = { coordinator: { k: S13.k, W: S13.W, prior: { scaffold: priorS } }, routes: { scaffold: scaffoldRoutes }, at: new Date().toISOString(), dry: DRY, seal: DRY ? null : J('SEAL.json').at, sealed: S13, frontier: DRY ? frontierRun : F, c1: { open: c1open, closed: c1closed }, verdicts, abs, cause: { perf: pcFull.perf, refactor: pcFull.refactor, refusedShare }, sweep: sw,
  seam: { refusedShare: +refusedShare.toFixed(4), aucDoubt: +aucDoubt.toFixed(4), aucShare: +aucShare.toFixed(4), aucShadow: +aucShadow.toFixed(4), aucEntropy: +aucEntropy.toFixed(4), aucTopP: +aucP.toFixed(4), guessRight, atHandoffCount: atCount },
  forced: Object.fromEntries(Object.keys(G).map((k) => [k, { correct: right(G[k]), bytes: bytesOfArm(k), perClass: pcAll[k] }])), teacher, mix, arms: Object.fromEntries(Object.entries(A).map(([k, v]) => [k, lane(v)])), pairs, pairsG, perRepo, frozenR12, frozenR11, frozenR10, frozenGuess, items: { DIST: slim(full), R12: slim(G.R12), open: A['DIST-open'].items } };
fs.writeFileSync(R(DRY ? 'out/R13-dry.json' : 'out/R13.json'), JSON.stringify(out, null, 1));
for (const v of [...c1open.map((x) => ({ ...x, id: x.id + ' (open)' })), ...c1closed.map((x) => ({ ...x, id: x.id + ' (femtos alone)' })), ...verdicts]) console.log(v.pass ? 'PASS' : 'FAIL', v.id, Number.isFinite(v.value) ? +v.value.toFixed(4) : v.value, 'bar', v.bar);
console.log(JSON.stringify(Object.fromEntries(Object.entries(A).map(([k, v]) => [k, [v.correct, v.perLane, v.calls]]))));
console.log('forced', JSON.stringify(Object.fromEntries(Object.keys(G).map((k) => [k, right(G[k])]))), 'teacher', JSON.stringify({ raw: teacher.raw, withOffsets: teacher.withOffsets }), 'mix', JSON.stringify({ bal: [mix.balanced.acc, mix.balanced.macro], asTrained: [mix.asTrained.acc, mix.asTrained.macro] }));
console.log(JSON.stringify(pairsG.map((p) => [p.x, p.y, p.delta, p.p])), JSON.stringify(pairs.map((p) => [p.x, p.y, p.delta, p.p])), JSON.stringify({ r12: frozenR12, r11: frozenR11, r10: frozenR10, guess: frozenGuess }), JSON.stringify(out.seam), JSON.stringify(sw));
