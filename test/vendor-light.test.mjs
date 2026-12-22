import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import * as light from '../vendor/light/codec.mjs';

const src = JSON.parse(fs.readFileSync(new URL('../vendor/light/SOURCE.json', import.meta.url), 'utf8'));
const sha = (f) => createHash('sha256').update(fs.readFileSync(new URL('../vendor/light/' + f, import.meta.url))).digest('hex');

test('the vendored LIGHT codec is byte for byte the pinned source (Thomas Frumkin\'s LIGHT, konomi-tongue light/)', () => {
  for (const [f, h] of Object.entries(src.files)) assert.equal(sha(f), h, f);
  assert.ok(/Thomas Frumkin/.test(fs.readFileSync(new URL('../vendor/light/NOTICE', import.meta.url), 'utf8')));
});

test('LIGHT round-trips a femto body byte for byte, without a dictionary, as the coded sedenion file uses it', () => {
  let s = 20261222; const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (const n of [0, 1, 7, 300, 4096]) {
    const b = Uint8Array.from({ length: n }, () => 16 * (Math.floor(rnd() * 5) - 2) & 255), e = light.encode(b, null), d = light.decode(e.bytes, null);
    assert.ok(e.ok && d.ok); assert.deepEqual([...d.bytes], [...b]);
    if (n >= 300) assert.ok(e.bytes.length < 0.5 * n); // five levels cost under four bits a byte
  }
  assert.equal(light.decode(Uint8Array.from([1, 2, 3]), null).ok, false);
});
