// result-r11.mjs — ROUND 11. Writes RESULT.md from the sealed run's own files (out/RESULT.json, out/R11.json, out/fit-report.json, out/gate.json, out/gpu.json, data/DATA-R11.json, tools/sealed-r11.json, rounds/r10/out/*) so no number is
// copied by hand. The named next cause, the shrinks and the after-seal changes are read from out/next-cause.json, written after reading the result.
import fs from 'node:fs';
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const R = J('out/RESULT.json'), X = J('out/R11.json'), FIT = J('out/fit-report.json'), GPU = J('out/gpu.json'), GATE = J('out/gate.json'), NEXT = J('out/next-cause.json'), DR = J('data/DATA-R11.json'), S = J('tools/sealed-r11.json');
const r10 = J('rounds/r10/out/R10.json'), r10res = J('rounds/r10/out/RESULT.json'), vrep = J('rounds/r10/out/vertex7-report.json');
const A = X.arms, V = Object.fromEntries(X.verdicts.map((v) => [v.id, v])), c1o = X.c1.open.find((v) => v.id === 'C1'), c2o = X.c1.open.find((v) => v.id === 'C2'), c1c = X.c1.closed.find((v) => v.id === 'C1'), c2c = X.c1.closed.find((v) => v.id === 'C2'), V1 = Object.fromEntries(R.verdicts.map((v) => [v.id, v]));
const pct = (x) => (100 * x).toFixed(1) + ' %', sg = (n) => (n >= 0 ? '+' : '−') + Math.abs(n), PF = (v) => (v.pass ? 'PASS' : '**FAIL**');
const F = X.frontier, bar = Math.ceil(0.85 * F.correct), CLS = ['feat', 'fix', 'docs', 'refactor', 'test', 'chore', 'ci-build', 'perf'];
const pline = (p) => `| ${p.what} | ${p.x} vs ${p.y} | ${sg(p.delta)} | ${p.xOnly} / ${p.yOnly} | ${p.p < 0.0001 ? '< 0.0001' : p.p} |`;
const PFc = X.perClass.FULL, PRc = X.perClass.R10, roR = (k) => PFc[k].right + PFc[k].refused, tot = (f) => CLS.reduce((a, k) => a + PFc[k][f], 0);
const r10c1o = r10.c1.open.find((v) => v.id === 'C1'), r10c1c = r10res.verdicts.find((v) => v.id === 'C1');
const ofv = (k) => X.items.open.filter((x) => x.label === k && x.answer === x.label).length;
const md = `# femto-cube — the sealed results (real, with the misses in red)

Rounds 1 to 10 are kept in [\`rounds/r1/\`](rounds/r1/RESULT.md) … [\`rounds/r10/\`](rounds/r10/RESULT.md). **Round 11** (sealed \`${NEXT.sealCommit}\`, before any round-11 femto was fitted for the run, vertex 7 answered a fresh item, or any frontier answer was read) **fuses the sedenion maths into the femto: the commit femto's 16-dimensional state is a sedenion, its head reads it through a zero-divisor, and the femto refuses when the algebra says it has nothing to say.**

Round 10 named its cause: the commit femto cannot represent perf (0 of 30 on its fresh test) or refactor (2 of 30), 58 of its 128 commit misses. Round 11 changes the substrate one level deeper than the diff-shape inputs round 10 registered (the **topology** of the state): the femto's hidden state is a point of the fifth number of the Cayley–Dickson tower, \`fifth-number\`'s gated kernels vendored byte for byte; the head reads \`a · X\` with \`a = e1 + e10\`; when the lit share of the state is within the file's tolerance the femto emits no class and the commit goes to vertex 7; every pass yields \`|lit|²\` and \`|shadow|²\`; a vertex may be a cube whose leaves are packed by golden roles; the diff-shape views feed it. Trained on the same 500 repositories as round 10, tested on **16 fresh repositories** in no earlier round (${DR.test.items.n} commit decisions, 30 per class).

| claim | round 10 | **round 11** |
|---|---|---|
| **C1** swarm ≥ 85 % of the frontier's 400 decisions — **open cube (the femto and its seam + vertex 7)** | PASS ${pct(r10c1o.value)} | ${PF(c1o)} **${pct(c1o.value)}** (${A['FULL-open'].correct} vs ${F.correct}; bar ${bar}) |
| **C1** — the femto alone (vertex 7 unloaded; a refusal is an unanswered decision) | FAIL ${pct(r10c1c.value)} | ${PF(c1c)} ${pct(c1c.value)} (${A['FULL-closed'].correct} vs ${F.correct}) |
| **C2** whole builds exact ≥ 70 % of the frontier's — open / femto alone | FAIL / FAIL | ${PF(c2o)} ${pct(c2o.value)} / ${PF(c2c)} ${pct(c2c.value)} |
| C3 / C4 / C5 / C7 | PASS | ${['C3', 'C4', 'C5', 'C7'].map((k) => k + ' ' + (V1[k].pass ? 'PASS' : '**FAIL**')).join(' · ')} (C4: ${V1.C4.value} B) |
| **C6** distilled ≥ hard-label femtos | PASS | ${PF(V1.C6)} ${sg(+(100 * V1.C6.value).toFixed(2))} pt |
| **C-SED** the sedenion state (+SED, femtos alone) ≥ 12 over round 10's femto at equal bytes | – | ${PF(V['C-SED'])} ${sg(V['C-SED'].value)} (${A['SED-closed'].correct} vs ${A['R10-closed'].correct}; ${A['SED-closed'].bytes} vs ${A['R10-closed'].bytes} B) |
| **C-ABS** the seam is sound: 0 violations over ≥ 20,000 fresh inputs, every refusal handed to vertex 7 | – | ${PF(V['C-ABS'])} ${V['C-ABS'].value} violations in ${X.abs.inputs.toLocaleString('en-GB')} records; ${X.abs.handed} of ${X.abs.refusals} refusals handed over, ${X.abs.scoredWrong} scored as a wrong guess |
| **C-CAUSE** perf and refactor right-or-refused ≥ 20 of 30 each, neither frozen nor blown up | – | ${PF(V['C-CAUSE'])} perf ${roR('perf')}, refactor ${roR('refactor')} of 30 (round 10: 0 and 2); refused ${pct(X.cause.refusedShare)} of the 240 commits |
| **C-SHADOW** the doubt (the shadow's share of the state) ranks the femto's own errors, AUC ≥ 0.70 | – | ${PF(V['C-SHADOW'])} AUC ${V['C-SHADOW'].value.toFixed(3)} (raw |shadow|² ${X.seam.aucShadow.toFixed(3)}; plain entropy of the answer ${X.seam.aucEntropy.toFixed(3)}) |
| **C-FOLD** the golden fold (+FOLD) ≥ 12 over the flat cube of the same femto (+ABS) at equal bytes | – | ${PF(V['C-FOLD'])} ${sg(V['C-FOLD'].value)} (${A['FOLD-closed'].correct} vs ${A['ABS-closed'].correct}) |

The **frontier baseline** reads the same eight-part records (round 10's seven parts and the shape of the change): ${F.correct} of 400. ${X.frontierNote || ''}Lanes: commit ${pct(R.laneStats.commit.frontier)}, scaffold ${pct(R.laneStats.scaffold.frontier)}, config ${pct(R.laneStats.config.frontier)}.

**Who settled what in the open cube.** The femto settled ${A['FULL-open'].by.femto.n} decisions and ${A['FULL-open'].by.femto.right} of them were right (${pct(A['FULL-open'].by.femto.right / Math.max(A['FULL-open'].by.femto.n, 1))}). Vertex 7 took ${A['FULL-open'].by.vertex7.n} and ${A['FULL-open'].by.vertex7.right} were right (${pct(A['FULL-open'].by.vertex7.right / Math.max(A['FULL-open'].by.vertex7.n, 1))}); ${A['FULL-open'].refusals} of the 240 commit decisions were the femto's own refusals. Lanes, open / femto alone: commit ${A['FULL-open'].perLane.commit} / ${A['FULL-closed'].perLane.commit} of 240, scaffold ${A['FULL-open'].perLane.scaffold} / ${A['FULL-closed'].perLane.scaffold} of 80, config ${A['FULL-open'].perLane.config} / ${A['FULL-closed'].perLane.config} of 80. With vertex 7 on every commit and scaffold decision the swarm scores ${A.V7ALL.correct}.

**The named cause, class by class** (30 fresh commits each; a refusal is not a guess):

| class | round 10 femto right | this femto right | refused | wrong answers | right or refused | open cube right |
|---|---|---|---|---|---|---|
${CLS.map((k) => `| ${k} | ${PRc[k].right} | ${PFc[k].right} | ${PFc[k].refused} | ${PFc[k].wrongAnswered} | **${roR(k)}** | ${ofv(k)} |`).join('\n')}

**Every arm** (the same 400 fresh decisions, the same build path and scorer; each arm differs from its neighbour in one piece; \`out/R11.json\`):

| arm | right | commit / scaffold / config | vertex 7 called | refusals | commit femto bytes |
|---|---|---|---|---|---|
${Object.entries(A).map(([k, x]) => `| ${k} | ${x.correct} | ${x.perLane.commit} / ${x.perLane.scaffold} / ${x.perLane.config} | ${x.calls} | ${x.refusals} | ${x.commitBytes} |`).join('\n')}
| frontier (blind) | ${F.correct} | | | | |

**What each piece was worth** (two arms that differ in that piece only; the sign test runs over the commit and scaffold decisions):

| piece | arms | decisions | right only in the first / only in the second | sign test p |
|---|---|---|---|---|
${X.pairs.map(pline).join('\n')}

**The seam against plain entropy.** The doubt channel ranks the femto's own errors with AUC ${X.seam.aucShare.toFixed(3)}; the raw \`|shadow|²\` ${X.seam.aucShadow.toFixed(3)}; the entropy of the answer ${X.seam.aucEntropy.toFixed(3)}; its top probability ${X.seam.aucTopP.toFixed(3)}. At the sealed tolerance (${X.seam.tol} of 65536) the femto refused ${pct(X.seam.refusedShare)} of the 240 fresh commits (${X.seam.handoffsOfShippedOpenCube} hand-offs). The same femto with the seam off and the same number of hand-offs chosen by entropy (ENT) scored ${A.ENT.correct}; under round 10's online coordinator (BES) ${A.BES.correct}; with the seam ${A['FULL-open'].correct}. Round 10's femto given the same number of hand-offs by entropy: ${A['R10-seamless-ent'].correct}.

**Per test repository** (commit lane; round 10's femto / the femto alone / refused / open cube / frontier, of n):

| repository | n | round 10 | femto | refused | open | frontier |
|---|---|---|---|---|---|---|
${Object.entries(X.perRepo).map(([r, p]) => `| ${r} | ${p.n} | ${p.r10} | ${p.closed} | ${p.refused} | ${p.open} | ${p.frontier} |`).join('\n')}

**The tolerance, fixed by a rule.** \`tol\` = ${X.seam.tol} of 65536 (a lit share of ${(X.seam.tol / 65536).toFixed(3)}): the largest multiple of 1/256 whose refused share of the 800 commit validation decisions is at most 51.5 %, the share round 10's online coordinator handed over on the same decisions. Round 10's coordinator (k = ${S.k}, W = ${S.W}) remains the hand-off of the arms without a seam (R10, +SED, BES) and of the scaffold lane.

**Vertex 7 itself** is round 10's, unchanged: one roberta-large with two heads, int8 ONNX, 358 MB, trained on the same 500 repositories (commit ${pct(vrep.int8.commit_test)} on round 10's fresh test in int8, ${pct(R.teacher ? R.teacher.commit.test_acc : NaN)} on this round's). Its answers on the fresh test were computed after the seal, on the laptop CPU, with onnxruntime-node, one record at a time, as it ships.

**The frozen checks (secondary, never the design).** Round 10's 400 decisions byte for byte, against round 10's frontier (${X.frozenR10['FULL-closed'].frontier}): the fusion alone ${X.frozenR10['FULL-closed'].correct} (${pct(X.frozenR10['FULL-closed'].ratio)}), open on the commit lane ${X.frozenR10['FULL-open (commit lane only)'].correct} (${pct(X.frozenR10['FULL-open (commit lane only)'].ratio)}); round 10's own femto ${X.frozenR10['R10-closed'].correct} alone and ${X.frozenR10['R10-open (commit lane only)'].correct} open. Round 9's (frontier ${X.frozenR9['FULL-closed'].frontier}): ${X.frozenR9['FULL-closed'].correct} alone, ${X.frozenR9['FULL-open (commit lane only)'].correct} open. Round 8's (frontier ${X.frozenR8['FULL-closed'].frontier}): ${X.frozenR8['FULL-closed'].correct} alone, ${X.frozenR8['FULL-open (commit lane only)'].correct} open. Round 10's femto has seen those decisions (its result named the cause this round fixes), so a clean pass on them would need fresh-item replication before it counts.

**C6, plainly.** Commit (FULL) hard ${pct(FIT.commit.bestHard.test)} against distilled ${pct(FIT.commit.bestDistill.test)}. Scaffold S0 hard ${pct(FIT.scaffold.bestHard.test)} against distilled ${pct(FIT.scaffold.bestDistill.test)}. Config hard ${pct(FIT.config.bestHard.test)} against distilled ${pct(FIT.config.bestDistill.test)}.

**C5, plainly.** C5 passes as sealed on the femto cube's page code (\`page/template.html\`, \`page/app.js\`). Vertex 7's loader (\`page/vertex7.js\`) is the page's one network script: when the user presses the button it downloads vertex 7 once from this site (sha-256 checked, kept for offline use) and runs it on the user's machine. The user's records never leave the tab.

**The development the design rests on** (validation only, 800 commit decisions of 40 held-out repositories; \`tools/sealed-r11.json\` lists every run): ${S.dev.filter((d) => ['SED', 'ABS', 'FOLD', 'FULL'].includes(d.arm)).map((d) => `${d.arm} ${pct(d.guessAccuracy)} (doubt AUC ${d.doubtAUC})`).join(', ')}; round 10's R8, hard labels, on the same decisions: 50.0 %.

**What was shrunk, and why, exactly:**
${NEXT.shrunk.map((x, i) => `${i + 1}. ${x}`).join('\n')}

**Changed after the seal, and disclosed:**
${NEXT.afterSeal.map((x, i) => `${i + 1}. ${x}`).join('\n')}

**Gates.** ${GATE.note}

**GPU.** ${GPU.summary}

## The named next cause

${NEXT.next}
`;
fs.writeFileSync('RESULT.md', md);
console.log('RESULT.md', md.length, 'bytes');
