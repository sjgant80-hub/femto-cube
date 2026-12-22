// v7-answers-r12.mjs — ROUND 12 (tools/v7-answers-r11.mjs, the same run). Vertex 7 is round 10's, unchanged (roberta-large with two heads, int8 ONNX, retrained on the 500 repositories: nothing in round 12 changes its substrate), run exactly as it ships on the laptop CPU
// with onnxruntime-node, ONE RECORD AT A TIME. It answers only the two sets that are new this round, AFTER the seal: the FRESH commit test (the record text it was trained on: the records carry one more segment, the diff shape, which vertex 7 never
// saw and which is stripped here) and the FRESH scaffold test. Every other set is an earlier round's own answers, copied (the same records, the same model): validation, round 11's and round 10's frozen tests, scaffold validation.
// usage: node tools/v7-answers-r12.mjs [ortDir]       writes out/vertex7-answers.json
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { makeTokenizer } from '../src/bpe.mjs';
const require = createRequire(process.argv[2] ? process.argv[2] + '/' : 'C:/Users/sjgan/fc-ort/');
const ort = require('onnxruntime-node');
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const DIR = 'out/teacher', old = J('rounds/r11/out/vertex7-answers.json'); // round 11's file: its own commit-test is the frozen round-11 test, its commit-r10test round 10's
const strip = (t) => t.replace(/ ␟ dshape: [^␟]*$/, ''); // the round-10 record, byte for byte
const tok = makeTokenizer(J(DIR + '/tok/vocab.json'), fs.readFileSync(DIR + '/tok/merges.txt', 'utf8'));
const MAX = { commit: 288, scaffold: 64 };
const sess = await ort.InferenceSession.create(DIR + '/v7-int8.onnx', { intraOpNumThreads: 10, graphOptimizationLevel: 'all' });
async function run(lane, rows) {
  const out = {}, order = rows.map((r, i) => i).sort((a, b) => rows[a].text.length - rows[b].text.length);
  for (let i = 0; i < order.length; i++) {
    const j = order[i], ids = tok.encode(rows[j].text, MAX[lane]), L = ids.length, flat = new BigInt64Array(L).fill(1n), mask = new BigInt64Array(L);
    ids.forEach((v, t) => { flat[t] = BigInt(v); mask[t] = 1n; });
    const res = await sess.run({ input_ids: new ort.Tensor('int64', flat, [1, L]), attention_mask: new ort.Tensor('int64', mask, [1, L]) }); // both heads, then the lane's by name
    const K = res[lane].dims[1], d = res[lane].data; out[rows[j].id] = Array.from(d.slice(0, K), (v) => Math.round(v * 1000) / 1000);
    if (i % 40 === 0) console.error(lane, i, '/', rows.length);
  }
  return out;
}
const t0 = Date.now();
const commit = J('data/commit-test.json').map((x) => ({ ...x, text: strip(x.text) })), scaffold = J('data/scaffold-test-flat.json');
const res = { 'commit-val': old['commit-val'], 'commit-test': await run('commit', commit), 'commit-r11test': old['commit-test'], 'commit-r10test': old['commit-r10test'], 'scaffold-val': old['scaffold-val'], 'scaffold-test': await run('scaffold', scaffold) };
fs.writeFileSync('out/vertex7-answers.json', JSON.stringify({ at: new Date().toISOString(), model: DIR + '/v7-int8.onnx', runtime: 'onnxruntime-node ' + (ort.env.versions ? ort.env.versions.common : ''), maxlen: MAX, seconds: Math.round((Date.now() - t0) / 1000), ...res }));
console.log('done', Object.fromEntries(Object.entries(res).map(([k, v]) => [k, Object.keys(v).length])), Math.round((Date.now() - t0) / 1000), 's');
