// run-r12.mjs — ROUND 12, THE SEALED RUN OF THE BYTE-CHEAP SEDENION LEAF. After scripts/run.mjs (the femtos alone, the CLOSED swarm, exactly as in rounds 1-11, C1-C7), this scores every ARM of the attribution ladder on the same 400 fresh
// decisions with the same build path and scorer, closed (vertex 7 unloaded) and open (vertex 7 loaded, int8 ONNX, out/vertex7-answers.json):
//   R10   round 10's shipped commit femto (rounds/r10/out/femtos/commit.fmt, 16,867 bytes), hand-off by round 10's online entropy coordinator
//   R10P  CONTROL: round 10's own leaf (an 8-dimensional state, no zero-divisor, no seam), the same grid and the same LIGHT coding, as many buckets as fit the same bytes: what the packing alone is worth to round 10's femto
//   + SED the byte-cheap sedenion leaf, every decision answered (coordinator)      + ABS the seam (refusals go to vertex 7), the doubt head      + FOLD the vertex-is-a-cube golden fold      + FULL the diff-shape views = what ships (out/femtos/commit.fmt)
// and the controls that say what the seam is worth: ENT (the FULL femto, seam off, the SAME NUMBER of hand-offs chosen by entropy), BES (the FULL femto under round 10's coordinator), V7ALL (vertex 7 on every commit and scaffold decision).
// Scaffold and config femtos are round 10's, byte for byte, in every arm. Then C1 (src/claims.mjs, unchanged) on the open cube and the femtos alone, C-SED .. C-LEAF (src/claims-r12.mjs), the soundness sweep of the seam (C-ABS) against the
// independent reference over every record of the fresh and validation repositories, the doubt against the softmax's own top probability and entropy (C-SHADOW) and at the seam's own hand-off count, and the frozen round-11 / round-10
// checks (secondary, never the design). Writes out/R12.json. It computes numbers; it moves no bar.
// env R12_DRY=1: a PIPELINE CHECK before the seal on round 11's frozen test (already seen, never the design) with the pre-seal hard-label development femtos (out/arms12-hard) and round 11's frontier and vertex-7 answers: it writes
// out/R12-dry.json and never touches the fresh test.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { unpack, predict } from '../src/femto.mjs';
import { inspect8 } from '../src/sedenion.mjs';
import { LANE_LABELS, judge } from '../src/gate.mjs';
import { runBuild, classify, score, expectedArtifacts } from '../src/build.mjs';
import { evaluate } from '../src/claims.mjs';
import { evaluateR12 } from '../src/claims-r12.mjs';
import * as light from '../vendor/light/codec.mjs';
import { surprise, stream } from '../src/coordinator.mjs';
import { buildSheet, loadTests } from './sheet.mjs';
import { ref } from '../tools/ref8.mjs';
import { auc } from '../tools/sed-lib.mjs';

