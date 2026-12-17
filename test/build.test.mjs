import test from 'node:test';
import assert from 'node:assert/strict';
import { classify, runBuild, expectedArtifacts, score } from '../src/build.mjs';
import { fnv1a } from '../src/featurize.mjs';
import { pack, unpack } from '../src/femto.mjs';
import { LANE_LABELS } from '../src/gate.mjs';

const D = 4096;
// a model whose weights are set by hand: rules = [[featureString, label, weight]]
function mk(lane, rules) {
  const labels = LANE_LABELS[lane], K = labels.length;
  const w = new Int8Array(K * D);
  for (const [f, l, wt = 100] of rules) w[labels.indexOf(l) * D + (fnv1a(f) % D)] = wt;
  return { K, D, scale: 0.1, bias: new Int8Array(K), w };
}
const commit = mk('commit', [['f:fix', 'fix'], ['f:add', 'feat'], ['f:docs', 'docs'], ['w:weak', 'chore', 5]]);
const scaffold = mk('scaffold', [['w:python', 'python-cli', 50], ['w:react', 'react-spa'], ['w:static', 'static-site']]);
const config = mk('config', [['OK', 'ok', 50], ['PARSEFAIL', 'bad-json'], ['miss:name', 'no-name']]);
const models = { commit, scaffold, config };
const GOOD = JSON.stringify({ name: 'a', version: '1.0.0' });
const task = { brief: 'A python tool', config: GOOD, changes: ['fix crash', 'add thing', 'docs update'] };
const truth = { scaffold: 'python-cli', defect: 'ok', types: ['fix', 'feat', 'docs'] };

