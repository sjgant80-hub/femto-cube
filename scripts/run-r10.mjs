// run-r10.mjs — ROUND 10, THE SEALED RUN OF THE TRAINING SUBSTRATE. Round 9's open-cube run (scripts/run-open.mjs) with round 10's arms. After scripts/run.mjs (the femtos alone, the
// CLOSED cube, exactly as in rounds 1-9, C1-C7), this scores the OPEN cube on the same 400 sealed decisions with the same build path and scorer: the coordinator (src/coordinator.mjs)
// hands the decisions whose entropy sits above their stream's rolling baseline, and every one the gate rejects, across the face to VERTEX 7 (retrained on hundreds of repositories, int8
// ONNX, out/vertex7-answers.json). Then every arm (each differs from the shipped swarm in ONE piece: the training substrate of the commit femto, or of vertex 7, or the routing), the frozen
// round-9 and round-8 checks, C1 (src/claims.mjs, unchanged) on the open cube, C19-C20 (src/claims-open.mjs) and C23-C26 (src/claims-r10.mjs). Writes out/R10.json.
// It computes numbers; it moves no bar.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { unpack } from '../src/femto.mjs';
import { LANE_LABELS, judge } from '../src/gate.mjs';
import { runBuild, classify, score, expectedArtifacts } from '../src/build.mjs';
import { evaluate } from '../src/claims.mjs';
import { evaluateOpen } from '../src/claims-open.mjs';
import { evaluateR10 } from '../src/claims-r10.mjs';
import { predict } from '../src/femto.mjs';
import { surprise, stream, fixed } from '../src/coordinator.mjs';
import { buildSheet, loadTests } from './sheet.mjs';

