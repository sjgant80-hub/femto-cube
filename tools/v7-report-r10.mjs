// v7-report-r10.mjs — ROUND 10 (round 9's tools/v7-report.mjs). The facts about vertex 7 that the page and RESULT.md need, from the files the GPU run brought home (out/teacher/ is not
// committed): the int8 file's size, sha-256 and parts (the asset repository's manifest), its agreement with the fp16 model on every validation item, the fp16 accuracies (validation scored
// like the test, the natural-mix validation, the fresh test, the frozen round-9 and round-8 tests), and ROUND 9's vertex 7 (38 repositories) run as int8 on the same fresh test.
// Writes out/vertex7-report.json.
import fs from 'node:fs';
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const man = J(process.argv[2] || '../femto-cube-vertex7/manifest.json'), v7 = J('out/teacher/vertex7.json'), i8 = J('out/vertex7-answers.json'), r9 = J('out/vertex7-r9-answers.json');
const arg = (z) => z.indexOf(Math.max(...z));
const agree = (fp, ids, int8) => ids.filter((id, i) => arg(fp[i]) === arg(int8[id])).length / ids.length;
const L = { commit: ['feat', 'fix', 'docs', 'refactor', 'test', 'chore', 'ci-build', 'perf'], scaffold: ['python-cli', 'python-lib', 'python-api', 'node-cli', 'node-lib', 'node-api', 'react-spa', 'static-site'] };
const accI8 = (ans, rows, lane) => rows.filter((r) => ans[r.id] && L[lane][arg(ans[r.id])] === r.label).length / rows.length;
const cv = J('data/commit-val.json'), sv = J('data/scaffold-val.json').map((r, i) => ({ id: 'sv' + i, ...r })), ct = J('data/commit-test.json'), st = J('data/scaffold-test-flat.json');
const out = { bytes: man.bytes, sha256: man.sha256, parts: man.parts.length, trainRows: v7.trainRows,
  int8Agree: { commit: agree(v7.commit_val_logits, cv.map((r) => r.id), i8['commit-val']), scaffold: agree(v7.scaffold_val_logits, sv.map((r) => r.id), i8['scaffold-val']) },
  fp16: { commit_val: v7.commit_val_acc, commit_valnat: v7.commit_valnat_acc, commit_test: v7.commit_test_acc, r9test: v7.commit_r9test_acc, r8test: v7.commit_r8test_acc, scaffold_val: v7.scaffold_val_acc, scaffold_test: v7.scaffold_test_acc, seconds: v7.seconds },
  int8: { commit_val: accI8(i8['commit-val'], cv, 'commit'), commit_test: accI8(i8['commit-test'], ct, 'commit'), scaffold_test: accI8(i8['scaffold-test'], st, 'scaffold') },
  r9vertex7: { what: 'round 9\'s vertex 7 (trained on 38 repositories), int8, on this round\'s fresh test', commit_test: accI8(r9['commit-test'], ct, 'commit'), scaffold_test: accI8(r9['scaffold-test'], st, 'scaffold'), commit_val: r9['commit-val'] ? accI8(r9['commit-val'], cv, 'commit') : null } };
fs.writeFileSync('out/vertex7-report.json', JSON.stringify(out, null, 1)); console.log(JSON.stringify(out));
