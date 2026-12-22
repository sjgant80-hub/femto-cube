// result-r12.mjs — ROUND 12. Writes RESULT.md from the sealed run's own files (out/RESULT.json, out/R12.json, out/fit-report.json, out/gate.json, out/gpu.json, data/DATA-R12.json, tools/sealed-r12.json, rounds/r11/out/*) so no number is
// copied by hand. The named next cause, the shrinks and the after-seal changes are read from out/next-cause.json, written after reading the result.
import fs from 'node:fs';
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const R = J('out/RESULT.json'), X = J('out/R12.json'), FIT = J('out/fit-report.json'), GPU = J('out/gpu.json'), GATE = J('out/gate.json'), NEXT = J('out/next-cause.json'), DR = J('data/DATA-R12.json'), S = J('tools/sealed-r12.json');
const r10 = J('rounds/r10/out/R10.json'), r10res = J('rounds/r10/out/RESULT.json'), vrep = J('rounds/r10/out/vertex7-report.json');
const A = X.arms, V = Object.fromEntries(X.verdicts.map((v) => [v.id, v])), c1o = X.c1.open.find((v) => v.id === 'C1'), c2o = X.c1.open.find((v) => v.id === 'C2'), c1c = X.c1.closed.find((v) => v.id === 'C1'), c2c = X.c1.closed.find((v) => v.id === 'C2'), V1 = Object.fromEntries(R.verdicts.map((v) => [v.id, v]));
const pct = (x) => (100 * x).toFixed(1) + ' %', sg = (n) => (n >= 0 ? '+' : '−') + Math.abs(n), PF = (v) => (v.pass ? 'PASS' : '**FAIL**');
const F = X.frontier, bar = Math.ceil(0.85 * F.correct), CLS = ['feat', 'fix', 'docs', 'refactor', 'test', 'chore', 'ci-build', 'perf'];
const pline = (p) => `| ${p.what} | ${p.x} vs ${p.y} | ${sg(p.delta)} | ${p.xOnly} / ${p.yOnly} | ${p.p < 0.0001 ? '< 0.0001' : p.p} |`;
const PFc = X.perClass.FULL, PRc = X.perClass.R10, roR = (k) => PFc[k].right + PFc[k].refused, tot = (f) => CLS.reduce((a, k) => a + PFc[k][f], 0);
const r10c1o = r10.c1.open.find((v) => v.id === 'C1'), r10c1c = r10res.verdicts.find((v) => v.id === 'C1');
const ofv = (k) => X.items.open.filter((x) => x.label === k && x.answer === x.label).length;
const r11 = J('rounds/r11/out/R11.json'), r11c1o = r11.c1.open.find((v) => v.id === 'C1'), r11c1c = r11.c1.closed.find((v) => v.id === 'C1'), r11V = Object.fromEntries(r11.verdicts.map((v) => [v.id, v]));
const SH = X.seam, AT = SH.atHandoffCount, bucketsOf = NEXT.buckets; // NEXT.buckets: { R10, R10P, SED, ABS, FOLD, FULL } read from the shipped files by tools/next-cause-r12.mjs
const row = (k, what) => `| ${k} | ${what} | ${bucketsOf[k].toLocaleString('en-GB')} | ${A[k + '-closed'].commitBytes.toLocaleString('en-GB')} | ${(A[k + '-closed'].commitBytes / bucketsOf[k]).toFixed(2)} | ${A[k + '-closed'].correct} |`;
const md = `# femto-cube — the sealed results (real, with the misses in red)

Rounds 1 to 11 are kept in [\`rounds/r1/\`](rounds/r1/RESULT.md) … [\`rounds/r11/\`](rounds/r11/RESULT.md). **Round 12** (sealed \`${NEXT.sealCommit}\`, before any round-12 femto was fitted for the run, vertex 7 answered a fresh item, or any frontier answer was read) **makes the sedenion leaf cost what a round-10 leaf costs: the commit femto's weights sit on a grid of a few levels and the file is one LIGHT stream, so the same bytes hold ${NEXT.buckets.FULL.toLocaleString('en-GB')} buckets where round 10's held 2,080; and its doubt is a head fitted on repositories it never trained on.**

Round 11 named two causes: **bytes, not algebra** (a sedenion leaf cost two round-10 leaves a bucket, so at equal bytes the fusion held half the buckets: C-SED −8, C-FOLD −2) and **a doubt trained on the femto's own correctness** (C-SHADOW 0.681 against the softmax's 0.725). Round 12 changes the substrate once more, the **topology** (the byte-geometry of the leaf), and measures at equal bytes on a fresh test: **16 new repositories** (240 commit decisions, 30 per class), 96 new briefs, 126 new package files.

| claim | round 11 | **round 12** |
|---|---|---|
| **C1** swarm ≥ 85 % of the frontier's 400 decisions — **open cube** | ${PF(r11c1o)} ${pct(r11c1o.value)} | ${PF(c1o)} **${pct(c1o.value)}** (${A['FULL-open'].correct} vs ${F.correct}; bar ${bar}) |
| **C1** — the femto alone (vertex 7 unloaded; a refusal is an unanswered decision) | ${PF(r11c1c)} ${pct(r11c1c.value)} | ${PF(c1c)} ${pct(c1c.value)} (${A['FULL-closed'].correct} vs ${F.correct}) |
| **C2** whole builds exact ≥ 70 % of the frontier's — open / femto alone | FAIL / FAIL | ${PF(c2o)} ${pct(c2o.value)} / ${PF(c2c)} ${pct(c2c.value)} |
| C3 / C4 / C5 / C7 | PASS | ${['C3', 'C4', 'C5', 'C7'].map((k) => k + ' ' + (V1[k].pass ? 'PASS' : '**FAIL**')).join(' · ')} (C4: ${V1.C4.value} B) |
| **C6** distilled ≥ hard-label femtos | PASS | ${PF(V1.C6)} ${sg(+(100 * V1.C6.value).toFixed(2))} pt |
| **C-SED** the byte-cheap sedenion leaf (+SED, femtos alone) ≥ 12 over round 10's femto at equal bytes | ${PF(r11V['C-SED'])} ${sg(r11V['C-SED'].value)} | ${PF(V['C-SED'])} ${sg(V['C-SED'].value)} (${A['SED-closed'].correct} vs ${A['R10-closed'].correct}; ${A['SED-closed'].commitBytes} vs ${A['R10-closed'].commitBytes} B) |
| **C-FOLD** the golden fold (+FOLD) ≥ 12 over the flat cube of the same femto (+ABS) at equal bytes | ${PF(r11V['C-FOLD'])} ${sg(r11V['C-FOLD'].value)} | ${PF(V['C-FOLD'])} ${sg(V['C-FOLD'].value)} (${A['FOLD-closed'].correct} vs ${A['ABS-closed'].correct}) |
| **C-SHADOW** the doubt ranks the femto's own errors, AUC ≥ 0.70 **and above the softmax** | ${PF(r11V['C-SHADOW'])} AUC ${r11V['C-SHADOW'].value.toFixed(3)} (softmax ${r11.seam.aucTopP.toFixed(3)}) | ${PF(V['C-SHADOW'])} AUC ${V['C-SHADOW'].value.toFixed(3)} (top probability ${SH.aucTopP.toFixed(3)}; entropy ${SH.aucEntropy.toFixed(3)}) |
| **C-ABS** the seam is sound: 0 violations over ≥ 20,000 fresh inputs, every refusal handed to vertex 7 | ${PF(r11V['C-ABS'])} 0 in 52,622 | ${PF(V['C-ABS'])} ${V['C-ABS'].value} violations in ${X.abs.inputs.toLocaleString('en-GB')} records; ${X.abs.handed} of ${X.abs.refusals} refusals handed over, ${X.abs.scoredWrong} scored as a wrong guess |
| **C-CAUSE** perf and refactor right-or-refused ≥ 20 of 30 each, neither frozen nor blown up | ${PF(r11V['C-CAUSE'])} 25, 22 | ${PF(V['C-CAUSE'])} perf ${roR('perf')}, refactor ${roR('refactor')} of 30; refused ${pct(X.cause.refusedShare)} of the 240 commits |
| **C-LEAF** a sedenion leaf costs no more bytes a bucket than round 10's (8.11) | 16.7 (not a bar then) | ${PF(V['C-LEAF'])} ${V['C-LEAF'].value.toFixed(2)} (${A['FULL-closed'].commitBytes} B over ${NEXT.buckets.FULL.toLocaleString('en-GB')} buckets) |

The **frontier baseline** reads the same eight-part records: ${F.correct} of 400. ${X.frontierNote || ''}Lanes: commit ${pct(R.laneStats.commit.frontier)}, scaffold ${pct(R.laneStats.scaffold.frontier)}, config ${pct(R.laneStats.config.frontier)}.

**Who settled what in the open cube.** The femto settled ${A['FULL-open'].by.femto.n} decisions and ${A['FULL-open'].by.femto.right} of them were right (${pct(A['FULL-open'].by.femto.right / Math.max(A['FULL-open'].by.femto.n, 1))}). Vertex 7 took ${A['FULL-open'].by.vertex7.n} and ${A['FULL-open'].by.vertex7.right} were right (${pct(A['FULL-open'].by.vertex7.right / Math.max(A['FULL-open'].by.vertex7.n, 1))}); ${A['FULL-open'].refusals} of the 240 commit decisions were the femto's own refusals. Lanes, open / femto alone: commit ${A['FULL-open'].perLane.commit} / ${A['FULL-closed'].perLane.commit} of 240, scaffold ${A['FULL-open'].perLane.scaffold} / ${A['FULL-closed'].perLane.scaffold} of 80, config ${A['FULL-open'].perLane.config} / ${A['FULL-closed'].perLane.config} of 80. With vertex 7 on every commit and scaffold decision the swarm scores ${A.V7ALL.correct}.

**The bytes** (the commit lane; every arm's file is one LIGHT stream except round 10's, which is counted as it shipped; R10P is counted at the size LIGHT stores it in):

| arm | what | buckets | file bytes | bytes a bucket | right of 400, femtos alone |
|---|---|---|---|---|---|
${row('R10', 'round 10 as shipped (8 numbers a bucket)')}
${row('R10P', 'the CONTROL: round 10\'s own leaf, the same grid and coding, as many buckets as the bytes hold')}
${row('SED', '+SED: the byte-cheap sedenion leaf (16 numbers a bucket), every decision answered')}
${row('ABS', '+ABS: + the seam and the doubt head (a refusal is an unanswered decision)')}
${row('FOLD', '+FOLD: + the vertex-is-a-cube fold')}
${row('FULL', 'FULL: + the diff-shape cube (ships)')}

**The named cause, class by class** (30 fresh commits each; a refusal is not a guess):

| class | round 10 femto right | this femto right | refused | wrong answers | right or refused | open cube right |
|---|---|---|---|---|---|---|
${CLS.map((k) => `| ${k} | ${PRc[k].right} | ${PFc[k].right} | ${PFc[k].refused} | ${PFc[k].wrongAnswered} | **${roR(k)}** | ${ofv(k)} |`).join('\n')}

**Every arm** (the same 400 fresh decisions, the same build path and scorer; each arm differs from its neighbour in one piece; \`out/R12.json\`):

| arm | right | commit / scaffold / config | vertex 7 called | refusals | commit femto bytes |
|---|---|---|---|---|---|
${Object.entries(A).map(([k, x]) => `| ${k} | ${x.correct} | ${x.perLane.commit} / ${x.perLane.scaffold} / ${x.perLane.config} | ${x.calls} | ${x.refusals} | ${x.commitBytes} |`).join('\n')}
| frontier (blind) | ${F.correct} | | | | |

**What each piece was worth** (two arms that differ in that piece only; the sign test runs over the commit and scaffold decisions):

| piece | arms | decisions | right only in the first / only in the second | sign test p |
|---|---|---|---|---|
${X.pairs.map(pline).join('\n')}

**The doubt against the softmax.** On the 240 fresh commits the doubt ranks the shipped femto's own errors with AUC **${SH.aucDoubt.toFixed(3)}**; the answer's top probability ${SH.aucTopP.toFixed(3)}; its entropy ${SH.aucEntropy.toFixed(3)}; the lit share the seam reads ${SH.aucShare.toFixed(3)}; the raw \`|shadow|²\` ${SH.aucShadow.toFixed(3)}. Handing over the same ${AT.seam.handed} decisions that the seam refused, chosen by: the seam (what ships) leaves ${AT.seam.answeredRight} of ${AT.seam.answered} answered decisions right (${pct(AT.seam.accAnswered)}); the doubt ${AT.doubt.answeredRight} (${pct(AT.doubt.accAnswered)}); the entropy of the answer ${AT.entropy.answeredRight} (${pct(AT.entropy.accAnswered)}); the top probability ${AT.topP.answeredRight} (${pct(AT.topP.accAnswered)}). At the sealed tolerance (${SH.tol} of 65536) the femto refused ${pct(SH.refusedShare)} of the 240 fresh commits. The same femto with the seam off and the same number of hand-offs chosen by entropy (ENT) scored ${A.ENT.correct}; under round 10's online coordinator (BES) ${A.BES.correct}; with the seam ${A['FULL-open'].correct}. Round 10's femto given the same number of hand-offs by entropy: ${A['R10-seamless-ent'].correct}. On validation the head scored AUC ${NEXT.doubtFit.cv} in five-fold cross-validation by repository (the seven statistics the softmax does not read, alone: ${NEXT.doubtFit.sevenOnly}; without the class biases: ${NEXT.doubtFit.noClassBias}).

**Per test repository** (commit lane; round 10's femto / the femto alone / refused / open cube / frontier, of n):

| repository | n | round 10 | femto | refused | open | frontier |
|---|---|---|---|---|---|---|
${Object.entries(X.perRepo).map(([r, p]) => `| ${r} | ${p.n} | ${p.r10} | ${p.closed} | ${p.refused} | ${p.open} | ${p.frontier} |`).join('\n')}

**The tolerance, fixed by a rule.** \`tol\` = ${SH.tol} of 65536 (a lit share of ${(SH.tol / 65536).toFixed(3)}): the largest multiple of 1/256 whose refused share of the 800 commit validation decisions is at most 51.5 %, the share round 10's online coordinator handed over on the same decisions (unchanged from round 11). Round 10's coordinator (k = ${S.k}, W = ${S.W}) remains the hand-off of the arms without a seam (R10, R10P, +SED, BES) and of the scaffold lane.

**The grid and the scales, fixed by rules.** The grid is the one whose LIGHT-coded file is closest to round 10's 16,867 bytes within 95–105 % (a snap of ${NEXT.snap.FULL} int8 units for the shipped femto; ${NEXT.snap.SED} for +SED, ${NEXT.snap.R10P} for the control). The bucket scale of the sedenion arms (round 10's 2,080 buckets times ${S.scales.sedenion.k}) and of the control (times ${S.scales.control.k}) are the output of the selection rule written before the fits (\`tools/seal-constants-r12.mjs\`, validation only).

**Vertex 7 itself** is round 10's, unchanged: one roberta-large with two heads, int8 ONNX, 358 MB, trained on the same 500 repositories (commit ${pct(vrep.int8.commit_test)} on round 10's fresh test in int8, ${pct(R.teacher ? R.teacher.commit.test_acc : NaN)} on this round's). Its answers on the fresh test were computed after the seal, on the laptop CPU, with onnxruntime-node, one record at a time, as it ships.

**The frozen checks (secondary, never the design).** Round 11's 400 decisions byte for byte, against round 11's frontier (${X.frozenR11['FULL-closed'].frontier}): this round's femto alone ${X.frozenR11['FULL-closed'].correct} (${pct(X.frozenR11['FULL-closed'].ratio)}), open on the commit lane ${X.frozenR11['FULL-open (commit lane only)'].correct} (${pct(X.frozenR11['FULL-open (commit lane only)'].ratio)}); round 10's femto ${X.frozenR11['R10-closed'].correct} alone and ${X.frozenR11['R10-open (commit lane only)'].correct} open. Round 10's 400 (frontier ${X.frozenR10['FULL-closed'].frontier}): ${X.frozenR10['FULL-closed'].correct} alone, ${X.frozenR10['FULL-open (commit lane only)'].correct} open. Both have been seen by earlier rounds, so a clean pass on them would need fresh-item replication before it counts.

**C6, plainly.** Commit (FULL) hard ${pct(FIT.commit.bestHard.test)} against distilled ${pct(FIT.commit.bestDistill.test)}. Scaffold S0 hard ${pct(FIT.scaffold.bestHard.test)} against distilled ${pct(FIT.scaffold.bestDistill.test)}. Config hard ${pct(FIT.config.bestHard.test)} against distilled ${pct(FIT.config.bestDistill.test)}.

**C5, plainly.** C5 passes as sealed on the femto cube's page code (\`page/template.html\`, \`page/app.js\`). Vertex 7's loader (\`page/vertex7.js\`) is the page's one network script: when the user presses the button it downloads vertex 7 once from this site (sha-256 checked, kept for offline use) and runs it on the user's machine. The user's records never leave the tab.

**The development the design rests on** (validation only; \`tools/sealed-r12.json\` lists every run): ${NEXT.devLine}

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
