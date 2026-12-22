// vertex7-loader.test.mjs — the page's one network file (page/vertex7.js), run for real in Node against a stand-in vertex-7 repository in a temp folder:
// a manifest, one model part, a tokenizer stub and a stand-in onnxruntime module whose session returns chosen logits. It exercises load() (fetch, cache, assemble, sha-256) and answer() (the lane's logits,
// the class offsets in the balanced class mix, none in the as-trained mix or for the scaffold lane). Round 13 added one statement to answer() after the seal; this is the test that statement never had.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { shiftLogits } from '../src/calib.mjs';
import { LANE_LABELS } from '../src/gate.mjs';

const SEALED = JSON.parse(fs.readFileSync(new URL('../tools/sealed-r13.json', import.meta.url), 'utf8'));
const V7_OFFSETS = SEALED.offsets.v7;
const CLS = LANE_LABELS.commit;
// logits chosen so the offsets flip the answer: raw top is fix (index 1, offset -0.581), shifted top is perf (index 7, offset +1.204)
const COMMIT_Z = [0.2, 2.0, 0.1, 0.1, 0.1, 0.1, 0.1, 1.0];
const SCAFFOLD_Z = [0.1, 0.2, 3.0, 0.1, 0.1, 0.1, 0.1, 0.1];

function standIn(root, { badSha = false } = {}) {
  const v7 = path.join(root, 'femto-cube-vertex7');
  fs.mkdirSync(path.join(v7, 'model'), { recursive: true }); fs.mkdirSync(path.join(v7, 'ort'), { recursive: true }); fs.mkdirSync(path.join(v7, 'tok'), { recursive: true });
  const model = Buffer.from(Array.from({ length: 4096 }, (_, i) => (i * 31 + 7) & 255));
  fs.writeFileSync(path.join(v7, 'model', 'v7-int8.part0'), model.subarray(0, 2500)); fs.writeFileSync(path.join(v7, 'model', 'v7-int8.part1'), model.subarray(2500));
  fs.writeFileSync(path.join(v7, 'tok', 'vocab.json'), '{}'); fs.writeFileSync(path.join(v7, 'tok', 'merges.txt'), '');
  fs.writeFileSync(path.join(v7, 'ort', 'ort.fake.mjs'), `
    export const env = { wasm: {} };
    export class Tensor { constructor(type, data, dims) { this.type = type; this.data = data; this.dims = dims; } }
    export const InferenceSession = { create: async (buf) => ({ bytes: buf.length, run: async (feeds) => ({ commit: { data: Float32Array.from(${JSON.stringify(COMMIT_Z)}) }, scaffold: { data: Float32Array.from(${JSON.stringify(SCAFFOLD_Z)}) } }) }) };`);
  const sha = badSha ? '0'.repeat(64) : createHash('sha256').update(model).digest('hex');
  fs.writeFileSync(path.join(v7, 'manifest.json'), JSON.stringify({ what: 'stand-in', ort: 'ort/ort.fake.mjs', parts: ['model/v7-int8.part0', 'model/v7-int8.part1'], bytes: model.length, sha256: sha, vocab: 'tok/vocab.json', merges: 'tok/merges.txt', maxlen: { commit: 288, scaffold: 64 } }));
  return pathToFileURL(path.join(root, 'femto-cube') + path.sep).href;
}

let seq = 0;
async function loadLoader(root, mix, opts) {
  const href = standIn(root, opts), store = new Map();
  Object.assign(globalThis, {
    location: { href },
    caches: { open: async () => ({ match: async (u) => (store.has(u) ? store.get(u).clone() : undefined), put: async (u, r) => { store.set(u, r); } }), delete: async () => { store.clear(); return true; } },
    fetch: async (u) => { const p = fileURLToPath(u); return fs.existsSync(p) ? new Response(fs.readFileSync(p)) : new Response('', { status: 404 }); },
  });
  globalThis.window = { FC_M: { bpe: { makeTokenizer: () => ({ encode: () => [101, 102, 103] }) }, gate: { LANE_LABELS }, calib: { shiftLogits } }, FC_DATA: { offsets: { v7: V7_OFFSETS } }, ...(mix === undefined ? {} : { FC_MIX: { get: () => mix } }) };
  // the page file is a classic script (an IIFE): run a copy of its exact text as a fresh module per case, so each case gets its own state
  const copy = path.join(root, `vertex7-case-${++seq}.mjs`);
  fs.copyFileSync(fileURLToPath(new URL('../page/vertex7.js', import.meta.url)), copy);
  await import(pathToFileURL(copy).href);
  return globalThis.window.FC_V7;
}

test('the loader assembles the model from its parts, checks the sha-256 and answers a commit with vertex 7\'s offsets in the balanced class mix', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'v7-loader-'));
  try {
    const V7 = await loadLoader(root, 'balanced');
    const st = await V7.load();
    assert.equal(st.status, 'ready', st.error || '');
    const a = await V7.answer('commit', 'make the cache faster');
    const want = shiftLogits(COMMIT_Z, V7_OFFSETS);
    assert.equal(a.label, CLS[want.top]); assert.equal(a.label, 'perf'); assert.ok(Math.abs(a.p - want.p) < 1e-9); assert.ok(Math.abs(a.margin - want.margin) < 1e-9); assert.equal(a.probs.length, 8);
    assert.ok(Math.abs(a.probs.reduce((s, v) => s + v, 0) - 1) < 1e-9);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('as trained: the same logits, no offsets, the raw softmax answers', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'v7-loader-'));
  try {
    const V7 = await loadLoader(root, 'as-trained');
    assert.equal((await V7.load()).status, 'ready');
    const a = await V7.answer('commit', 'make the cache faster'), want = shiftLogits(COMMIT_Z, null);
    assert.equal(a.label, 'fix'); assert.equal(a.label, CLS[want.top]); assert.ok(Math.abs(a.p - want.p) < 1e-9);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('without a class-mix setting the page behaves as balanced (the default), and the scaffold lane is never shifted', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'v7-loader-'));
  try {
    const V7 = await loadLoader(root, undefined);
    assert.equal((await V7.load()).status, 'ready');
    assert.equal((await V7.answer('commit', 'x')).label, 'perf');
    const s = await V7.answer('scaffold', 'a command line tool'), want = shiftLogits(SCAFFOLD_Z, null);
    assert.equal(s.label, LANE_LABELS.scaffold[want.top]); assert.ok(Math.abs(s.p - want.p) < 1e-9);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('a model that does not match its sha-256 is refused, not used', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'v7-loader-'));
  try {
    const V7 = await loadLoader(root, 'balanced', { badSha: true });
    const st = await V7.load();
    assert.equal(st.status, 'error'); assert.match(st.error, /did not arrive whole/);
    assert.equal(await V7.answer('commit', 'x'), null);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
