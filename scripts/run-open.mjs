// run-open.mjs — ROUND 9, THE SEALED OPEN-CUBE RUN. After scripts/run.mjs (which scores the femto swarm alone — the CLOSED cube — exactly as in rounds 1-8, C1-C7), this scores the
// OPEN cube on the very same 400 sealed decisions with the very same build path and scorer: the central coordinator (src/coordinator.mjs) reads each decision's entropy against its
// own stream's rolling baseline and hands the high ones — and every one the gate rejects — across the face to VERTEX 7 (int8 ONNX, out/vertex7-answers.json), whose answers go through
// the same gate. Then every ablation arm, the frozen round-8 check, and C1 (src/claims.mjs, unchanged) on the open cube, C19-C22 (src/claims-open.mjs). Writes out/OPEN.json.
// It computes numbers; it moves no bar.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { unpack } from '../src/femto.mjs';
import { LANE_LABELS, judge } from '../src/gate.mjs';
import { runBuild, classify, score, expectedArtifacts } from '../src/build.mjs';
import { evaluate } from '../src/claims.mjs';
import { evaluateOpen } from '../src/claims-open.mjs';
import { surprise, stream, fixed } from '../src/coordinator.mjs';
import { buildSheet, loadTests } from './sheet.mjs';

const R = (f) => new URL('../' + f, import.meta.url);
const J = (f) => JSON.parse(fs.readFileSync(R(f), 'utf8'));
const sha = (b) => createHash('sha256').update(b).digest('hex');
for (const [f, h] of Object.entries(J('data/TEST-HASHES.json'))) if (sha(fs.readFileSync(R(f))) !== h) throw new Error('test set changed since the seal: ' + f);
const lanes = ['commit', 'scaffold', 'config'];
const tests = loadTests(), sheet = buildSheet(tests), taus = J('out/taus.json'), frontier = J('out/frontier.json');
const coord = J('out/coordinator.json'); // { k, W, prior: { commit, scaffold }, fixedTau: { commit, scaffold }, vertex7: 'a' | 'b' | 'both' } — k, W and the rules sealed; the values computed on validation
const V7 = J('out/vertex7-answers.json'), V7B = fs.existsSync(R('out/vertex7b-answers.json')) ? J('out/vertex7b-answers.json') : null;
const streams = J('data/commit-streams.json');
const soft = (z) => { const m = Math.max(...z), e = z.map((v) => Math.exp(v - m)), t = e.reduce((a, b) => a + b, 0); return e.map((v) => v / t); };

// vertex 7's answer for one item, as the coordinator's chosen form ('a' the int8 roberta-large; 'b' the local instruct model; 'both' a's probabilities + 0.5 on b's label)
function v7answer(lane, set, id, form = coord.vertex7) {
  const lg = V7[`${lane}-${set}`][id]; if (!lg) return null;
  let p = soft(lg);
  const b = V7B && V7B[`${lane}-${set}`] ? V7B[`${lane}-${set}`][id] : undefined, bi = LANE_LABELS[lane].indexOf(b);
  if (form === 'b') p = p.map((_, k) => (k === bi ? 1 : 0));
  if (form === 'both' && bi >= 0) { p = p.map((v, k) => v + (k === bi ? 0.5 : 0)); const t = p.reduce((a, c) => a + c, 0); p = p.map((v) => v / t); }
  const top = p.indexOf(Math.max(...p)), second = Math.max(...p.filter((_, k) => k !== top));
  return { label: LANE_LABELS[lane][top], p: p[top], margin: p[top] - second };
}

// the routes: for every sealed item, does the coordinator hand it across? (computed from the femto's entropy only; no label is read)
function routes(models, mode, rng) {
  const out = { commit: {}, scaffold: {} };
  for (const [repo, recs] of Object.entries(streams.test)) {
    const hs = recs.map((x) => surprise(models.commit, x.text));
    const rs = mode === 'bes' ? stream(hs, { prior: coord.prior.commit, k: coord.k, W: coord.W }) : fixed(hs, mode === 'fixed' ? coord.fixedTau.commit : Infinity);
    recs.forEach((x, i) => { if (x.id) out.commit[x.id] = { h: hs[i], route: rs[i].route }; });
  }
  const shs = tests.scaffold.map((x) => surprise(models.scaffold, x.text));
  const srs = mode === 'bes' ? stream(shs, { prior: coord.prior.scaffold, k: coord.k, W: coord.W }) : fixed(shs, mode === 'fixed' ? coord.fixedTau.scaffold : Infinity);
  tests.scaffold.forEach((x, i) => { out.scaffold[x.id] = { h: shs[i], route: srs[i].route }; });
  return out;
}

