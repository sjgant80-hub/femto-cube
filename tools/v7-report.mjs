// v7-report.mjs — ROUND 9. The facts about vertex 7 that the page and RESULT.md need, taken from the files the GPU run brought home (out/teacher/ is not committed): the int8 file's size,
// sha-256 and parts (the asset repository's manifest), the int8 file's agreement with the fp16 model on every validation item (int8 run on the laptop, fp16 on the GPU), the fp16
// accuracies, and the ablation teacher (no labels / issue / diff). Writes out/vertex7-report.json.
import fs from 'node:fs';
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const man = J(process.argv[2] || '../femto-cube-vertex7/manifest.json'), v7 = J('out/teacher/vertex7.json'), nd = J('out/teacher/teacher-nodiff.json'), i8 = J('out/vertex7-answers.json');
const arg = (z) => z.indexOf(Math.max(...z));
const agree = (fp, ids, int8) => ids.filter((id, i) => arg(fp[i]) === arg(int8[id])).length / ids.length;
const cv = J('data/commit-val.json').map((r) => r.id), sv = J('data/scaffold-val.json').map((_, i) => 'sv' + i);
const out = { bytes: man.bytes, sha256: man.sha256, parts: man.parts.length, int8Agree: { commit: agree(v7.commit_val_logits, cv, i8['commit-val']), scaffold: agree(v7.scaffold_val_logits, sv, i8['scaffold-val']) },
  fp16: { commit_val: v7.commit_val_acc, commit_test: v7.commit_test_acc, scaffold_val: v7.scaffold_val_acc, scaffold_test: v7.scaffold_test_acc, r8test: v7.commit_r8test_acc, seconds: v7.seconds }, nodiff: { val_acc: nd.val_acc, test_acc: nd.test_acc, seconds: nd.seconds } };
fs.writeFileSync('out/vertex7-report.json', JSON.stringify(out, null, 1)); console.log(JSON.stringify({ int8Agree: out.int8Agree, bytes: out.bytes }));
