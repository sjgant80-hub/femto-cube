// v7-answers.mjs — ROUND 9. Runs VERTEX 7 exactly as it ships: the int8 ONNX file (out/teacher/v7-int8.onnx, quantised on the GPU pod) fed by src/bpe.mjs (the page's own tokenizer),
// on the laptop CPU with onnxruntime-node. Writes out/vertex7-answers.json: logits per item id for the commit and scaffold validation and test sets and round 8's frozen test.
// The scorer reads these; the page computes the same thing in the browser with onnxruntime-web. usage: node tools/v7-answers.mjs [ortDir]
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { makeTokenizer } from '../src/bpe.mjs';
const require = createRequire(process.argv[2] ? process.argv[2] + '/' : 'C:/Users/sjgan/fc-ort/');
const ort = require('onnxruntime-node');
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const tok = makeTokenizer(J('out/teacher/tok/vocab.json'), fs.readFileSync('out/teacher/tok/merges.txt', 'utf8'));
const MAX = { commit: 288, scaffold: 64 };
const sess = await ort.InferenceSession.create('out/teacher/v7-int8.onnx', { intraOpNumThreads: 10, graphOptimizationLevel: 'all' });
async function run(lane, rows) {
  const out = {}, B = 8, order = rows.map((r, i) => i).sort((a, b) => rows[a].text.length - rows[b].text.length);
  for (let i = 0; i < order.length; i += B) {
    const idx = order.slice(i, i + B), ids = idx.map((j) => tok.encode(rows[j].text, MAX[lane])), L = Math.max(...ids.map((x) => x.length));
    const flat = new BigInt64Array(idx.length * L).fill(1n), mask = new BigInt64Array(idx.length * L);
    ids.forEach((x, b) => x.forEach((v, t) => { flat[b * L + t] = BigInt(v); mask[b * L + t] = 1n; }));
    const res = await sess.run({ input_ids: new ort.Tensor('int64', flat, [idx.length, L]), attention_mask: new ort.Tensor('int64', mask, [idx.length, L]) }, [lane]);
    const K = res[lane].dims[1], d = res[lane].data;
    idx.forEach((j, b) => { out[rows[j].id] = Array.from(d.slice(b * K, b * K + K), (v) => Math.round(v * 1000) / 1000); });
    if (i % 400 === 0) console.error(lane, i, '/', rows.length);
  }
  return out;
}
const sets = {
  'commit-val': ['commit', J('data/commit-val.json')], 'commit-test': ['commit', J('data/commit-test.json')], 'commit-r8test': ['commit', J('data/r8-commit-test.json')],
  'scaffold-val': ['scaffold', J('data/scaffold-val.json').map((r, i) => ({ id: 'sv' + i, ...r }))], 'scaffold-test': ['scaffold', J('data/scaffold-test-flat.json')],
};
const res = {}, t0 = Date.now();
for (const [name, [lane, rows]] of Object.entries(sets)) res[name] = await run(lane, rows);
fs.writeFileSync('out/vertex7-answers.json', JSON.stringify({ at: new Date().toISOString(), model: 'out/teacher/v7-int8.onnx', runtime: 'onnxruntime-node ' + (ort.env.versions ? ort.env.versions.common : ''), maxlen: MAX, seconds: Math.round((Date.now() - t0) / 1000), ...res }));
console.log('done', Object.fromEntries(Object.entries(res).map(([k, v]) => [k, Object.keys(v).length])), Math.round((Date.now() - t0) / 1000), 's');