// one swarm: commit femto file, how decisions are routed ('closed' none; 'bes'; 'fixed'; 'random' = the same count per lane as a reference routing, other items; 'all' every commit + scaffold decision)
function swarm(name, commitFile, mode, ref) {
  const files = { commit: commitFile, scaffold: 'out/femtos/scaffold.fmt', config: 'out/femtos/config.fmt' };
  const bytes = Object.fromEntries(lanes.map((l) => [l, new Uint8Array(fs.readFileSync(R(files[l])))]));
  const models = Object.fromEntries(lanes.map((l) => [l, unpack(bytes[l])]));
  if (lanes.some((l) => !models[l])) throw new Error('a femto of ' + name + ' does not unpack');
  let rt = mode === 'closed' || mode === 'all' ? null : routes(models, mode === 'random' ? 'none' : mode);
  if (mode === 'random') { // the same number of hand-offs per lane as the reference, on items drawn by a fixed seed instead of by entropy
    let s = 20261217; const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
    rt = { commit: {}, scaffold: {} };
    for (const l of ['commit', 'scaffold']) { const ids = Object.keys(ref.routes[l]), n = ids.filter((id) => ref.routes[l][id].route).length, sh = [...ids]; for (let i = sh.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [sh[i], sh[j]] = [sh[j], sh[i]]; } const pick = new Set(sh.slice(0, n)); for (const id of ids) rt[l][id] = { route: pick.has(id) }; }
  }
  let correct = 0, strict = 0, calls = 0, decisions = 0; const per = { commit: 0, scaffold: 0, config: 0 }, hits = { commit: {}, scaffold: {} }, by = { femto: { n: 0, right: 0 }, vertex7: { n: 0, right: 0 } };
  for (const b of sheet) {
    const hand = { commit: [] };
    b.ids.commit.forEach((id, i) => {
      const out = classify('commit', models.commit, b.task.changes[i]), ok = judge('commit', b.task.changes[i], out, taus.commit).verdict === 'ACCEPT';
      const go = mode === 'all' || (mode !== 'closed' && (!ok || rt.commit[id].route));
      hand.commit[i] = go ? v7answer('commit', 'test', id) : undefined;
    });
    { const id = b.ids.scaffold, out = classify('scaffold', models.scaffold, b.task.brief), ok = judge('scaffold', b.task.brief, out, taus.scaffold).verdict === 'ACCEPT';
      if (mode === 'all' || (mode !== 'closed' && (!ok || rt.scaffold[id].route))) hand.scaffold = v7answer('scaffold', 'test', id); }
    const r = runBuild(b.task, models, taus, hand), s = score(r.answers, b.truth);
    correct += s.correct; decisions += s.total; if (r.complete && JSON.stringify(r.artifacts) === JSON.stringify(expectedArtifacts(b.truth))) strict++;
    per.commit += s.commit.filter(Boolean).length; per.scaffold += s.scaffold ? 1 : 0; per.config += s.config ? 1 : 0;
    r.steps.forEach((st, i) => { const right = i < 3 ? s.commit[i] : i === 3 ? s.scaffold : s.config; by[st.by].n++; if (right) by[st.by].right++; if (st.by === 'vertex7') calls++; });
    b.ids.commit.forEach((id, i) => { hits.commit[id] = s.commit[i]; }); hits.scaffold[b.ids.scaffold] = s.scaffold;
  }
  return { name, mode, correct, decisions, strict, builds: sheet.length, calls, femto: decisions - calls, perLane: per, by, bytes: lanes.reduce((a, l) => a + bytes[l].length, 0), commitBytes: bytes.commit.length, routes: rt, hits };
}

