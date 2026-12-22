// run.mjs — THE SEALED RUN. Reads the shipped femtos, the held-out tests and the frontier model's answers; writes out/RESULT.json.
// It computes numbers; src/claims.mjs (bars pinned before any femto existed) says pass / FAIL. Nothing here may move a bar.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { unpack } from '../src/femto.mjs';
import { LANE_LABELS } from '../src/gate.mjs';
import { runBuild, classify, expectedArtifacts, score } from '../src/build.mjs';
import { evaluate } from '../src/claims.mjs';
import { topology } from '../src/router.mjs';
import { seal, verify, cubeId } from '../vendor/cube-law.mjs';
import { foldCode, unfoldCode, shield } from '../vendor/fold12.mjs';
import { validate } from '../src/validate.mjs';
import { loadTests, buildSheet } from './sheet.mjs';

const R = (f) => new URL('../' + f, import.meta.url);
const J = (f) => JSON.parse(fs.readFileSync(R(f), 'utf8'));
const sha = (b) => createHash('sha256').update(b).digest('hex');
const lanes = ['commit', 'scaffold', 'config'];

const hashes = J('data/TEST-HASHES.json');
for (const [f, h] of Object.entries(hashes)) if (sha(fs.readFileSync(R(f))) !== h) throw new Error('test set changed since the seal: ' + f);

const tests = loadTests(), sheet = buildSheet(tests);
const bytes = Object.fromEntries(lanes.map((l) => [l, new Uint8Array(fs.readFileSync(R(`out/femtos/${l}.fmt`)))]));
const models = Object.fromEntries(lanes.map((l) => [l, unpack(bytes[l])]));
const taus = J('out/taus.json');
const frontier = J('out/frontier.json');

// ---- the swarm on the defined build ----
function swarm() {
  let correct = 0, total = 0, strict = 0, silentWrong = 0, deferred = 0, complete = 0;
  const builds = sheet.map((b) => {
    const r = runBuild(b.task, models, taus);
    const s = score(r.answers, b.truth);
    correct += s.correct; total += s.total;
    const exact = r.complete && JSON.stringify(r.artifacts) === JSON.stringify(expectedArtifacts(b.truth));
    if (exact) strict++;
    if (r.complete) complete++;
    const sw = (r.answers.scaffold !== null && r.answers.scaffold !== b.truth.scaffold) + (r.answers.defect !== null && r.answers.defect !== b.truth.defect) + r.answers.types.filter((t, i) => t !== null && t !== b.truth.types[i]).length;
    silentWrong += sw; deferred += r.answers.types.filter((t) => t === null).length + (r.answers.scaffold === null) + (r.answers.defect === null);
    return { id: b.id, score: s, exact, complete: r.complete, answers: r.answers, raw: r.raw };
  });
  return { correct, total, strict, builds: sheet.length, silentWrong, deferred, complete, detail: builds };
}
const A = swarm(), B = swarm();
const deterministic = JSON.stringify(A) === JSON.stringify(B);

// ---- the frontier baseline: same 400 decisions, same scorer, no gate ----
function frontierRun() {
  let correct = 0, total = 0, strict = 0;
  for (const b of sheet) {
    const ans = { types: b.ids.commit.map((id) => frontier.commit[id] ?? null), scaffold: frontier.scaffold[b.ids.scaffold] ?? null, defect: frontier.config[b.ids.config] ?? null };
    const s = score(ans, b.truth);
    correct += s.correct; total += s.total; if (s.strict) strict++;
  }
  return { correct, total, strict, builds: sheet.length };
}
const F = frontierRun();

// ---- lane level, full held-out sets ----
const laneStats = {};
let accNum = 0, accDen = 0, rawNum = 0, rawDen = 0, configSilentWrong = 0;
for (const lane of lanes) {
  const items = tests[lane];
  let raw = 0, accepted = 0, acceptedRight = 0, fr = 0;
  for (const it of items) {
    const o = classify(lane, models[lane], it.text);
    const hit = o !== null && o.label === it.label; // round 11: a sedenion femto may REFUSE (null); a refusal is not a right answer, and the gate rejects it (judge: !out)
    if (hit) raw++;
    // re-use the build path's own gate decision, one decision at a time
    const j = judgeOne(lane, it.text, o);
    if (j) { accepted++; if (hit) acceptedRight++; else if (lane === 'config') configSilentWrong++; }
    if (frontier[lane][it.id] === it.label) fr++;
  }
  laneStats[lane] = { n: items.length, femtoRaw: raw / items.length, gateAccepted: accepted / items.length, acceptedAcc: accepted ? acceptedRight / accepted : null, frontier: fr / items.length };
  accNum += acceptedRight; accDen += accepted; rawNum += raw; rawDen += items.length;
}
function judgeOne(lane, text, o) { return judgeFn(lane, text, o, taus[lane]).verdict === 'ACCEPT'; }
import { judge as judgeFn } from '../src/gate.mjs';

