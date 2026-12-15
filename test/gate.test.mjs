import test from 'node:test';
import assert from 'node:assert/strict';
import { judge, LANE_LABELS } from '../src/gate.mjs';

const out = (label, p = 0.9, margin = 0.8) => ({ label, p, margin });
test('label sets are closed and sized as sealed', () => {
  assert.equal(LANE_LABELS.commit.length, 8); assert.equal(LANE_LABELS.scaffold.length, 8); assert.equal(LANE_LABELS.config.length, 9);
  for (const l of Object.values(LANE_LABELS)) assert.equal(new Set(l).size, l.length);
});
test('malformed output and unknown lane are refused', () => {
  assert.deepEqual(judge('nope', 'x', out('fix')), { verdict: 'REJECT', findings: ['unknown-lane'] });
  for (const bad of [null, undefined, 5, 'fix', {}, out('xx'), out('fix', NaN), out('fix', 1.5), out('fix', -0.1), out('fix', 0.9, NaN), out('fix', 0.9, 2), out('fix', 0.9, -1), out('fix', '0.9'), out('fix', 0.9, '0.5'), { label: 'fix', p: 0.9 }, { label: 'fix', margin: 0.5 }]) {
    assert.deepEqual(judge('commit', 'x', bad), { verdict: 'REJECT', findings: ['malformed-output'] }, JSON.stringify(bad));
  }
  assert.equal(judge('commit', 'x', out('fix', 0, 0)).verdict, 'ACCEPT');
  assert.equal(judge('commit', 'x', out('fix', 1, 1)).verdict, 'ACCEPT');
  assert.equal(judge('commit', 'x', out('ok')).verdict, 'REJECT');
  for (const l of LANE_LABELS.commit) assert.equal(judge('commit', 'x', out(l)).verdict, 'ACCEPT');
});
test('confidence floor: margin below tau refuses, at tau accepts', () => {
  assert.deepEqual(judge('commit', 'x', out('fix', 0.9, 0.3), 0.31), { verdict: 'REJECT', findings: ['low-margin'] });
  assert.deepEqual(judge('commit', 'x', out('fix', 0.9, 0.3), 0.3), { verdict: 'ACCEPT', findings: [] });
  assert.deepEqual(judge('commit', 'x', out('fix', 0.9, 0.3)), { verdict: 'ACCEPT', findings: [] });
  assert.deepEqual(judge('commit', 'x', out('fix', 0.9, 0)), { verdict: 'ACCEPT', findings: [] });
});
test('config lane: the exact validator must agree', () => {
  const ok = JSON.stringify({ name: 'a', version: '1.0.0' });
  assert.deepEqual(judge('config', ok, out('ok')), { verdict: 'ACCEPT', findings: [] });
  assert.deepEqual(judge('config', ok, out('bad-name')), { verdict: 'REJECT', findings: ['oracle-disagrees'] });
  assert.deepEqual(judge('config', '{', out('bad-json')), { verdict: 'ACCEPT', findings: [] });
  assert.deepEqual(judge('config', '{', out('ok')), { verdict: 'REJECT', findings: ['oracle-disagrees'] });
  assert.deepEqual(judge('config', '{', out('ok', 0.9, 0.1), 0.5), { verdict: 'REJECT', findings: ['low-margin', 'oracle-disagrees'] });
  assert.deepEqual(judge('commit', ok, out('fix')), { verdict: 'ACCEPT', findings: [] });
});
test('scaffold lane: a python/javascript contradiction is refused', () => {
  assert.deepEqual(judge('scaffold', 'A CLI in python with argparse', out('python-cli')), { verdict: 'ACCEPT', findings: [] });
  assert.deepEqual(judge('scaffold', 'A CLI in python with argparse', out('node-cli')), { verdict: 'REJECT', findings: ['language-contradiction'] });
  assert.deepEqual(judge('scaffold', 'A react dashboard with typescript', out('python-api')), { verdict: 'REJECT', findings: ['language-contradiction'] });
  assert.deepEqual(judge('scaffold', 'A react dashboard with typescript', out('react-spa')), { verdict: 'ACCEPT', findings: [] });
  assert.deepEqual(judge('scaffold', 'A python script and an npm package', out('python-lib')), { verdict: 'ACCEPT', findings: [] });
  assert.deepEqual(judge('scaffold', 'A python script and an npm package', out('node-lib')), { verdict: 'ACCEPT', findings: [] });
  assert.deepEqual(judge('scaffold', 'A brochure website', out('static-site')), { verdict: 'ACCEPT', findings: [] });
  assert.deepEqual(judge('scaffold', 'A brochure website', out('python-cli')), { verdict: 'ACCEPT', findings: [] });
  assert.deepEqual(judge('scaffold', 'Flask API', out('static-site')), { verdict: 'REJECT', findings: ['language-contradiction'] });
  assert.deepEqual(judge('scaffold', 'uses npx and express', out('python-api')), { verdict: 'REJECT', findings: ['language-contradiction'] });
  assert.deepEqual(judge('scaffold', 'Node.js tool', out('python-cli')), { verdict: 'REJECT', findings: ['language-contradiction'] });
  for (const w of ['python', 'pip', 'pypi', 'flask', 'fastapi', 'django', 'pydantic', 'uvicorn', 'pytest', 'pipx', 'argparse', 'typer']) assert.equal(judge('scaffold', 'x ' + w + ' y', out('node-lib')).verdict, 'REJECT', w);
  for (const w of ['node', 'nodejs', 'node.js', 'npm', 'npx', 'javascript', 'typescript', 'express', 'fastify', 'koa', 'react', 'redux', 'vite', 'jsx', 'tsx']) assert.equal(judge('scaffold', 'x ' + w + ' y', out('python-lib')).verdict, 'REJECT', w);
  assert.equal(judge('scaffold', 'pythonic things', out('node-lib')).verdict, 'ACCEPT');
  assert.equal(judge('scaffold', 'PYTHON', out('node-lib')).verdict, 'REJECT');
  assert.equal(judge('scaffold', 12, out('node-lib')).verdict, 'ACCEPT');
});