const res = J('out/RESULT.json'); // run.mjs: the closed swarm (the femtos alone), C1-C7
const A = {};
A.OPEN = swarm('OPEN', 'out/femtos/commit.fmt', 'bes');
A.CLOSED = swarm('CLOSED', 'out/femtos/commit.fmt', 'closed');
if (A.CLOSED.correct !== res.metrics.swarm.correct) throw new Error('run.mjs and run-open.mjs disagree on the closed swarm: ' + res.metrics.swarm.correct + ' vs ' + A.CLOSED.correct);
A.FIXED = swarm('FIXED', 'out/femtos/commit.fmt', 'fixed');
A.RANDOM = swarm('RANDOM', 'out/femtos/commit.fmt', 'random', A.OPEN);
A.V7ALL = swarm('V7ALL', 'out/femtos/commit.fmt', 'all');
for (const arm of ['FLAT', 'NODIFF', 'NOFORGE', 'R8', 'S1']) { A[arm + '-closed'] = swarm(arm + '-closed', `out/arms9/${arm}.fmt`, 'closed'); A[arm + '-open'] = swarm(arm + '-open', `out/arms9/${arm}.fmt`, 'bes'); }
A['R8SHIPPED-closed'] = swarm('R8SHIPPED-closed', 'rounds/r8/out/femtos/commit.fmt', 'closed');

// C1 (unchanged bars) on the open cube: the same metrics as run.mjs, the swarm replaced by the open swarm
const F = res.metrics.frontier;
const asSwarm = (x) => ({ correct: x.correct, total: x.decisions, strict: x.strict, builds: x.builds });
const c1open = evaluate({ ...res.metrics, swarm: asSwarm(A.OPEN) }).filter((v) => ['C1', 'C2'].includes(v.id));
const c1closed = res.verdicts.filter((v) => ['C1', 'C2'].includes(v.id));
const pub = (x) => { const { routes: _r, hits: _h, ...r } = x; return r; };
const verdicts = evaluateOpen({ decisions: A.OPEN.decisions, femto: A.OPEN.femto, calls: A.OPEN.calls, bes: pub(A.OPEN), fixed: pub(A.FIXED),
  sub: { correct: A.CLOSED.correct, bytes: A.CLOSED.bytes }, flat: { correct: A['FLAT-closed'].correct, bytes: A['FLAT-closed'].bytes }, diff: { correct: A.CLOSED.correct, bytes: A.CLOSED.bytes }, nodiff: { correct: A['NODIFF-closed'].correct, bytes: A['NODIFF-closed'].bytes } });

// paired comparisons over the decisions of the routed lanes (commit + scaffold): right in X and wrong in Y, and the reverse; exact two-sided sign test
function signP(a, b) { const n = a + b, k = Math.min(a, b); if (n === 0) return 1; let c = 1, lo = 0; for (let i = 0; i <= k; i++) { lo += c; c = (c * (n - i)) / (i + 1); } return Math.min(1, (2 * lo) / 2 ** n); }
const pair = (x, y) => { let a = 0, b = 0; for (const l of ['commit', 'scaffold']) for (const id of Object.keys(A[x].hits[l])) { const hx = A[x].hits[l][id], hy = A[y].hits[l][id]; if (hx && !hy) a++; if (!hx && hy) b++; } return { delta: A[x].correct - A[y].correct, xOnly: a, yOnly: b, p: +signP(a, b).toFixed(4) }; };
const PAIRS = [['OPEN', 'CLOSED', 'vertex 7 loaded (the open cube vs the femtos alone)'], ['OPEN', 'FIXED', 'the regulated +1: online BES threshold vs a threshold fixed on validation (C20)'], ['OPEN', 'RANDOM', 'entropy hand-off vs the same number of hand-offs at random'], ['V7ALL', 'OPEN', 'vertex 7 on everything vs the open cube (what the femtos cost)'],
  ['CLOSED', 'FLAT-closed', 'recursion: files sub-cube vs one flat files vertex, femtos alone (C21)'], ['OPEN', 'FLAT-open', 'recursion, open cube'], ['CLOSED', 'NODIFF-closed', 'the diff view, femtos alone (C22)'], ['OPEN', 'NODIFF-open', 'the diff view, open cube'],
  ['CLOSED', 'NOFORGE-closed', 'the forge view (labels + issues), femtos alone'], ['OPEN', 'NOFORGE-open', 'the forge view, open cube'], ['CLOSED', 'R8-closed', 'everything new in the femto at once vs round 8\'s cube on the same data'], ['CLOSED', 'S1-closed', 'the open cube\'s femto vs one femto reading every observation in one bag'],
  ['CLOSED', 'R8SHIPPED-closed', 'this round\'s femto vs round 8\'s shipped file']];