const R = (f) => new URL('../' + f, import.meta.url);
const J = (f) => JSON.parse(fs.readFileSync(R(f), 'utf8'));
const sha = (b) => createHash('sha256').update(b).digest('hex');
for (const [f, h] of Object.entries(J('data/TEST-HASHES.json'))) if (sha(fs.readFileSync(R(f))) !== h) throw new Error('test set changed since the seal: ' + f);
const lanes = ['commit', 'scaffold', 'config'];
const tests = loadTests(), sheet = buildSheet(tests), taus = J('out/taus.json'), frontier = J('out/frontier.json');
const coord = J('out/coordinator.json'); // { k, W, prior: { commit, scaffold }, fixedTau: { commit, scaffold }, vertex7: 'a' | 'b' | 'both' } — k, W and the rules sealed; the values computed on validation
const V7R10 = J('out/vertex7-answers.json'), V7R9 = J('out/vertex7-r9-answers.json'), V7B = null; // vertex 7 is form (a) this round (CLAIMS.md)
let V7 = V7R10;
const S10 = J('tools/sealed-r10.json'), ARCH = S10.arch;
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
function swarm(name, commitFile, mode, ref, v7 = V7R10) {
  V7 = v7;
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
  V7 = V7R10;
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
A.V7R9 = swarm('V7R9', 'out/femtos/commit.fmt', 'bes', null, V7R9); // the open cube with ROUND 9's vertex 7 (38 repositories): what vertex 7's new substrate is worth
const ARMS = { R9DATA: `out/arms10/${ARCH}_r9.fmt`, NAT: `out/arms10/${ARCH}_nat.fmt`, FEW38: `out/arms10/${ARCH}_few38.fmt`, MANYEQ: `out/arms10/${ARCH}_manyeq.fmt`, REP50: `out/arms10/${ARCH}_rep50.fmt`, REP150: `out/arms10/${ARCH}_rep150.fmt`, REP300: `out/arms10/${ARCH}_rep300.fmt`, R9SHIPPED: 'rounds/r9/out/femtos/commit.fmt' };
for (const alt of S10.altArchs) ARMS[alt] = `out/arms10/${alt}_bal.fmt`;
for (const [arm, file] of Object.entries(ARMS)) { A[arm + '-closed'] = swarm(arm + '-closed', file, 'closed'); A[arm + '-open'] = swarm(arm + '-open', file, 'bes'); }

// C1 (unchanged bars) on the open cube: the same metrics as run.mjs, the swarm replaced by the open swarm
const F = res.metrics.frontier;
const asSwarm = (x) => ({ correct: x.correct, total: x.decisions, strict: x.strict, builds: x.builds });
const c1open = evaluate({ ...res.metrics, swarm: asSwarm(A.OPEN) }).filter((v) => ['C1', 'C2'].includes(v.id));
const c1closed = res.verdicts.filter((v) => ['C1', 'C2'].includes(v.id));
const pub = (x) => { const { routes: _r, hits: _h, ...r } = x; return r; };
const open = evaluateOpen({ decisions: A.OPEN.decisions, femto: A.OPEN.femto, calls: A.OPEN.calls, bes: pub(A.OPEN), fixed: pub(A.FIXED) }).filter((v) => ['C19', 'C20'].includes(v.id)); // C21, C22 are retired this round
const commitAcc = (file, rows) => { const m = unpack(new Uint8Array(fs.readFileSync(R(file)))); return rows.filter((r) => LANE_LABELS.commit[predict(m, [], r.text).top] === r.label).length / rows.length; };
const valAcc = commitAcc('out/femtos/commit.fmt', J('data/commit-val.json')), testAcc = commitAcc('out/femtos/commit.fmt', tests.commit);
const cb = (k) => ({ correct: A[k].correct, bytes: A[k].bytes });
const r10 = evaluateR10({ ship: cb('CLOSED'), r9data: cb('R9DATA-closed'), few: cb('FEW38-closed'), manyeq: cb('MANYEQ-closed'), nat: cb('NAT-closed'), valAcc, testAcc });
const verdicts = [...open, ...r10];

// paired comparisons over the decisions of the routed lanes (commit + scaffold): right in X and wrong in Y, and the reverse; exact two-sided sign test
function signP(a, b) { const n = a + b, k = Math.min(a, b); if (n === 0) return 1; let c = 1, lo = 0; for (let i = 0; i <= k; i++) { lo += c; c = (c * (n - i)) / (i + 1); } return Math.min(1, (2 * lo) / 2 ** n); }
const pair = (x, y) => { let a = 0, b = 0; for (const l of ['commit', 'scaffold']) for (const id of Object.keys(A[x].hits[l])) { const hx = A[x].hits[l][id], hy = A[y].hits[l][id]; if (hx && !hy) a++; if (!hx && hy) b++; } return { delta: A[x].correct - A[y].correct, xOnly: a, yOnly: b, p: +signP(a, b).toFixed(4) }; };
const PAIRS = [['OPEN', 'CLOSED', 'vertex 7 loaded (the open cube vs the femtos alone)'], ['OPEN', 'FIXED', 'the regulated +1: online BES threshold vs a threshold fixed on validation (C20)'], ['OPEN', 'RANDOM', 'entropy hand-off vs the same number of hand-offs at random'], ['V7ALL', 'OPEN', 'vertex 7 on everything vs the open cube (what the femtos cost)'],
  ['OPEN', 'V7R9', 'vertex 7 trained on hundreds of repositories vs round 9\'s vertex 7 (38 repositories), in the open cube'],
  ['CLOSED', 'R9DATA-closed', 'the fix: hundreds of repositories vs round 9\'s 38, the same recipe and teacher, femtos alone (C23)'], ['OPEN', 'R9DATA-open', 'the same, open cube'],
  ['MANYEQ-closed', 'FEW38-closed', 'many repositories vs 38 at the same number of records, femtos alone (C25)'], ['MANYEQ-open', 'FEW38-open', 'the same, open cube'],
  ['CLOSED', 'NAT-closed', 'class-balanced vs the natural class mix, the same repositories, femtos alone (C26)'], ['OPEN', 'NAT-open', 'the same, open cube'],
  ['CLOSED', 'R9SHIPPED-closed', 'this round\'s femto vs round 9\'s shipped file'], ['OPEN', 'R9SHIPPED-open', 'the same, open cube'],
  ...S10.altArchs.map((alt) => ['CLOSED', alt + '-closed', `the shipped cube (${ARCH}) vs ${alt}, both on the round-10 substrate, femtos alone`])];
const pairs = PAIRS.map(([x, y, what]) => ({ x, y, what, ...pair(x, y) }));

// the FROZEN checks (secondary, never the design): round 9's and round 8's sheets and records byte for byte, their frontier answers; routing streams = their test items per repository in file order
function frozen(dir, set) {
  const t = { commit: J(`${dir}/data/commit-test.json`), scaffold: J(`${dir}/data/scaffold-test-flat.json`), config: J(`${dir}/data/config-test.json`) }, sh = buildSheet(t), fr = J(`${dir}/out/frontier.json`);
  const models = Object.fromEntries(lanes.map((l) => [l, unpack(new Uint8Array(fs.readFileSync(R(`out/femtos/${l}.fmt`))))]));
  const byRepo = {}; for (const x of t.commit) (byRepo[x.repo] ||= []).push(x);
  const rc = {}; for (const xs of Object.values(byRepo)) { const rs = stream(xs.map((x) => surprise(models.commit, x.text)), { prior: coord.prior.commit, k: coord.k, W: coord.W }); xs.forEach((x, i) => { rc[x.id] = rs[i].route; }); }
  const out = {};
  for (const open of [false, true]) {
    let correct = 0, fc = 0, calls = 0;
    for (const b of sh) {
      const hand = { commit: b.ids.commit.map((id, i) => { const o = classify('commit', models.commit, b.task.changes[i]), ok = judge('commit', b.task.changes[i], o, taus.commit).verdict === 'ACCEPT'; return open && (!ok || rc[id]) ? (calls++, v7answer('commit', set, id, 'a')) : undefined; }) };
      correct += score(runBuild(b.task, models, taus, hand).answers, b.truth).correct;
      fc += score({ types: b.ids.commit.map((id) => fr.commit[id] ?? null), scaffold: fr.scaffold[b.ids.scaffold] ?? null, defect: fr.config[b.ids.config] ?? null }, b.truth).correct;
    }
    out[open ? 'open (commit lane only: no vertex-7 answers for that round\'s scaffold briefs)' : 'closed'] = { correct, frontier: fc, ratio: +(correct / fc).toFixed(4), calls };
  }
  return out;
}
// per test repository (the commit lane): the femtos alone, the open cube, the frontier — the two deliberately shifted streams are named in data/raw/r10/split.json
const perRepo = {};
for (const x of tests.commit) { const p = (perRepo[x.repo] ||= { n: 0, closed: 0, open: 0, frontier: 0 }); p.n++; if (A.CLOSED.hits.commit[x.id]) p.closed++; if (A.OPEN.hits.commit[x.id]) p.open++; if (frontier.commit && frontier.commit[x.id] === x.label) p.frontier++; }

const lane = (x) => ({ correct: x.correct, perLane: x.perLane, calls: x.calls, femto: x.femto, strict: x.strict, by: x.by, bytes: x.bytes });
const out = { at: new Date().toISOString(), seal: J('SEAL.json').at, arch: ARCH, coordinator: coord, frontier: F, c1: { open: c1open, closed: c1closed }, verdicts, retired: ['C21', 'C22'], commitAcc: { val: +valAcc.toFixed(4), test: +testAcc.toFixed(4) }, arms: Object.fromEntries(Object.entries(A).map(([k, v]) => [k, lane(v)])), pairs, perRepo, frozenR9: frozen('rounds/r9', 'r9test'), frozenR8: frozen('rounds/r8', 'r8test'),
  routesOpen: A.OPEN.routes };
fs.writeFileSync(R('out/R10.json'), JSON.stringify(out, null, 1));
for (const v of [...c1open.map((x) => ({ ...x, id: x.id + ' (open)' })), ...c1closed.map((x) => ({ ...x, id: x.id + ' (femtos alone)' })), ...verdicts]) console.log(v.pass ? 'PASS' : 'FAIL', v.id, Number.isFinite(v.value) ? +v.value.toFixed(4) : v.value, 'bar', v.bar);
console.log(JSON.stringify(Object.fromEntries(Object.entries(A).map(([k, v]) => [k, [v.correct, v.perLane, v.calls]]))));
console.log(JSON.stringify(pairs.map((p) => [p.x, p.y, p.delta, p.p])), JSON.stringify({ r9: out.frozenR9, r8: out.frozenR8 }), JSON.stringify(out.commitAcc));
