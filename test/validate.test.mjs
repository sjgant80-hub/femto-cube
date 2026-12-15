import test from 'node:test';
import assert from 'node:assert/strict';
import { validate, DEFECTS } from '../src/validate.mjs';
const J = (o) => JSON.stringify(o);
const base = { name: 'my-pkg', version: '1.2.3' };
test('ok', () => {
  assert.equal(validate(J(base)), 'ok');
  assert.equal(validate(J({ ...base, scripts: { a: 'b' }, dependencies: { x: '^1' }, devDependencies: { y: '2' }, type: 'module' })), 'ok');
  assert.equal(validate(J({ ...base, type: 'commonjs' })), 'ok');
  assert.equal(validate(J({ name: '@scope/pkg.js', version: '0.0.1-beta.1+build.5' })), 'ok');
  assert.equal(validate(J({ name: '~tilde', version: '10.20.30' })), 'ok');
  assert.equal(validate(J({ name: 'a'.repeat(214), version: '1.0.0' })), 'ok');
  assert.equal(validate(J({ name: 'a-b_c.d'.replace('_', '-'), version: '1.0.0-rc.1' })), 'ok');
  assert.equal(validate(J({ ...base, scripts: {}, dependencies: {} })), 'ok');
});
test('bad-json', () => {
  for (const t of ['{', '', '{"a":1,}', "{'a':1}", '[1]', '"s"', 'null', '3', 'true']) assert.equal(validate(t), 'bad-json', t);
});
test('names', () => {
  assert.equal(validate(J({ version: '1.0.0' })), 'no-name');
  for (const n of ['', 'My-Pkg', 'my pkg', '.hidden', '_under', 5, null, ['a'], 'a'.repeat(215), '@scope/', '@/x', '@Scope/pkg', 'a/b', 'a@b'])
    assert.equal(validate(J({ name: n, version: '1.0.0' })), 'bad-name', String(n));
});
test('versions', () => {
  assert.equal(validate(J({ name: 'a' })), 'no-version');
  for (const v of ['1.0', 'v1.0.0', 'latest', '1.x', 2, null, '01.0.0', '1.0.0-', '1.0.0.0', '1.0.0+', '-1.0.0', ' 1.0.0', '1.0.0 ', '1.0.0-a..b'])
    assert.equal(validate(J({ name: 'a', version: v })), 'bad-version', String(v));
});
test('scripts / deps / type', () => {
  for (const s of ['x', ['a'], null, { a: 1 }, { a: null }, { a: { b: 'c' } }, 5]) assert.equal(validate(J({ ...base, scripts: s })), 'bad-scripts', J(s));
  for (const k of ['dependencies', 'devDependencies']) for (const d of ['x', ['a'], null, { a: 1 }, { a: ['b'] }, 3]) assert.equal(validate(J({ ...base, [k]: d })), 'bad-deps', k + J(d));
  for (const t of ['esm', 'Module', 1, null, '']) assert.equal(validate(J({ ...base, type: t })), 'bad-type', String(t));
});
test('order of defects is fixed', () => {
  assert.equal(validate(J({ name: 'Bad', version: 'x', scripts: 1 })), 'bad-name');
  assert.equal(validate(J({ name: 'good', version: 'x', scripts: 1 })), 'bad-version');
  assert.equal(validate(J({ name: 'good', version: '1.0.0', scripts: 1, dependencies: 1, type: 'x' })), 'bad-scripts');
  assert.equal(validate(J({ name: 'good', version: '1.0.0', dependencies: 1, type: 'x' })), 'bad-deps');
  assert.equal(validate(J({ name: 'good', version: '1.0.0', devDependencies: 1, type: 'x' })), 'bad-deps');
  assert.equal(validate(J({ version: 'x' })), 'no-name');
  assert.equal(validate(J({ name: 'good', scripts: 1 })), 'no-version');
});
test('every verdict is a known defect; never throws', () => {
  for (const t of [undefined, null, 5, {}, [], () => 1, Symbol.iterator.toString()]) assert.ok(DEFECTS.includes(validate(t)));
});