const pairs = PAIRS.map(([x, y, what]) => ({ x, y, what, ...pair(x, y) }));

// the frozen round-8 check (secondary, never the design): round 8's sheet and records byte for byte, round 8's frontier answers; the routing streams are round 8's test items per repository in file order
function frozen() {
  const t8 = { commit: J('rounds/r8/data/commit-test.json'), scaffold: J('rounds/r8/data/scaffold-test-flat.json'), config: J('rounds/r8/data/config-test.json') }, sh = buildSheet(t8), f8 = J('rounds/r8/out/frontier.json');
  const models = Object.fromEntries(lanes.map((l) => [l, unpack(new Uint8Array(fs.readFileSync(R(`out/femtos/${l}.fmt`))))]));
  const byRepo = {}; for (const x of t8.commit) (byRepo[x.repo] ||= []).push(x);
  const rc = {}; for (const xs of Object.values(byRepo)) { const rs = stream(xs.map((x) => surprise(models.commit, x.text)), { prior: coord.prior.commit, k: coord.k, W: coord.W }); xs.forEach((x, i) => { rc[x.id] = rs[i].route; }); }
  const out = {};
  for (const open of [false, true]) {
    let correct = 0, fc = 0, calls = 0;
    for (const b of sh) {
      const hand = { commit: b.ids.commit.map((id, i) => { const o = classify('commit', models.commit, b.task.changes[i]), ok = judge('commit', b.task.changes[i], o, taus.commit).verdict === 'ACCEPT'; return open && (!ok || rc[id]) ? (calls++, v7answer('commit', 'r8test', id, 'a')) : undefined; }) };
      correct += score(runBuild(b.task, models, taus, hand).answers, b.truth).correct;
      fc += score({ types: b.ids.commit.map((id) => f8.commit[id] ?? null), scaffold: f8.scaffold[b.ids.scaffold] ?? null, defect: f8.config[b.ids.config] ?? null }, b.truth).correct;
    }
    out[open ? 'open (commit lane only: round 8 has no vertex-7 answers for its scaffold briefs)' : 'closed'] = { correct, frontier: fc, ratio: +(correct / fc).toFixed(4), calls };
  }
  return out;
}

const lane = (x) => ({ correct: x.correct, perLane: x.perLane, calls: x.calls, femto: x.femto, strict: x.strict, by: x.by, bytes: x.bytes });
const out = { at: new Date().toISOString(), seal: J('SEAL.json').at, coordinator: coord, frontier: F, c1: { open: c1open, closed: c1closed }, verdicts, arms: Object.fromEntries(Object.entries(A).map(([k, v]) => [k, lane(v)])), pairs, frozenR8: frozen(),
  routesOpen: A.OPEN.routes };
fs.writeFileSync(R('out/OPEN.json'), JSON.stringify(out, null, 1));
for (const v of [...c1open.map((x) => ({ ...x, id: x.id + ' (open)' })), ...c1closed.map((x) => ({ ...x, id: x.id + ' (femtos alone)' })), ...verdicts]) console.log(v.pass ? 'PASS' : 'FAIL', v.id, Number.isFinite(v.value) ? +v.value.toFixed(4) : v.value, 'bar', v.bar);
console.log(JSON.stringify(Object.fromEntries(Object.entries(A).map(([k, v]) => [k, [v.correct, v.perLane, v.calls]]))));
console.log(JSON.stringify(pairs.map((p) => [p.x, p.y, p.delta, p.p])), JSON.stringify(out.frozenR8));