test('classify', () => {
  assert.deepEqual(Object.keys(classify('commit', commit, 'fix x')).sort(), ['label', 'margin', 'p']);
  assert.equal(classify('commit', commit, 'fix x').label, 'fix');
  assert.equal(classify('commit', commit, 'add y').label, 'feat');
  assert.equal(classify('config', config, '{').label, 'bad-json');
  assert.equal(classify('config', config, GOOD).label, 'ok');
  assert.equal(classify('nope', commit, 'x'), null);
  assert.equal(classify('commit', null, 'x'), null);
  assert.equal(classify('commit', undefined, 'x'), null);
  assert.equal(classify('config', config, '{}').label, 'no-name');
  assert.equal(classify('commit', { K: 9, D, scale: 1, bias: new Int8Array(9), w: new Int8Array(9 * D) }, 'x'), null);
  assert.ok(classify('commit', commit, 'fix x').p > 0.99);
});
test('a perfect run completes, every wire carries, artifacts equal the truth', () => {
  const r = runBuild(task, models, { commit: 0.5, scaffold: 0.5, config: 0.5 });
  assert.equal(r.complete, true);
  assert.deepEqual(r.answers, { types: ['fix', 'feat', 'docs'], scaffold: 'python-cli', defect: 'ok' });
  assert.deepEqual(r.raw, r.answers);
  assert.deepEqual(r.artifacts, expectedArtifacts(truth));
  assert.equal(r.steps.length, 5);
  assert.deepEqual(r.steps.map((s) => s.step), ['commit#0', 'commit#1', 'commit#2', 'scaffold', 'config']);
  assert.ok(r.steps.every((s) => s.verdict === 'ACCEPT' && s.findings.length === 0));
  assert.equal(r.steps[3].input, 'A python tool');
  assert.equal(r.steps[0].lane, 'commit');
  assert.deepEqual(r.wires.map((w) => w.edge).sort((a, b) => a - b), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  assert.ok(r.wires.every((w) => w.ok));
  assert.equal(r.wires[0].name, 'featurize>femto-commit');
  assert.equal(r.artifacts.release.bump, 'minor');
  assert.equal(r.artifacts.manifest.status, 'valid');
});
test('the gate defers a wrong femto: nothing downstream consumes it', () => {
  const liar = mk('config', [['PARSEFAIL', 'ok']]);
  const r = runBuild({ ...task, config: '{' }, { ...models, config: liar });
  assert.equal(r.complete, false);
  assert.equal(r.answers.defect, null);
  assert.equal(r.raw.defect, 'ok');
  assert.equal(r.artifacts, null);
  assert.deepEqual(r.steps[4].findings, ['oracle-disagrees']);
  assert.equal(r.steps[4].verdict, 'REJECT');
  assert.deepEqual(r.wires.map((w) => w.edge).sort((a, b) => a - b), [0, 1, 2, 3, 4, 5, 9, 10]);
});
test('a rejected commit defers the release but keeps what was accepted', () => {
  const r = runBuild({ ...task, changes: ['fix crash', 'weak thing', 'add thing'] }, models, { commit: 0.5 });
  assert.deepEqual(r.answers.types, ['fix', null, 'feat']);
  assert.equal(r.raw.types[1], 'chore');
  assert.equal(r.steps[1].verdict, 'REJECT');
  assert.deepEqual(r.steps[1].findings, ['low-margin']);
  assert.equal(r.complete, false);
  assert.equal(r.artifacts, null);
  assert.deepEqual(r.wires.map((w) => w.edge).sort((a, b) => a - b), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].filter((e) => true));
});
test('every commit rejected: no types, scaffold still builds', () => {
  const r = runBuild(task, models, { commit: 1.1 });
  assert.deepEqual(r.answers.types, [null, null, null]);
  assert.equal(r.complete, false);
  assert.deepEqual(r.wires.map((w) => w.edge).sort((a, b) => a - b), [0, 1, 2, 5, 6, 7, 8, 9, 10, 11]);
});
test('scaffold rejected: no files, no manifest', () => {
  const r = runBuild({ ...task, brief: 'A static python page' }, models, {});
  assert.equal(r.complete, false);
  assert.equal(r.answers.scaffold, null);
  assert.deepEqual(r.steps[3].findings, ['language-contradiction']);
  assert.deepEqual(r.wires.map((w) => w.edge).sort((a, b) => a - b), [0, 1, 2, 4, 7, 10]);
});
test('a defective config is a finished build, with the bump on hold', () => {
  const r = runBuild({ ...task, config: '{}' }, models, {});
  assert.equal(r.answers.defect, 'no-name');
  assert.equal(r.complete, true);
  assert.equal(r.artifacts.release.bump, 'hold');
  assert.deepEqual(r.artifacts.manifest, { status: 'defect', file: 'pyproject.toml', defect: 'no-name' });
  assert.deepEqual(r.artifacts, expectedArtifacts({ scaffold: 'python-cli', defect: 'no-name', types: ['fix', 'feat', 'docs'] }));
});
test('never throws on garbage', () => {
  for (const t of [null, undefined, 5, {}, { brief: 5, config: null, changes: 'x' }, { changes: [] }]) {
    const r = runBuild(t, models, {});
    assert.equal(r.complete, false); assert.equal(r.artifacts, null);
  }
  assert.equal(runBuild(task, null, null).complete, false);
  assert.equal(runBuild(task, {}, {}).complete, false);
  assert.equal(runBuild({ ...task, changes: [] }, models, {}).complete, false);
});
test('expectedArtifacts and score', () => {
  assert.equal(expectedArtifacts({ scaffold: 'nope', defect: 'ok', types: [] }), null);
  const e = expectedArtifacts(truth);
  assert.equal(e.release.changelog, '- feat: 1\n- fix: 1\n- docs: 1');
  assert.deepEqual(score({ types: ['fix', 'feat', 'docs'], scaffold: 'python-cli', defect: 'ok' }, truth), { commit: [true, true, true], scaffold: true, config: true, correct: 5, total: 5, strict: true });
  assert.deepEqual(score({ types: ['fix', null, 'chore'], scaffold: null, defect: 'ok' }, truth), { commit: [true, false, false], scaffold: false, config: true, correct: 2, total: 5, strict: false });
  assert.deepEqual(score(null, truth), { commit: [false, false, false], scaffold: false, config: false, correct: 0, total: 5, strict: false });
  assert.deepEqual(score({ types: 'x' }, truth).commit, [false, false, false]);
  assert.equal(score({ types: ['fix', 'feat', 'docs'], scaffold: 'python-cli', defect: 'bad-name' }, truth).strict, false);
  assert.equal(score({ types: ['fix', 'feat'], scaffold: 'python-cli', defect: 'ok' }, truth).correct, 4);
  assert.equal(score({ types: [], scaffold: 'x', defect: 'y' }, { types: [], scaffold: 'x', defect: 'y' }).strict, true);
});