// ---- distillation ablation (from the fit report; every candidate was CHOSEN on val, scored here on held-out test) ----
const fit = J('out/fit-report.json');
const hardMean = lanes.reduce((a, l) => a + fit[l].bestHard.test, 0) / 3;
const distMean = fit[lanes[0]].bestDistill ? lanes.reduce((a, l) => a + fit[l].bestDistill.test, 0) / 3 : NaN;

// ---- the page makes no network call (static scan of the page source) ----
const pageSrc = ['page/template.html', 'page/app.js'].filter((f) => fs.existsSync(R(f))).map((f) => fs.readFileSync(R(f), 'utf8')).join('\n');
const NET = /\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts)\b|\bimport\s*\(|<script[^>]+\bsrc=|<link[^>]+\bhref=["']?https?:|\bsrc=["']?https?:/;
const noNetwork = pageSrc.length > 0 && !NET.test(pageSrc);

// ---- cube law ----
const gate = fs.existsSync(R('out/gate.json')) ? J('out/gate.json') : null;
const vertexSrc = { featurize: 'src/featurize.mjs', 'femto-commit': 'out/femtos/commit.fmt', 'femto-scaffold': 'out/femtos/scaffold.fmt', template: 'src/emit.mjs', 'femto-config': 'out/femtos/config.fmt', semver: 'src/emit.mjs', manifest: 'src/emit.mjs', assemble: 'src/build.mjs' };
const vertices = Object.entries(vertexSrc).map(([n, f]) => sha(n + ':' + sha(fs.readFileSync(R(f)))));
const credits = ['Thomas Frumkin (Konomi cube, LIGHT)', 'Gary W. Floyd, ThunderStruck Service LLC (DSI verify-node)'];
const born = seal({ vertices, credits, generator: 'femto-cube build', at: 0 });
let cube = { state: 'provisional', topologyOk: topology().ok, addressOk: false };
if (born.ok) {
  const ev = gate ? { findings: [], verifier: 'witness mutation gate', tests: 'pass', killed: gate.killed, total: gate.total, at: Date.parse(gate.at) || 0 } : {};
  const v = verify(born.cube, ev, []);
  const id = cubeId(vertices);
  const code = Uint8Array.from(Buffer.from(id.slice(0, 24), 'hex'));
  const n = foldCode(code), back = n === null ? null : unfoldCode(n);
  cube = { state: v.ok ? v.cube.state : 'invalid', why: v.ok ? v.cube.why : v.why, id, address: n === null ? null : n.toString(), shield: n === null ? null : shield(n), topologyOk: topology().ok, addressOk: !!back && Buffer.from(back).equals(Buffer.from(code)), vertices, credits };
}

const metrics = {
  swarm: A, frontier: F,
  gate: { accAccepted: accDen ? accNum / accDen : NaN, accRaw: rawNum / rawDen, configSilentWrong },
  sizes: lanes.map((l) => bytes[l].length), noNetwork, deterministic,
  distill: { dist: distMean, hard: hardMean }, cube,
};
const verdicts = evaluate(metrics);
const teacher = Object.fromEntries(lanes.map((l) => [l, fit[l].teacher]));
const result = { at: new Date().toISOString(), seal: J('SEAL.json'), taus, laneStats, teacher, metrics: { ...metrics, swarm: { ...A, detail: undefined } }, verdicts, builds: A.detail, gate };
fs.writeFileSync(R('out/RESULT.json'), JSON.stringify(result, null, 1));
for (const v of verdicts) console.log(v.pass ? 'PASS' : 'FAIL', v.id, (Number.isFinite(v.value) ? +v.value.toFixed(4) : v.value), 'bar', v.bar, '-', v.claim);
console.log(JSON.stringify({ swarm: { correct: A.correct, total: A.total, strict: A.strict, silentWrong: A.silentWrong, deferred: A.deferred }, frontier: F, laneStats }, null, 1));