const R = (f) => new URL('../' + f, import.meta.url);
const J = (f) => JSON.parse(fs.readFileSync(R(f), 'utf8'));
const sha = (b) => createHash('sha256').update(b).digest('hex');
const DRY = !!process.env.R12_DRY;
if (!DRY) for (const [f, h] of Object.entries(J('data/TEST-HASHES.json'))) if (sha(fs.readFileSync(R(f))) !== h) throw new Error('test set changed since the seal: ' + f);
const lanes = ['commit', 'scaffold', 'config'], CLS = LANE_LABELS.commit;
const tests = DRY ? { commit: J('data/r11-commit-test.json'), scaffold: J('rounds/r11/data/scaffold-test-flat.json'), config: J('rounds/r11/data/config-test.json') } : loadTests(), sheet = buildSheet(tests), taus = J('out/taus.json');
const frontier = DRY ? J('rounds/r11/out/frontier.json') : J('out/frontier.json');
const S12 = J('tools/sealed-r12.json'), V7 = DRY ? { ...J('rounds/r11/out/vertex7-answers.json'), 'commit-test': J('rounds/r11/out/vertex7-answers.json')['commit-test'], 'scaffold-test': J('rounds/r11/out/vertex7-answers.json')['scaffold-test'], 'commit-r11test': J('rounds/r11/out/vertex7-answers.json')['commit-test'] } : J('out/vertex7-answers.json'), streams = J('data/commit-streams.json');
if (DRY) streams.test = streams.r11test;
const soft = (z) => { const m = Math.max(...z), e = z.map((v) => Math.exp(v - m)), t = e.reduce((a, b) => a + b, 0); return e.map((v) => v / t); };
const load = (f) => unpack(new Uint8Array(fs.readFileSync(R(f))));
const ARMDIR = DRY ? 'out/arms12-hard' : 'out/arms12';
const FILES = { R10: 'rounds/r10/out/femtos/commit.fmt', R10P: ARMDIR + '/R10P.fmt', SED: ARMDIR + '/SED.fmt', ABS: ARMDIR + '/ABS.fmt', FOLD: ARMDIR + '/FOLD.fmt', FULL: DRY ? ARMDIR + '/FULL.fmt' : 'out/femtos/commit.fmt' };
const PACKED = new Set(['R10P']); // a control stored as a plain round-10 file: its bytes are what LIGHT stores it in (round 10's own shipped file is counted as it ships, 16,867)
const filesBytes = (name, raw) => (PACKED.has(name) ? light.encode(new Uint8Array(raw), null).bytes.length : raw.length);
const SCAFFOLD = 'out/femtos/scaffold.fmt', CONFIG = 'out/femtos/config.fmt';
const V7ANS = (set, id, lane) => { const lg = V7[set] && V7[set][id]; if (!lg) return null; const p = soft(lg), top = p.indexOf(Math.max(...p)), second = Math.max(...p.filter((_, k) => k !== top)); return { label: LANE_LABELS[lane][top], p: p[top], margin: p[top] - second }; };
// the unlabeled prior of an entropy coordinator: the femto's own mean and spread of entropy over the first 5,000 pool texts (round 10's rule, tools/coordinate-r10.mjs)
const pool = J('data/commit-pool.json').slice(0, S12.poolForPrior).map((x) => x.text), spool = J('data/scaffold-pool.json').slice(0, S12.poolForPrior).map((x) => x.text);
const msd = (xs) => { const v = xs.filter(Number.isFinite), m = v.reduce((a, b) => a + b, 0) / v.length; return { mean: m, sd: Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length), n: S12.n0 }; };
const scaffoldModel = load(SCAFFOLD), priorS = msd(spool.map((t) => surprise(scaffoldModel, t)));
const noSeam = (m) => (m.sed === 1 ? { ...m, seam: 0 } : m); // the same femto with the seam off: it answers every decision (the ENT control, the BES control)

function routesFor(commitModel, mode, scaffoldRoutes) { // commit: 'bes' = round 10's coordinator on the femto's entropy; scaffold: the same coordinator every time
  const out = { commit: {}, scaffold: scaffoldRoutes };
  if (mode === 'bes') {
    const pr = msd(pool.map((t) => surprise(commitModel, t)));
    for (const recs of Object.values(streams.test)) { const hs = recs.map((x) => surprise(commitModel, x.text)), rs = stream(hs, { prior: pr, k: S12.k, W: S12.W }); recs.forEach((x, i) => { if (x.id) out.commit[x.id] = { h: hs[i], route: rs[i].route }; }); }
  }
  return out;
}
const scaffoldRoutes = (() => { const hs = tests.scaffold.map((x) => surprise(scaffoldModel, x.text)), rs = stream(hs, { prior: priorS, k: S12.k, W: S12.W }), o = {}; tests.scaffold.forEach((x, i) => { o[x.id] = { h: hs[i], route: rs[i].route }; }); return o; })();

// one swarm. mode: 'closed' none · 'bes' round 10's coordinator · 'seam' the femto's refusals only · 'all' vertex 7 on every commit + scaffold decision · 'ent' (commit lane) the top-n entropies, n = refs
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
      hand.commit[i] = go ? V7ANS('commit-test', id, 'commit') : undefined;
    });
    { const id = b.ids.scaffold, out = classify('scaffold', models.scaffold, b.task.brief), ok = judge('scaffold', b.task.brief, out, taus.scaffold).verdict === 'ACCEPT';
      if (mode === 'all' || (mode !== 'closed' && (!ok || rt.scaffold[id].route))) hand.scaffold = V7ANS('scaffold-test', id, 'scaffold'); }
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

