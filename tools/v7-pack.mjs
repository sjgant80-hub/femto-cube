// v7-pack.mjs — ROUND 9. Packs vertex 7 for the browser into the asset repository ../femto-cube-vertex7 (served by GitHub Pages on the same site as the page):
// the int8 ONNX file cut into parts under 95 MB (Pages serves files up to 100 MB), its tokenizer tables, and manifest.json (parts, total bytes, sha-256, maxlen per lane).
// page/vertex7.js reads the manifest, joins the parts, checks the sha-256 and runs the model locally. usage: node tools/v7-pack.mjs [../femto-cube-vertex7]
import fs from 'node:fs';
import { createHash } from 'node:crypto';
const OUT = process.argv[2] || '../femto-cube-vertex7', PART = 90 * 1024 * 1024;
const model = fs.readFileSync('out/teacher/v7-int8.onnx');
fs.mkdirSync(OUT + '/model', { recursive: true }); fs.mkdirSync(OUT + '/tok', { recursive: true });
for (const f of fs.readdirSync(OUT + '/model')) fs.unlinkSync(OUT + '/model/' + f);
const parts = [];
for (let o = 0, i = 0; o < model.length; o += PART, i++) { const name = `model/v7-int8.part${i}`; fs.writeFileSync(OUT + '/' + name, model.subarray(o, o + PART)); parts.push(name); }
for (const f of ['vocab.json', 'merges.txt']) fs.copyFileSync('out/teacher/tok/' + f, OUT + '/tok/' + f);
const man = { what: 'vertex 7 of the femto-cube open cube: one roberta-large with two heads (commit type, project scaffold), int8 ONNX', ort: 'ort/ort.wasm.min.mjs', parts, bytes: model.length, sha256: createHash('sha256').update(model).digest('hex'), vocab: 'tok/vocab.json', merges: 'tok/merges.txt', maxlen: { commit: 288, scaffold: 64 }, outputs: ['commit', 'scaffold'] };
fs.writeFileSync(OUT + '/manifest.json', JSON.stringify(man, null, 1));
console.log(JSON.stringify({ parts: parts.length, bytes: man.bytes, sha256: man.sha256 }));
