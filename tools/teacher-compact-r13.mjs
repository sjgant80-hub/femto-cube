// teacher-compact-r13.mjs — ROUND 13. Vertex 7's logits for the training rows and the pool (round 10's, unchanged), keyed by id in out/teacher/vertex7.json (425 MB of JSON), written once as a flat float32 file the fitting tools read in
// a few milliseconds: out/teacher/logits-r13.f32 (N x 8, little endian) and out/teacher/logits-r13.ids.json (the ids in order: the class-balanced training rows, then the pool). It changes no number: every logit is the same float32.
import fs from 'node:fs';
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const T = J('out/teacher/vertex7.json').commit_logits_by_id, K = 8;
const train = J('data/commit-train.json').filter((x) => x.bal), pool = J('data/commit-pool.json'), ids = [...train.map((r) => r.id), ...pool.map((p) => p.id)];
const buf = new Float32Array(ids.length * K);
ids.forEach((id, i) => { const z = T[id]; if (!z || z.length !== K) throw new Error('no logits for ' + id); for (let k = 0; k < K; k++) buf[i * K + k] = z[k]; });
fs.writeFileSync('out/teacher/logits-r13.f32', Buffer.from(buf.buffer)); fs.writeFileSync('out/teacher/logits-r13.ids.json', JSON.stringify({ n: ids.length, train: train.length, pool: pool.length, ids }));
console.log('wrote', ids.length, 'rows', buf.byteLength, 'bytes');