const res = DRY ? { metrics: { frontier: { correct: 0, total: 400, strict: 0, builds: 80 }, swarm: {} }, verdicts: [] } : J('out/RESULT.json'); // run.mjs: the closed swarm of the shipped femtos (FULL, scaffold, config), C1-C7
const A = {};
for (const a of ['R10', 'R10P', 'SED']) { A[a + '-closed'] = swarm(a + '-closed', FILES[a], 'closed', { arm: a }); A[a + '-open'] = swarm(a + '-open', FILES[a], 'bes', { arm: a }); } // no seam: the coordinator hands over
for (const a of ['ABS', 'FOLD', 'FULL']) { A[a + '-closed'] = swarm(a + '-closed', FILES[a], 'closed', { arm: a }); A[a + '-open'] = swarm(a + '-open', FILES[a], 'seam', { arm: a }); }
if (!DRY && A['FULL-closed'].correct !== res.metrics.swarm.correct) throw new Error('run.mjs and run-r12.mjs disagree on the closed swarm: ' + res.metrics.swarm.correct + ' vs ' + A['FULL-closed'].correct);
const nSeam = A['FULL-open'].items.filter((x) => x.by === 'vertex7').length; // the commit hand-offs of the shipped open cube
A['ENT'] = swarm('ENT', FILES.FULL, 'ent', { seamOff: true, n: nSeam });
A['BES'] = swarm('BES', FILES.FULL, 'bes', { seamOff: true });
A['V7ALL'] = swarm('V7ALL', FILES.FULL, 'all');
A['R10-seamless-ent'] = swarm('R10-ENT', FILES.R10, 'ent', { n: nSeam }); // round 10's femto given the same number of hand-offs, by entropy: what its own coordinator is worth at the seam's budget

// ---- C1 (unchanged bars) on the open cube and on the femtos alone ----
const F = DRY ? null : res.metrics.frontier, asSwarm = (x) => ({ correct: x.correct, total: x.decisions, strict: x.strict, builds: x.builds });
const frontierRun = (() => { let c = 0, t = 0, st = 0; for (const b of sheet) { const s = score({ types: b.ids.commit.map((id) => frontier.commit[id] ?? null), scaffold: frontier.scaffold[b.ids.scaffold] ?? null, defect: frontier.config[b.ids.config] ?? null }, b.truth); c += s.correct; t += s.total; if (s.strict) st++; } return { correct: c, total: t, strict: st, builds: sheet.length }; })();
const c1open = evaluate({ ...res.metrics, frontier: DRY ? frontierRun : res.metrics.frontier, swarm: asSwarm(A['FULL-open']) }).filter((v) => ['C1', 'C2'].includes(v.id)), c1closed = DRY ? evaluate({ ...res.metrics, frontier: frontierRun, swarm: asSwarm(A['FULL-closed']) }).filter((v) => ['C1', 'C2'].includes(v.id)) : res.verdicts.filter((v) => ['C1', 'C2'].includes(v.id));

// ---- the fresh commit decisions of every femto: the records the claims are measured on ----
const sealedItems = (file) => { const m = load(file); return tests.commit.map((x) => { const o = m.sed === 1 ? inspect8(m, x.text) : null, p = predict(m, [], x.text); const probs = o ? o.probs : p.probs, top = o ? o.top : p.top, h = -probs.reduce((a, q) => a + (q > 0 ? q * Math.log(q) : 0), 0) / Math.log(probs.length); return { id: x.id, repo: x.repo, label: x.label, guess: CLS[top], hit: CLS[top] === x.label, refused: !!(o && o.abstain), share: o ? o.lit2 / (o.lit2 + o.shadow2 + 1e-12) : null, doubt: o && o.doubt !== null ? o.doubt : null, lit2: o ? o.lit2 : null, shadow2: o ? o.shadow2 : null, p: Math.max(...probs), h }; }); };
const full = sealedItems(FILES.FULL), r10 = sealedItems(FILES.R10);
const perClass = (items) => Object.fromEntries(CLS.map((k) => { const xs = items.filter((x) => x.label === k); return [k, { n: xs.length, right: xs.filter((x) => x.hit && !x.refused).length, refused: xs.filter((x) => x.refused).length, wrongAnswered: xs.filter((x) => !x.hit && !x.refused).length, guessRight: xs.filter((x) => x.hit).length }]; }));
const pcFull = perClass(full), pcR10 = perClass(r10);
const refusedShare = full.filter((x) => x.refused).length / full.length;
const aucDoubt = auc(full.map((x) => x.doubt), full.map((x) => !x.hit)), aucShare = auc(full.map((x) => 1 - x.share), full.map((x) => !x.hit)), aucShadow = auc(full.map((x) => x.shadow2), full.map((x) => !x.hit)), aucEntropy = auc(full.map((x) => x.h), full.map((x) => !x.hit)), aucP = auc(full.map((x) => -x.p), full.map((x) => !x.hit));
// the same decisions right by the answer alone: the refusal's own guess included (what the seam gives up)
const guessRight = full.filter((x) => x.hit).length;

