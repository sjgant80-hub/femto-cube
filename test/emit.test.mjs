import test from 'node:test';
import assert from 'node:assert/strict';
import { FILES, MANIFEST_FILE, changelog, template, bump, manifest, assemble } from '../src/emit.mjs';
import { LANE_LABELS } from '../src/gate.mjs';

test('every scaffold has files and a manifest file', () => {
  assert.deepEqual(Object.keys(FILES).sort(), [...LANE_LABELS.scaffold].sort());
  assert.deepEqual(Object.keys(MANIFEST_FILE).sort(), [...LANE_LABELS.scaffold].sort());
  for (const k of LANE_LABELS.scaffold) assert.ok(FILES[k].includes(MANIFEST_FILE[k]), k);
});
test('changelog counts in canonical order', () => {
  assert.equal(changelog(['fix', 'feat', 'fix']), '- feat: 1\n- fix: 2');
  assert.equal(changelog(['perf', 'chore', 'docs', 'docs']), '- docs: 2\n- chore: 1\n- perf: 1');
  assert.equal(changelog([]), '');
  assert.equal(changelog(null), '');
  assert.equal(changelog(['nope']), '');
  assert.equal(changelog(LANE_LABELS.commit), LANE_LABELS.commit.map((t) => `- ${t}: 1`).join('\n'));
});
test('template: scaffold files plus a changelog', () => {
  const t = template('node-cli', ['feat']);
  assert.deepEqual(t.map((f) => f.path), [...FILES['node-cli'], 'CHANGELOG.md']);
  assert.equal(t[t.length - 1].body, '- feat: 1');
  assert.equal(t[0].body, undefined);
  assert.equal(template('nope', []), null);
  assert.equal(template(undefined, []), null);
  assert.equal(template('static-site', []).length, FILES['static-site'].length + 1);
  assert.equal(template('constructor', []), null);
});
test('bump', () => {
  assert.equal(bump(['feat', 'fix'], 'ok'), 'minor');
  assert.equal(bump(['fix'], 'ok'), 'patch');
  assert.equal(bump(['perf'], 'ok'), 'patch');
  assert.equal(bump(['docs', 'test', 'chore', 'refactor', 'ci-build'], 'ok'), 'none');
  assert.equal(bump([], 'ok'), 'none');
  assert.equal(bump(null, 'ok'), 'none');
  assert.equal(bump(['feat'], 'bad-name'), 'hold');
  assert.equal(bump(['feat'], undefined), 'hold');
  assert.equal(bump([], 'bad-json'), 'hold');
});
test('manifest', () => {
  assert.deepEqual(manifest('python-api', 'ok'), { status: 'valid', file: 'pyproject.toml' });
  assert.deepEqual(manifest('react-spa', 'bad-version'), { status: 'defect', file: 'package.json', defect: 'bad-version' });
  assert.deepEqual(manifest('static-site', 'ok'), { status: 'valid', file: 'index.html' });
  assert.equal(manifest('nope', 'ok'), null);
  assert.equal(manifest('toString', 'ok'), null);
});
test('assemble', () => {
  assert.deepEqual(assemble([{ path: 'a' }, { path: 'b', body: 'x' }], { bump: 'none', changelog: '' }, { status: 'valid', file: 'a' }),
    { files: ['a', 'b'], release: { bump: 'none', changelog: '' }, manifest: { status: 'valid', file: 'a' } });
});
