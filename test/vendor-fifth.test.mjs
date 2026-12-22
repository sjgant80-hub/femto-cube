import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';

const R = (f) => new URL('../' + f, import.meta.url);
const sha = (f) => createHash('sha256').update(fs.readFileSync(R(f))).digest('hex');
const pin = JSON.parse(fs.readFileSync(R('vendor/fifth-number/PIN.json'), 'utf8'));
const NAMES = ['cd', 'rat', 'rng', 'zerodiv', 'seam', 'value', 'quasi'];

test('the vendored fifth-number kernels are byte for byte what the pin says', () => {
  assert.deepEqual(Object.keys(pin.files), NAMES);
  assert.deepEqual(Object.keys(pin.tests), NAMES);
  for (const k of NAMES) { assert.equal(sha(`vendor/fifth-number/src/${k}.mjs`), pin.files[k], k); assert.equal(sha(`vendor/fifth-number/tests/${k}.test.mjs`), pin.tests[k], k + ' test'); }
  assert.equal(pin.commit.length, 40);
});

test('and, where the sibling repository is on this machine, byte for byte what it holds', { skip: !fs.existsSync('C:/Users/sjgan/fifth-number/src/cd.mjs') }, () => {
  for (const k of NAMES) assert.equal(Buffer.compare(fs.readFileSync(R(`vendor/fifth-number/src/${k}.mjs`)), fs.readFileSync(`C:/Users/sjgan/fifth-number/src/${k}.mjs`)), 0, k);
});

test('the sedenion femto imports only the vendored kernels (the algebra, and in round 12 the LIGHT codec) and the featurizer', () => {
  const src = fs.readFileSync(R('src/sedenion.mjs'), 'utf8');
  const imports = [...src.matchAll(/^import .* from '([^']+)';$/gm)].map((m) => m[1]).sort();
  assert.deepEqual(imports, ['../vendor/fifth-number/src/cd.mjs', '../vendor/fifth-number/src/quasi.mjs', '../vendor/fifth-number/src/seam.mjs', '../vendor/fifth-number/src/zerodiv.mjs', '../vendor/light/codec.mjs', './featurize.mjs']);
});