// ---------------- round 6: a router reads the TEXT through other views ----------------
test('classify passes the text to a router whose members read the order view', () => {
  const DM = 4096, labels = LANE_LABELS.commit, K = labels.length;
  const w = new Int8Array(K * DM);
  w[labels.indexOf('fix') * DM + (fnv1a('p0:fix') % DM)] = 120; // the ORDER view: 'fix' as the FIRST word
  const member = { K, D: DM, scale: 0.1, bias: new Int8Array(K), w };
  const router = { K, D: DM, coast: 0.15, views: [1], members: [member] };
  assert.equal(classify('commit', router, 'fix the parser').label, 'fix');
  assert.notEqual(classify('commit', router, 'the parser fix').label, 'fix'); // the same words in another order
  const again = unpack(pack(router));
  assert.equal(classify('commit', again, 'fix the parser').label, 'fix');
  assert.equal(classify('commit', { ...router, views: [9] }, 'fix the parser'), null); // a broken router answers nothing
  assert.equal(classify('commit', router, 42), null);
  const out = runBuild({ brief: 'A python tool', config: GOOD, changes: ['fix crash', 'the crash fix', 'add thing'] }, { ...models, commit: router }, {});
  assert.equal(out.answers.types[0], 'fix'); assert.notEqual(out.answers.types[1], 'fix');
});

// ---------------- round 9: vertex 7 answers the decisions handed across the face ----------------
const v7 = (label, p = 0.9, margin = 0.8) => ({ label, p, margin });
test('a decision handed to vertex 7 takes its answer through the same gate; the femto raw answer is kept', () => {
  const r = runBuild({ ...task, changes: ['fix crash', 'weak thing', 'add thing'] }, models, { commit: 0.5 }, { commit: [undefined, v7('refactor')] });
  assert.deepEqual(r.answers.types, ['fix', 'refactor', 'feat']); // the femto's low-margin 'chore' was rejected; vertex 7's answer is accepted
  assert.equal(r.raw.types[1], 'chore');
  assert.deepEqual(r.steps.map((s) => s.by), ['femto', 'vertex7', 'femto', 'femto', 'femto']);
  assert.equal(r.steps[1].verdict, 'ACCEPT'); assert.deepEqual(r.steps[1].out, v7('refactor'));
  assert.equal(r.complete, true);
  const low = runBuild(task, models, { commit: 0.85 }, { commit: [v7('perf', 0.9, 0.8)] }); // vertex 7's own margin under the floor: the gate still refuses it
  assert.equal(low.answers.types[0], null); assert.deepEqual(low.steps[0].findings, ['low-margin']);
});
test('vertex 7 can overrule an accepted femto answer (an entropy hand-off), and a malformed or missing answer is deferred', () => {
  const r = runBuild(task, models, {}, { commit: [v7('perf'), null, { label: 'nope', p: 1, margin: 1 }] });
  assert.deepEqual(r.answers.types, ['perf', null, null]);
  assert.deepEqual(r.raw.types, ['fix', 'feat', 'docs']);
  assert.deepEqual(r.steps.slice(0, 3).map((s) => s.findings), [[], ['malformed-output'], ['malformed-output']]);
  assert.deepEqual(r.steps.slice(0, 3).map((s) => s.by), ['vertex7', 'vertex7', 'vertex7']);
});
test('the scaffold and config hand-offs go through their own checks', () => {
  const s = runBuild({ ...task, brief: 'A static python page' }, models, {}, { scaffold: v7('python-cli') });
  assert.equal(s.answers.scaffold, 'python-cli'); assert.equal(s.steps[3].by, 'vertex7');
  const bad = runBuild({ ...task, brief: 'A python tool' }, models, {}, { scaffold: v7('react-spa') });
  assert.equal(bad.answers.scaffold, null); assert.deepEqual(bad.steps[3].findings, ['language-contradiction']);
  const c = runBuild({ ...task, config: '{' }, models, {}, { config: v7('ok') });
  assert.equal(c.answers.defect, null); assert.deepEqual(c.steps[4].findings, ['oracle-disagrees']); assert.equal(c.steps[4].by, 'vertex7');
  assert.equal(runBuild({ ...task, config: '{' }, models, {}, { config: v7('bad-json') }).answers.defect, 'bad-json');
});
test('no hand-off, or a hand-off that is not an object, is exactly the closed build', () => {
  const closed = runBuild(task, models, {});
  for (const h of [undefined, null, 5, 'x', { commit: 'fix' }, { commit: [] }, {}]) {
    const r = runBuild(task, models, {}, h);
    assert.deepEqual(r.answers, closed.answers); assert.deepEqual(r.artifacts, closed.artifacts);
    assert.ok(r.steps.every((x) => x.by === 'femto'));
  }
});
