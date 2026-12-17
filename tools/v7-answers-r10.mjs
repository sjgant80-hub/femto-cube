// v7-answers-r10.mjs — ROUND 10 (round 9's tools/v7-answers.mjs, the same run; env V7_DIR = the model folder (default out/teacher: round 10's vertex 7; data/raw/r9/teacher-r9 = round 9's), V7_OUT = the output file, V7_SETS = a comma list of sets). Runs VERTEX 7 exactly as it ships: the int8 ONNX file (out/teacher/v7-int8.onnx, quantised on the GPU pod) fed by src/bpe.mjs (the page's own tokenizer),
// on the laptop CPU with onnxruntime-node, ONE RECORD AT A TIME exactly as the page runs it (int8 dynamic quantisation scales activations per run, so a batch would shift the answers). Writes out/vertex7-answers.json: logits per item id for the commit and scaffold validation and test sets and round 8's frozen test.
// The scorer reads these; the page computes the same thing in the browser with onnxruntime-web. usage: node tools/v7-answers.mjs [ortDir]
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { makeTokenizer } from '../src/bpe.mjs';
const require = createRequire(process.argv[2] ? process.argv[2] + '/' : 'C:/Users/sjgan/fc-ort/');
const ort = require('onnxruntime-node');
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const DIR = process.env.V7_DIR || 'out/teacher', OUTF = process.env.V7_OUT || 'out/vertex7-answers.json';
const tok = makeTokenizer(J(DIR + '/tok/vocab.json'), fs.readFileSync(DIR + '/tok/merges.txt', 'utf8'));
const MAX = { commit: 288, scaffold: 64 };
const sess = await ort.InferenceSession.create(DIR + '/v7-int8.onnx', { intraOpNumThreads: 10, graphOptimizationLevel: 'all' });
async function run(lane, rows) {
  const out = {}, B = 1, order = rows.map((r, i) => i).sort((a, b) => rows[a].text.length - rows[b].text.length);
  for (let i = 0; i < order.length; i += B) {
    const idx = order.slice(i, i + B), ids = idx.map((j) => tok.encode(rows[j].text, MAX[lane])), L = Math.max(...ids.map((x) => x.length));
    const flat = new BigInt64Array(idx.length * L).fill(1n), mask = new BigInt64Array(idx.length * L);
    ids.forEach((x, b) => x.forEach((v, t) => { flat[b * L + t] = BigInt(v); mask[b * L + t] = 1n; }));
    const res = await sess.run({ input_ids: new ort.Tensor('int64', flat, [idx.length, L]), attention_mask: new ort.Tensor('int64', mask, [idx.length, L]) }); // both heads, then the lane's by name (asking onnxruntime-node for one named output returned it under the other name)
    const K = res[lane].dims[1], d = res[lane].data;
    idx.forEach((j, b) => { out[rows[j].id] = Array.from(d.slice(b * K, b * K + K), (v) => Math.round(v * 1000) / 1000); });
    if (i % 400 === 0) console.error(lane, i, '/', rows.length);
  }
  return out;
}
const sets = {
  'commit-val': ['commit', J('data/commit-val.json')], 'commit-test': ['commit', J('data/commit-test.json')], 'commit-r9test': ['commit', J('data/r9-commit-test.json')], 'commit-r8test': ['commit', J('data/r8-commit-test.json')],
  'scaffold-val': ['scaffold', J('data/scaffold-val.json').map((r, i) => ({ id: 'sv' + i, ...r }))], 'scaffold-test': ['scaffold', J('data/scaffold-test-flat.json')],
};
const want = process.env.V7_SETS ? process.env.V7_SETS.split(',') : Object.keys(sets);
const part = OUTF.replace(/\.json$/, '.partial.json'), res = fs.existsSync(part) ? J(part) : {}, t0 = Date.now();
for (const [name, [lane, rows]] of Object.entries(sets)) { if (res[name] || !want.includes(name)) continue; res[name] = await run(lane, rows); fs.writeFileSync(part, JSON.stringify(res)); }
fs.writeFileSync(OUTF, JSON.stringify({ at: new Date().toISOString(), model: DIR + '/v7-int8.onnx', runtime: 'onnxruntime-node ' + (ort.env.versions ? ort.env.versions.common : ''), maxlen: MAX, seconds: Math.round((Date.now() - t0) / 1000), ...res }));
console.log('done', Object.fromEntries(Object.entries(res).map(([k, v]) => [k, Object.keys(v).length])), Math.round((Date.now() - t0) / 1000), 's');