// ---- the doubt against the softmax at the SEAM'S OWN hand-off count: of the n decisions the shipped femto refuses, how many right answers are kept when the same number is handed over by (a) the seam, (b) the doubt, (c) the entropy of the answer, (d) the lowest top probability ----
const nRef = full.filter((x) => x.refused).length, keep = (order) => { const out = new Set(order.slice(0, nRef).map((x) => x.id)); const kept = full.filter((x) => !out.has(x.id)); return { handed: nRef, answered: kept.length, answeredRight: kept.filter((x) => x.hit).length, accAnswered: +(kept.filter((x) => x.hit).length / kept.length).toFixed(4) }; };
const bySeam = [...full].sort((a, b) => (b.refused - a.refused) || (a.share - b.share) || a.id.localeCompare(b.id)), byDoubt = [...full].sort((a, b) => (b.doubt - a.doubt) || a.id.localeCompare(b.id)), byEntropy = [...full].sort((a, b) => (b.h - a.h) || a.id.localeCompare(b.id)), byTopP = [...full].sort((a, b) => (a.p - b.p) || a.id.localeCompare(b.id));
const atCount = { seam: keep(bySeam), doubt: keep(byDoubt), entropy: keep(byEntropy), topP: keep(byTopP) };

// ---- C-ABS: the soundness sweep. Every record of the fresh test repositories and of the validation repositories (none was in the femto's training) against the independent reference ----
function sweep() {
  const m = load(FILES.FULL); let n = 0, violations = 0, refused = 0, doubtOff = 0; const bad = []; // doubtOff: records on which the kernel's doubt differs from the reference's by more than 1e-9 (reported, not part of C-ABS)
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
const open = A['FULL-open'], abs = { inputs: sw.inputs, violations: sw.violations, refusals: open.refusals, handed: open.handedRefusals, scoredWrong: open.refusalWrongGuess };

const arm = (k) => ({ correct: A[k].correct, bytes: A[k].commitBytes }); // the equal-bytes bars compare the COMMIT femtos' bytes (scaffold and config are round 10's, byte for byte, in every arm)
const leavesOf = (m) => m.nodes.flatMap((v) => (v.nodes === undefined ? [v] : v.nodes)), bucketsOf = (m) => leavesOf(m).reduce((a, l) => a + l.D, 0);
const cause = { perf: { n: pcFull.perf.n, right: pcFull.perf.right, refused: pcFull.perf.refused }, refactor: { n: pcFull.refactor.n, right: pcFull.refactor.right, refused: pcFull.refactor.refused }, refusedShare };
const verdicts = evaluateR12({ sed: { arm: arm('SED-closed'), ref: arm('R10-closed') }, abs, cause, shadow: { doubt: aucDoubt, topP: aucP, entropy: aucEntropy }, fold: { arm: arm('FOLD-closed'), ref: arm('ABS-closed') }, leaf: { bytes: A['FULL-closed'].commitBytes, buckets: bucketsOf(load(FILES.FULL)) } });

// ---- paired comparisons over the commit + scaffold decisions: right in X and wrong in Y, and the reverse; exact two-sided sign test ----
function signP(a, b) { const n = a + b, k = Math.min(a, b); if (n === 0) return 1; let c = 1, lo = 0; for (let i = 0; i <= k; i++) { lo += c; c = (c * (n - i)) / (i + 1); } return Math.min(1, (2 * lo) / 2 ** n); }
const pair = (x, y) => { let a = 0, b = 0; for (const l of ['commit', 'scaffold']) for (const id of Object.keys(A[x].hits[l])) { const hx = A[x].hits[l][id], hy = A[y].hits[l][id]; if (hx && !hy) a++; if (!hx && hy) b++; } return { delta: A[x].correct - A[y].correct, xOnly: a, yOnly: b, p: +signP(a, b).toFixed(4) }; };
const PAIRS = [['R10P-closed', 'R10-closed', 'what the packing alone is worth to round 10\'s femto: the same leaf, a grid and LIGHT, as many buckets as the same bytes hold, femtos alone'], ['SED-closed', 'R10P-closed', 'the sedenion leaf against round 10\'s leaf at the same packing and the same bytes, femtos alone (what the algebra\'s 16 dimensions add once the packing is the same)'], ['SED-closed', 'R10-closed', 'the byte-cheap sedenion leaf (+SED) against round 10\'s femto as shipped, femtos alone (C-SED)'], ['ABS-closed', 'SED-closed', 'the seam trained and refusing (+ABS) against the state alone, femtos alone (a refusal is an unanswered decision)'], ['FOLD-closed', 'ABS-closed', 'the golden fold (+FOLD) against the flat cube (+ABS), femtos alone (C-FOLD)'], ['FULL-closed', 'FOLD-closed', 'the diff-shape views (FULL) against +FOLD, femtos alone'], ['FULL-closed', 'R10-closed', 'the whole fusion against round 10, femtos alone'],
  ['ABS-open', 'SED-open', 'the seam against the coordinator, same femto family, open cube'], ['FOLD-open', 'ABS-open', 'the golden fold, open cube'], ['FULL-open', 'FOLD-open', 'the diff-shape views, open cube'], ['FULL-open', 'R10-open', 'the whole fusion against round 10, open cube'], ['SED-open', 'R10-open', 'the byte-cheap sedenion leaf, open cube (both under the coordinator)'], ['SED-open', 'R10P-open', 'the sedenion leaf against round 10\'s leaf at the same packing, open cube'],
  ['FULL-open', 'ENT', 'the seam\'s refusals against the same number of hand-offs chosen by entropy, same femto (what the algebra\'s refusal is worth)'], ['FULL-open', 'BES', 'the seam against round 10\'s online coordinator on the same femto'], ['V7ALL', 'FULL-open', 'vertex 7 on everything against the open cube (what the femtos cost)'], ['FULL-open', 'R10-seamless-ent', 'the fusion open cube against round 10\'s femto given the same number of hand-offs by entropy']];
const pairs = PAIRS.map(([x, y, what]) => ({ x, y, what, ...pair(x, y) }));

// ---- the FROZEN checks (secondary, never the design): round 10's, 9's and 8's 400 / 323 decisions byte for byte, against their own frontier answers ----
function frozen(_dir, items, _set, v7set, frontierFile, scaffoldFile, configFile, streamsOf) {
  const t = { commit: items, scaffold: J(scaffoldFile), config: J(configFile) }, sh = buildSheet(t), fr = J(frontierFile), out = {};
  for (const [arm, file, mode] of [['R10', FILES.R10, 'bes'], ['FULL', FILES.FULL, 'seam']]) for (const open of [false, true]) {
    const models = Object.fromEntries(lanes.map((l) => [l, load(l === 'commit' ? file : l === 'scaffold' ? SCAFFOLD : CONFIG)]));
    const byRepo = {}; for (const x of items) (byRepo[x.repo] ||= []).push(x);
    const pr = msd(pool.map((x) => surprise(models.commit, x)));
    const rc = {}; if (mode === 'bes') for (const xs of Object.values(streamsOf || byRepo)) { const rs = stream(xs.map((x) => surprise(models.commit, x.text)), { prior: pr, k: S12.k, W: S12.W }); xs.forEach((x, i) => { rc[x.id] = rs[i].route; }); }
    let correct = 0, fc = 0, calls = 0;
    for (const b of sh) {
      const hand = { commit: b.ids.commit.map((id, i) => { const o = classify('commit', models.commit, b.task.changes[i]), ok = judge('commit', b.task.changes[i], o, taus.commit).verdict === 'ACCEPT'; return open && (!ok || (mode === 'bes' && rc[id])) ? (calls++, V7ANS(v7set, id, 'commit')) : undefined; }) };
      correct += score(runBuild(b.task, models, taus, hand).answers, b.truth).correct;
      fc += score({ types: b.ids.commit.map((id) => fr.commit[id] ?? null), scaffold: fr.scaffold[b.ids.scaffold] ?? null, defect: fr.config[b.ids.config] ?? null }, b.truth).correct;
    }
    out[arm + (open ? '-open (commit lane only)' : '-closed')] = { correct, frontier: fc, ratio: +(correct / fc).toFixed(4), calls };
  }
  return out;
}
const streamsFrozen = (kind) => Object.fromEntries(Object.entries(streams[kind]).map(([r, recs]) => [r, recs.filter((x) => x.id).length ? recs : recs]));
const frozenR11 = frozen('rounds/r11', J('data/r11-commit-test.json'), 'r11test', 'commit-r11test', 'rounds/r11/out/frontier.json', 'rounds/r11/data/scaffold-test-flat.json', 'rounds/r11/data/config-test.json', streams.r11test);
const frozenR10 = frozen('rounds/r10', J('data/r10-commit-test.json'), 'r10test', 'commit-r10test', 'rounds/r10/out/frontier.json', 'rounds/r10/data/scaffold-test-flat.json', 'rounds/r10/data/config-test.json', streams.r10test);

// ---- per test repository, the commit lane: round 10's femto, the fusion alone, the open cube, the frontier ----
const perRepo = {};
for (const x of tests.commit) { const p = (perRepo[x.repo] ||= { n: 0, r10: 0, closed: 0, open: 0, frontier: 0, refused: 0 }); p.n++; if (A['R10-closed'].hits.commit[x.id]) p.r10++; if (A['FULL-closed'].hits.commit[x.id]) p.closed++; if (A['FULL-open'].hits.commit[x.id]) p.open++; if (frontier.commit && frontier.commit[x.id] === x.label) p.frontier++; if (full.find((y) => y.id === x.id).refused) p.refused++; }

const lane = (x) => ({ correct: x.correct, perLane: x.perLane, calls: x.calls, femto: x.femto, strict: x.strict, by: x.by, bytes: x.bytes, commitBytes: x.commitBytes, refusals: x.refusals, handedRefusals: x.handedRefusals });
const out = { coordinator: { k: S12.k, W: S12.W, prior: { scaffold: priorS } }, routes: { scaffold: scaffoldRoutes }, at: new Date().toISOString(), dry: DRY, seal: DRY ? null : J('SEAL.json').at, sealed: S12, frontier: DRY ? frontierRun : F, c1: { open: c1open, closed: c1closed }, verdicts, abs, cause, sweep: sw, seam: { refusedShare: +refusedShare.toFixed(4), aucDoubt: +aucDoubt.toFixed(4), atHandoffCount: atCount, aucShare: +aucShare.toFixed(4), aucShadow: +aucShadow.toFixed(4), aucEntropy: +aucEntropy.toFixed(4), aucTopP: +aucP.toFixed(4), guessRight, handoffsOfShippedOpenCube: nSeam, tol: load(FILES.FULL).tol }, perClass: { FULL: pcFull, R10: pcR10 },
  arms: Object.fromEntries(Object.entries(A).map(([k, v]) => [k, lane(v)])), pairs, perRepo, frozenR11, frozenR10, items: { FULL: full, R10: r10, open: A['FULL-open'].items } };
fs.writeFileSync(R(DRY ? 'out/R12-dry.json' : 'out/R12.json'), JSON.stringify(out, null, 1));
for (const v of [...c1open.map((x) => ({ ...x, id: x.id + ' (open)' })), ...c1closed.map((x) => ({ ...x, id: x.id + ' (femtos alone)' })), ...verdicts]) console.log(v.pass ? 'PASS' : 'FAIL', v.id, Number.isFinite(v.value) ? +v.value.toFixed(4) : v.value, 'bar', v.bar);
console.log(JSON.stringify(Object.fromEntries(Object.entries(A).map(([k, v]) => [k, [v.correct, v.perLane, v.calls]]))));
console.log(JSON.stringify(pairs.map((p) => [p.x, p.y, p.delta, p.p])), JSON.stringify({ r11: frozenR11, r10: frozenR10 }), JSON.stringify(out.seam), JSON.stringify(sw));
