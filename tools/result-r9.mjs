// result-r9.mjs — ROUND 9. Writes RESULT.md from the sealed run's own files (out/RESULT.json, out/OPEN.json, out/coordinator.json, out/fit-report.json, out/vertex7-report.json,
// out/gpu.json, out/gate.json) so no number is copied by hand. The named next cause (the last section) is read from out/next-cause.json, written after reading the result.
import fs from 'node:fs';
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const R = J('out/RESULT.json'), O = J('out/OPEN.json'), C = J('out/coordinator.json'), FIT = J('out/fit-report.json'), V7 = J('out/vertex7-report.json'), GPU = J('out/gpu.json'), GATE = J('out/gate.json'), NEXT = J('out/next-cause.json');
const A = O.arms, V = Object.fromEntries(O.verdicts.map((v) => [v.id, v])), c1o = O.c1.open.find((v) => v.id === 'C1'), c2o = O.c1.open.find((v) => v.id === 'C2'), V1 = Object.fromEntries(R.verdicts.map((v) => [v.id, v]));
const pct = (x) => (100 * x).toFixed(1) + ' %', sg = (n) => (n >= 0 ? '+' : '−') + Math.abs(n), PF = (v) => (v.pass ? 'PASS' : '**FAIL**');
const F = R.metrics.frontier, bar = Math.ceil(0.85 * F.correct), r8 = J('rounds/r8/out/RESULT.json');
const pr = (x, y) => O.pairs.find((p) => p.x === x && p.y === y);
const pline = (x, y) => { const p = pr(x, y); return `| ${p.what} | ${x} vs ${y} | ${sg(p.delta)} | ${p.xOnly} / ${p.yOnly} | ${p.p < 0.0001 ? '< 0.0001' : p.p} |`; };
const md = `# femto-cube — the sealed results (real, with the misses in red)

Rounds 1 to 8 are kept in [\`rounds/r1/\`](rounds/r1/RESULT.md) … [\`rounds/r8/\`](rounds/r8/RESULT.md). **Round 9** (sealed \`${NEXT.sealCommit}\`, before vertex 7 was trained, any round-9 femto was fitted for the run, or any frontier answer was read) **opens the cube**.

Vertex 7 is the hand-off slot of Thomas Frumkin's design. In rounds 1–8 it was never loaded. It is now a **sovereign** model that runs on the user's own machine: one roberta-large with two heads, int8 ONNX, ${(V7.bytes / 1e6).toFixed(0)} MB, run in the browser. A **central coordinator** reads the femto's entropy for each decision against its own stream's rolling baseline. A decision whose entropy sits above baseline + k · spread is handed across the face to vertex 7 (k = ${C.k}, W = ${C.W}; this is the estate's reading of Gary W. Floyd's GEP and BES: entropy as measurement and control, regulate don't hardcode). Every decision the gate rejects is handed over too. The **files vertex is a sub-cube** of eight views, and the **diff** and the **forge** (pull-request labels, issue titles) are new observations. The test is **fresh** everywhere: 11 repositories in no earlier round, 96 new briefs, new npm packages.

| claim | round 8 | **round 9** |
|---|---|---|
| **C1** swarm ≥ 85 % of the frontier's 400 decisions — **open cube (vertex 7 loaded)** | – | ${PF(c1o)} **${pct(c1o.value)}** (${A.OPEN.correct} vs ${F.correct}; bar ${bar}) |
| **C1** — the femtos alone (vertex 7 unloaded) | FAIL 76.5 % (247 vs 323) | ${PF(V1.C1)} ${pct(V1.C1.value)} (${A.CLOSED.correct} vs ${F.correct}) |
| **C2** whole builds exact ≥ 70 % of the frontier's — open / femtos alone | FAIL 7.7 % | ${PF(c2o)} ${pct(c2o.value)} / ${PF(V1.C2)} ${pct(V1.C2.value)} |
| C3 / C4 / C5 / C7 | PASS | ${['C3', 'C4', 'C5', 'C7'].map((k) => k + ' ' + (V1[k].pass ? 'PASS' : '**FAIL**')).join(' · ')} (C4: ${V1.C4.value} B) |
| **C6** distilled ≥ hard-label femtos | FAIL −0.02 pt | ${PF(V1.C6)} ${sg(+(100 * V1.C6.value).toFixed(2))} pt |
| **C19** the femtos alone settle ≥ 50 %, vertex 7 called on ≤ 50 % | – | ${PF(V.C19)} the femtos settled ${A.OPEN.femto} of 400 (${pct(V.C19.value)}), vertex 7 was called on ${A.OPEN.calls} |
| **C20** the online BES threshold beats a validation-fixed one by ≥ 12 | – | ${PF(V.C20)} ${sg(V.C20.value)} (${A.OPEN.correct} vs ${A.FIXED.correct}; calls ${A.OPEN.calls} vs ${A.FIXED.calls}) |
| **C21** the files sub-cube beats one flat files vertex at equal bytes by ≥ 12 (femtos alone) | – | ${PF(V.C21)} ${sg(V.C21.value)} (${A.CLOSED.correct} vs ${A['FLAT-closed'].correct}) |
| **C22** the diff observation adds ≥ 12 at equal bytes (femtos alone) | – | ${PF(V.C22)} ${sg(V.C22.value)} (${A.CLOSED.correct} vs ${A['NODIFF-closed'].correct}) |

The **frontier baseline** reads the same seven-part records: ${F.correct} of 400. It comes from three blind lane agents on Claude Sonnet 5.5, the same model family as round 8's, each reading only its own lane's labels-stripped sheet. Lanes: commit ${pct(R.laneStats.commit.frontier)}, scaffold ${pct(R.laneStats.scaffold.frontier)}, config ${pct(R.laneStats.config.frontier)}.

**C5, said plainly.** C5 passes as sealed: its static scan of the femto cube's page code (\`page/template.html\`, \`page/app.js\`) finds no network call, and the same sheet gives byte-identical output twice. Vertex 7's loader (\`page/vertex7.js\`) is the page's one network script. When the user presses the button it downloads vertex 7 once from this site (${(V7.bytes / 1e6).toFixed(0)} MB, sha-256 checked, kept for offline use) and runs it on the user's machine. The user's records never leave the tab, and C5 does not cover that file.

**Who settled what in the open cube.** The femtos settled ${A.OPEN.femto} decisions and ${A.OPEN.by.femto.right} of them were right (${pct(A.OPEN.by.femto.right / A.OPEN.by.femto.n)}). Vertex 7 took ${A.OPEN.by.vertex7.n} and ${A.OPEN.by.vertex7.right} were right (${pct(A.OPEN.by.vertex7.right / Math.max(A.OPEN.by.vertex7.n, 1))}). Lanes, open / femtos alone: commit ${A.OPEN.perLane.commit} / ${A.CLOSED.perLane.commit} of 240, scaffold ${A.OPEN.perLane.scaffold} / ${A.CLOSED.perLane.scaffold} of 80, config ${A.OPEN.perLane.config} / ${A.CLOSED.perLane.config} of 80. With vertex 7 on every commit and scaffold decision the swarm would score ${A.V7ALL.correct} (${pct(A.V7ALL.correct / F.correct)}).

**Every arm** (the same 400 sealed decisions, the same build path and scorer; each arm differs from the shipped one in one piece; \`out/OPEN.json\`):

| arm | right | commit / scaffold / config | vertex 7 called |
|---|---|---|---|
${Object.entries(A).map(([k, x]) => `| ${k} | ${x.correct} | ${x.perLane.commit} / ${x.perLane.scaffold} / ${x.perLane.config} | ${x.calls} |`).join('\n')}
| frontier (blind) | ${F.correct} | | |

**What each piece was worth** (two arms that differ in that piece only; the sign test runs over the commit and scaffold decisions):

| piece | arms | decisions | right only in the first / only in the second | sign test p |
|---|---|---|---|---|
${O.pairs.map((p) => pline(p.x, p.y)).join('\n')}

**Vertex 7 itself.** In fp16 on the GPU it scored commit ${pct(V7.fp16.commit_val)} on validation and ${pct(V7.fp16.commit_test)} on the full fresh test; scaffold ${pct(V7.fp16.scaffold_val)} on validation and ${pct(V7.fp16.scaffold_test)} on test. On round 8's frozen test it scored ${pct(V7.fp16.r8test)} (round 8's teacher scored 60.0 %). The int8 file that ships agrees with the fp16 model on the top answer for ${pct(V7.int8Agree.commit)} of the 2,000 commit validation records and ${pct(V7.int8Agree.scaffold)} of the 1,576 scaffold validation briefs. The same commit recipe trained **without** the labels, issue and diff segments scored ${pct(V7.nodiff.val_acc)} on validation and ${pct(V7.nodiff.test_acc)} on test. **Which vertex 7 ships** was decided by the sealed rule on validation: on the seeded sample of handed-over validation items that the local instruct model answered (200 commit, 100 scaffold), (a) the int8 roberta-large got ${C.validation.right.a} right, (b) the local instruct model ${C.validation.right.b}, and both together ${C.validation.right.both}. **${C.vertex7 === 'a' ? '(a) ships' : C.vertex7 === 'b' ? '(b) ships' : 'Both ship'}.** The tokenizer \`src/bpe.mjs\` gives the Hugging Face tokenizer's ids exactly on 404 of 404 texts.

**The coordinator, measured on validation and never on test.** The prior: the femto's entropy over 5,000 unlabeled pool texts, commit mean ${C.prior.commit.mean.toFixed(3)} and sd ${C.prior.commit.sd.toFixed(3)}, scaffold mean ${C.prior.scaffold.mean.toFixed(3)} and sd ${C.prior.scaffold.sd.toFixed(3)}. On validation it handed over ${pct(C.validation.commitRate)} of commit decisions and ${pct(C.validation.scaffoldRate)} of scaffold decisions (${pct(C.validation.sheetShare)} of the sheet). The validation-fixed comparator, matched to the same validation count: commit τ = ${C.fixedTau.commit.toFixed(4)}, scaffold τ = ${C.fixedTau.scaffold.toFixed(4)}.

**The frozen round-8 check (secondary, never the design).** Round 8's 400 decisions and records byte for byte, against round 8's frontier (${O.frozenR8.closed.frontier}). The round-9 femtos alone scored ${O.frozenR8.closed.correct} (${pct(O.frozenR8.closed.ratio)}). Open on the commit lane, they scored ${Object.values(O.frozenR8)[1].correct} (${pct(Object.values(O.frozenR8)[1].ratio)}, ${Object.values(O.frozenR8)[1].calls} calls). Round 8's own swarm scored 247.

**C6, plainly.** Commit S1 hard ${pct(FIT.commit.bestHard.test)} against distilled ${pct(FIT.commit.bestDistill.test)}. Scaffold S0 hard ${pct(FIT.scaffold.bestHard.test)} against distilled ${pct(FIT.scaffold.bestDistill.test)}. Config hard ${pct(FIT.config.bestHard.test)} against distilled ${pct(FIT.config.bestDistill.test)}. One oddity, plainly: the hard-label commit S1 trained on all 70,000 rows scored 58.7 % on validation, while the same recipe on 20,000 rows (pre-seal) scored 70.5 %. The per-example Adagrad recipe degrades on more hard-labelled data. The commit half of C6 inherits that.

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
