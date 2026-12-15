import test from 'node:test';
import assert from 'node:assert/strict';
import { BARS, evaluate } from '../src/claims.mjs';

const good = () => ({
  swarm: { correct: 340, total: 400, strict: 28, builds: 80 }, frontier: { correct: 380, total: 400, strict: 36, builds: 80 },
  gate: { accAccepted: 0.9, accRaw: 0.8, configSilentWrong: 0 }, sizes: [9000, 9000, 5000], noNetwork: true, deterministic: true,
  distill: { dist: 0.8, hard: 0.78 }, cube: { state: 'retained', topologyOk: true, addressOk: true },
});
const by = (m) => Object.fromEntries(evaluate(m).map((r) => [r.id, r]));

test('the bars are pinned', () => {
  assert.deepEqual({ ...BARS }, { C1_RATIO: 0.85, C2_RATIO: 0.7, C4_EACH_BYTES: 20000, C4_TOTAL_BYTES: 48000 });
  assert.ok(Object.isFrozen(BARS));
});
test('all pass on a good run', () => {
  const r = evaluate(good());
  assert.deepEqual(r.map((x) => x.id), ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7']);
  assert.ok(r.every((x) => x.pass));
  assert.ok(Math.abs(r[0].value - 0.85 / 0.95) < 1e-12);
  assert.ok(r.every((x) => typeof x.claim === 'string' && x.claim.length > 20));
});
test('C1/C2 edges: at the bar passes, below fails, zero frontier fails', () => {
  let m = good(); m.swarm.correct = 340; m.frontier.correct = 400; assert.equal(by(m).C1.pass, true);
  m = good(); m.swarm.correct = 339; m.frontier.correct = 400; assert.equal(by(m).C1.pass, false);
  m = good(); m.frontier.correct = 0; assert.equal(by(m).C1.pass, false);
  m = good(); m.swarm.strict = 28; m.frontier.strict = 40; assert.equal(by(m).C2.pass, true);
  m = good(); m.swarm.strict = 27; m.frontier.strict = 40; assert.equal(by(m).C2.pass, false);
  m = good(); m.frontier.strict = 0; assert.equal(by(m).C2.pass, false);
  m = good(); m.swarm.total = 0; assert.equal(by(m).C1.pass, false);
  m = good(); m.frontier.builds = 0; assert.equal(by(m).C2.pass, false);
});
test('C3: accepted accuracy and config silent-wrong', () => {
  let m = good(); m.gate.accAccepted = 0.8; assert.equal(by(m).C3.pass, true);
  m = good(); m.gate.accAccepted = 0.79; assert.equal(by(m).C3.pass, false);
  m = good(); m.gate.configSilentWrong = 1; assert.equal(by(m).C3.pass, false);
  m = good(); m.gate.configSilentWrong = undefined; assert.equal(by(m).C3.pass, false);
  m = good(); m.gate.accAccepted = 'x'; assert.equal(by(m).C3.pass, false);
  m = good(); m.gate.accAccepted = Infinity; assert.equal(by(m).C3.pass, false);
  m = good(); m.gate.accRaw = Infinity; assert.equal(by(m).C3.pass, false);
});
test('C4: sizes', () => {
  let m = good(); m.sizes = [20000, 20000, 8000]; assert.equal(by(m).C4.pass, true);
  m = good(); m.sizes = [20001, 1, 1]; assert.equal(by(m).C4.pass, false);
  m = good(); m.sizes = [20000, 20000, 8001]; assert.equal(by(m).C4.pass, false);
  m = good(); m.sizes = [1, 1]; assert.equal(by(m).C4.pass, false);
  m = good(); m.sizes = [1, 1, 1, 1]; assert.equal(by(m).C4.pass, false);
  m = good(); m.sizes = [0, 1, 1]; assert.equal(by(m).C4.pass, false);
  m = good(); m.sizes = [1, 1, NaN]; assert.equal(by(m).C4.pass, false);
  assert.equal(by(good()).C4.value, 23000);
});
test('C5, C6, C7', () => {
  let m = good(); m.noNetwork = false; assert.equal(by(m).C5.pass, false); assert.equal(by(m).C5.value, 0);
  m = good(); m.deterministic = false; assert.equal(by(m).C5.pass, false);
  m = good(); m.noNetwork = 'yes'; assert.equal(by(m).C5.pass, false);
  m = good(); m.deterministic = 1; assert.equal(by(m).C5.pass, false);
  m = good(); m.distill = { dist: 0.78, hard: 0.78 }; assert.equal(by(m).C6.pass, true);
  m = good(); m.distill = { dist: 0.77, hard: 0.78 }; assert.equal(by(m).C6.pass, false);
  m = good(); m.cube.state = 'provisional'; assert.equal(by(m).C7.pass, false); assert.equal(by(m).C7.value, 0);
  m = good(); m.cube.topologyOk = false; assert.equal(by(m).C7.pass, false);
  m = good(); m.cube.addressOk = 1; assert.equal(by(m).C7.pass, false);
  assert.equal(by(good()).C7.value, 1);
});
test('garbage in: every claim fails, nothing throws', () => {
  for (const g of [null, undefined, 5, {}, 'x', []]) assert.ok(evaluate(g).every((r) => r.pass === false));
});
