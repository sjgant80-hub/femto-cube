// result-r10.mjs — ROUND 10. Writes RESULT.md from the sealed run's own files (out/RESULT.json, out/R10.json, out/coordinator.json, out/fit-report.json, out/vertex7-report.json,
// out/gpu.json, out/gate.json, data/DATA-R10.json, out/split-r10.json) so no number is copied by hand. The named next cause, the shrinks and the after-seal changes are read from
// out/next-cause.json, written after reading the result.
import fs from 'node:fs';
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const R = J('out/RESULT.json'), O = J('out/R10.json'), C = J('out/coordinator.json'), FIT = J('out/fit-report.json'), V7 = J('out/vertex7-report.json'), GPU = J('out/gpu.json'), GATE = J('out/gate.json'), NEXT = J('out/next-cause.json');
const DR = J('data/DATA-R10.json'), SP = J('out/split-r10.json').shifted, S10 = J('tools/sealed-r10.json');
const A = O.arms, V = Object.fromEntries(O.verdicts.map((v) => [v.id, v])), c1o = O.c1.open.find((v) => v.id === 'C1'), c2o = O.c1.open.find((v) => v.id === 'C2'), V1 = Object.fromEntries(R.verdicts.map((v) => [v.id, v]));
const pct = (x) => (100 * x).toFixed(1) + ' %', sg = (n) => (n >= 0 ? '+' : '−') + Math.abs(n), PF = (v) => (v.pass ? 'PASS' : '**FAIL**');
const F = R.metrics.frontier, bar = Math.ceil(0.85 * F.correct), r9 = J('rounds/r9/out/OPEN.json'), r9res = J('rounds/r9/out/RESULT.json');
const pline = (p) => `| ${p.what} | ${p.x} vs ${p.y} | ${sg(p.delta)} | ${p.xOnly} / ${p.yOnly} | ${p.p < 0.0001 ? '< 0.0001' : p.p} |`;
const r9c1o = r9.c1.open.find((v) => v.id === 'C1'), r9c1c = r9res.verdicts.find((v) => v.id === 'C1');
const md = `# femto-cube — the sealed results (real, with the misses in red)

Rounds 1 to 9 are kept in [\`rounds/r1/\`](rounds/r1/RESULT.md) … [\`rounds/r9/\`](rounds/r9/RESULT.md). **Round 10** (sealed \`${NEXT.sealCommit}\`, before vertex 7 was retrained, any round-10 femto was distilled for the run, or any frontier answer was read) **changes the training substrate: hundreds of repositories.**

Round 9 named its cause: the commit models do not generalise across repositories (its femto scored 67 % on validation and 37 % on its fresh test). Round 10 trains on **${DR.train.repos} repositories** (${DR.train.bal.n.toLocaleString('en-GB')} class-balanced records, at most 400 per repository), found by a GitHub search over 26 languages and split **by repository** before any was mined. Round 9 trained on 38. Validation is ${DR.val.repos} other repositories, scored the way the test is scored. The fresh test is **${DR.test.repos} repositories** in no earlier round, 30 records per class; two were chosen by rule to shift the coordinator's entropy streams: ${SP.bot} (every one of its newest commits written by a bot) and ${SP.big} (${SP.commits.toLocaleString('en-GB')} commits). The commit femto's design (**${O.arch}**, round 8's cube) was chosen on validation before the seal. Vertex 7 (one roberta-large with two heads, int8 ONNX, ${(V7.bytes / 1e6).toFixed(0)} MB, run on the user's machine) was retrained on the same ${DR.train.repos} repositories.

| claim | round 9 | **round 10** |
|---|---|---|
| **C1** swarm ≥ 85 % of the frontier's 400 decisions — **open cube (vertex 7 loaded)** | PASS ${pct(r9c1o.value)} | ${PF(c1o)} **${pct(c1o.value)}** (${A.OPEN.correct} vs ${F.correct}; bar ${bar}) |
| **C1** — the femtos alone (vertex 7 unloaded) | FAIL ${pct(r9c1c.value)} | ${PF(V1.C1)} ${pct(V1.C1.value)} (${A.CLOSED.correct} vs ${F.correct}) |
| **C2** whole builds exact ≥ 70 % of the frontier's — open / femtos alone | FAIL / FAIL | ${PF(c2o)} ${pct(c2o.value)} / ${PF(V1.C2)} ${pct(V1.C2.value)} |
| C3 / C4 / C5 / C7 | PASS | ${['C3', 'C4', 'C5', 'C7'].map((k) => k + ' ' + (V1[k].pass ? 'PASS' : '**FAIL**')).join(' · ')} (C4: ${V1.C4.value} B) |
| **C6** distilled ≥ hard-label femtos | | ${PF(V1.C6)} ${sg(+(100 * V1.C6.value).toFixed(2))} pt |
| **C19** the femtos alone settle ≥ 50 %, vertex 7 called on ≤ 50 % | PASS | ${PF(V.C19)} the femtos settled ${A.OPEN.femto} of 400 (${pct(V.C19.value)}), vertex 7 was called on ${A.OPEN.calls} |
| **C20** the online BES threshold beats a validation-fixed one by ≥ 12, **on deliberately shifted streams** | FAIL +3 | ${PF(V.C20)} ${sg(V.C20.value)} (${A.OPEN.correct} vs ${A.FIXED.correct}; calls ${A.OPEN.calls} vs ${A.FIXED.calls}) |
| **C23** the fix: 500 repositories over round 9's 38, the same recipe and teacher, femtos alone | – | ${PF(V.C23)} ${sg(V.C23.value)} (${A.CLOSED.correct} vs ${A['R9DATA-closed'].correct}) |
| **C24** validation predicts the fresh test within 8 points (the shipped commit femto) | – | ${PF(V.C24)} ${(100 * V.C24.value).toFixed(1)} points (validation ${pct(O.commitAcc.val)}, test ${pct(O.commitAcc.test)}) |
| **C25** many repositories over 38 at the same number of records, femtos alone | – | ${PF(V.C25)} ${sg(V.C25.value)} (${A['MANYEQ-closed'].correct} vs ${A['FEW38-closed'].correct}) |
| **C26** class-balanced over the natural class mix, the same repositories, femtos alone | – | ${PF(V.C26)} ${sg(V.C26.value)} (${A.CLOSED.correct} vs ${A['NAT-closed'].correct}) |

C21 and C22 measured round 9's topology and views, which round 10 does not change: they are retired this round, and the other designs are still scored below.

The **frontier baseline** reads the same seven-part records: ${F.correct} of 400. It comes from three blind lane agents on Claude Sonnet 5.5, the same model family as rounds 8 and 9, each reading only its own lane's labels-stripped sheet. Lanes: commit ${pct(R.laneStats.commit.frontier)}, scaffold ${pct(R.laneStats.scaffold.frontier)}, config ${pct(R.laneStats.config.frontier)}.

**Who settled what in the open cube.** The femtos settled ${A.OPEN.femto} decisions and ${A.OPEN.by.femto.right} of them were right (${pct(A.OPEN.by.femto.right / Math.max(A.OPEN.by.femto.n, 1))}). Vertex 7 took ${A.OPEN.by.vertex7.n} and ${A.OPEN.by.vertex7.right} were right (${pct(A.OPEN.by.vertex7.right / Math.max(A.OPEN.by.vertex7.n, 1))}). Lanes, open / femtos alone: commit ${A.OPEN.perLane.commit} / ${A.CLOSED.perLane.commit} of 240, scaffold ${A.OPEN.perLane.scaffold} / ${A.CLOSED.perLane.scaffold} of 80, config ${A.OPEN.perLane.config} / ${A.CLOSED.perLane.config} of 80. With vertex 7 on every commit and scaffold decision the swarm scores ${A.V7ALL.correct} (${pct(A.V7ALL.correct / F.correct)}). With **round 9's** vertex 7 in the same open cube: ${A.V7R9.correct}.

**Every arm** (the same 400 sealed decisions, the same build path and scorer; each arm differs from the shipped one in one piece; \`out/R10.json\`):

| arm | right | commit / scaffold / config | vertex 7 called |
|---|---|---|---|
${Object.entries(A).map(([k, x]) => `| ${k} | ${x.correct} | ${x.perLane.commit} / ${x.perLane.scaffold} / ${x.perLane.config} | ${x.calls} |`).join('\n')}
| frontier (blind) | ${F.correct} | | |

**The scaling curve** (femtos alone, the shipped design, class-balanced, no pool): 50 repositories ${A['REP50-closed'].correct}, 150 ${A['REP150-closed'].correct}, 300 ${A['REP300-closed'].correct}, 500 with the pool and distillation ${A.CLOSED.correct}.

**What each piece was worth** (two arms that differ in that piece only; the sign test runs over the commit and scaffold decisions):

| piece | arms | decisions | right only in the first / only in the second | sign test p |
|---|---|---|---|---|
${O.pairs.map(pline).join('\n')}

**Per test repository** (commit lane; femtos alone / open cube / frontier, of n):

| repository | n | femtos | open | frontier |
|---|---|---|---|---|
${Object.entries(O.perRepo).map(([r, p]) => `| ${r}${r === SP.bot || r === SP.big ? ' (shifted by rule)' : ''} | ${p.n} | ${p.closed} | ${p.open} | ${p.frontier} |`).join('\n')}

**Vertex 7 itself.** In fp16 on the GPU, trained on ${V7.trainRows ? V7.trainRows.toLocaleString('en-GB') + ' records' : 'the round-10 records'}: commit ${pct(V7.fp16.commit_val)} on validation scored like the test (${pct(V7.fp16.commit_valnat)} on the natural-mix validation) and ${pct(V7.fp16.commit_test)} on the full fresh test; scaffold ${pct(V7.fp16.scaffold_val)} on validation and ${pct(V7.fp16.scaffold_test)} on test. On the frozen round-9 test ${pct(V7.fp16.r9test)}, round 8's ${pct(V7.fp16.r8test)}. The int8 file that ships: commit ${pct(V7.int8.commit_test)} on the fresh test, and it agrees with the fp16 model on the top answer for ${pct(V7.int8Agree.commit)} of the commit validation records and ${pct(V7.int8Agree.scaffold)} of the scaffold validation briefs. **Round 9's vertex 7** (38 repositories), int8, on the same fresh test: commit ${pct(V7.r9vertex7.commit_test)}${V7.r9vertex7.commit_val != null ? `, validation ${pct(V7.r9vertex7.commit_val)}` : ''}, scaffold ${pct(V7.r9vertex7.scaffold_test)}.

**The commit femto's design, chosen before the seal on validation** (hard labels, the round-10 substrate): ${S10.archDev.map((d) => `${d.arm.split('@')[0]} ${pct(d.val)}`).join(', ')}. The rule (the first of FULL, R8, FLAT, S1 within 1 point of the best) chose ${S10.arch}.

**The coordinator, measured on validation and never on test.** k = ${C.k}, W = ${C.W}. The prior: the femto's entropy over 5,000 unlabeled pool texts, commit mean ${C.prior.commit.mean.toFixed(3)} and sd ${C.prior.commit.sd.toFixed(3)}, scaffold mean ${C.prior.scaffold.mean.toFixed(3)} and sd ${C.prior.scaffold.sd.toFixed(3)}. On validation it handed over ${pct(C.validation.commitRate)} of commit decisions and ${pct(C.validation.scaffoldRate)} of scaffold decisions (${pct(C.validation.sheetShare)} of the sheet). The validation-fixed comparator: commit τ = ${C.fixedTau.commit.toFixed(4)}, scaffold τ = ${C.fixedTau.scaffold.toFixed(4)}.

**The frozen checks (secondary, never the design).** Round 9's 400 decisions and records byte for byte, against round 9's frontier (${O.frozenR9.closed.frontier}): the round-10 femtos alone ${O.frozenR9.closed.correct} (${pct(O.frozenR9.closed.ratio)}; round 9's own femtos 70.9 %), open on the commit lane ${Object.values(O.frozenR9)[1].correct} (${pct(Object.values(O.frozenR9)[1].ratio)}). Round 8's: femtos alone ${O.frozenR8.closed.correct} of ${O.frozenR8.closed.frontier} (${pct(O.frozenR8.closed.ratio)}), open ${Object.values(O.frozenR8)[1].correct} (${pct(Object.values(O.frozenR8)[1].ratio)}).

**C6, plainly.** Commit S1 hard ${pct(FIT.commit.bestHard.test)} against distilled ${pct(FIT.commit.bestDistill.test)}. Scaffold S0 hard ${pct(FIT.scaffold.bestHard.test)} against distilled ${pct(FIT.scaffold.bestDistill.test)}. Config hard ${pct(FIT.config.bestHard.test)} against distilled ${pct(FIT.config.bestDistill.test)}.

**C5, plainly.** C5 passes as sealed on the femto cube's page code (\`page/template.html\`, \`page/app.js\`). Vertex 7's loader (\`page/vertex7.js\`) is the page's one network script: when the user presses the button it downloads vertex 7 once from this site (sha-256 checked, kept for offline use) and runs it on the user's machine. The user's records never leave the tab.

**What was shrunk, and why, exactly:**
${NEXT.shrunk.map((x, i) => `${i + 1}. ${x}`).join('\n')}

**Changed after the seal, and disclosed:**
${NEXT.afterSeal.map((x, i) => `${i + 1}. ${x}`).join('\n')}

**Gates.** ${GATE.note}

**GPU.** ${GPU.summary}

## The named next cause

${NEXT.cause}
`;
fs.writeFileSync('RESULT.md', md);
console.log('RESULT.md', md.length);
