# femto-cube — the sealed results (real, with the misses in red)

Rounds 1 to 11 are kept in [`rounds/r1/`](rounds/r1/RESULT.md) … [`rounds/r11/`](rounds/r11/RESULT.md). **Round 12** (sealed `99b0e67`, before any round-12 femto was fitted for the run, vertex 7 answered a fresh item, or any frontier answer was read) **makes the sedenion leaf cost what a round-10 leaf costs: the commit femto's weights sit on a grid of a few levels and the file is one LIGHT stream, so the same bytes hold 6,210 buckets where round 10's held 2,080; and its doubt is a head fitted on repositories it never trained on.**

Round 11 named two causes: **bytes, not algebra** (a sedenion leaf cost two round-10 leaves a bucket, so at equal bytes the fusion held half the buckets: C-SED −8, C-FOLD −2) and **a doubt trained on the femto's own correctness** (C-SHADOW 0.681 against the softmax's 0.725). Round 12 changes the substrate once more, the **topology** (the byte-geometry of the leaf), and measures at equal bytes on a fresh test: **16 new repositories** (240 commit decisions, 30 per class), 96 new briefs, 126 new package files.

| claim | round 11 | **round 12** |
|---|---|---|
| **C1** swarm ≥ 85 % of the frontier's 400 decisions — **open cube** | PASS 87.1 % | PASS **90.4 %** (311 vs 344; bar 293) |
| **C1** — the femto alone (vertex 7 unloaded; a refusal is an unanswered decision) | **FAIL** 59.8 % | **FAIL** 61.3 % (211 vs 344) |
| **C2** whole builds exact ≥ 70 % of the frontier's — open / femto alone | FAIL / FAIL | **FAIL** 67.5 % / **FAIL** 2.5 % |
| C3 / C4 / C5 / C7 | PASS | C3 PASS · C4 PASS · C5 PASS · C7 PASS (C4: 44559 B) |
| **C6** distilled ≥ hard-label femtos | PASS | PASS +0.54 pt |
| **C-SED** the byte-cheap sedenion leaf (+SED, femtos alone) ≥ 12 over round 10's femto at equal bytes | **FAIL** −8 | **FAIL** +11 (264 vs 253; 16695 vs 16867 B) |
| **C-FOLD** the golden fold (+FOLD) ≥ 12 over the flat cube of the same femto (+ABS) at equal bytes | **FAIL** −2 | **FAIL** −16 (211 vs 227) |
| **C-SHADOW** the doubt ranks the femto's own errors, AUC ≥ 0.70 **and above the softmax** | **FAIL** AUC 0.681 (softmax 0.725) | PASS AUC 0.801 (top probability 0.757; entropy 0.739) |
| **C-ABS** the seam is sound: 0 violations over ≥ 20,000 fresh inputs, every refusal handed to vertex 7 | PASS 0 in 52,622 | PASS 0 violations in 54,974 records; 125 of 125 refusals handed over, 0 scored as a wrong guess |
| **C-CAUSE** perf and refactor right-or-refused ≥ 20 of 30 each, neither frozen nor blown up | PASS 25, 22 | PASS perf 22, refactor 23 of 30; refused 52.1 % of the 240 commits |
| **C-LEAF** a sedenion leaf costs no more bytes a bucket than round 10's (8.11) | 16.7 (not a bar then) | PASS 2.76 (17132 B over 6,210 buckets) |

The **frontier baseline** reads the same eight-part records: 344 of 400. Lanes: commit 76.7 %, scaffold 100.0 %, config 100.0 %.

**Who settled what in the open cube.** The femto settled 239 decisions and 197 of them were right (82.4 %). Vertex 7 took 161 and 114 were right (70.8 %); 125 of the 240 commit decisions were the femto's own refusals. Lanes, open / femto alone: commit 161 / 77 of 240, scaffold 72 / 56 of 80, config 78 / 78 of 80. With vertex 7 on every commit and scaffold decision the swarm scores 323.

**The bytes** (the commit lane; every arm's file is one LIGHT stream except round 10's, which is counted as it shipped; R10P is counted at the size LIGHT stores it in):

| arm | what | buckets | file bytes | bytes a bucket | right of 400, femtos alone |
|---|---|---|---|---|---|
| R10 | round 10 as shipped (8 numbers a bucket) | 2,080 | 16,867 | 8.11 | 253 |
| R10P | the CONTROL: round 10's own leaf, the same grid and coding, as many buckets as the bytes hold | 10,400 | 16,999 | 1.63 | 268 |
| SED | +SED: the byte-cheap sedenion leaf (16 numbers a bucket), every decision answered | 6,240 | 16,695 | 2.68 | 264 |
| ABS | +ABS: + the seam and the doubt head (a refusal is an unanswered decision) | 6,240 | 16,831 | 2.70 | 227 |
| FOLD | +FOLD: + the vertex-is-a-cube fold | 6,144 | 16,628 | 2.71 | 211 |
| FULL | FULL: + the diff-shape cube (ships) | 6,210 | 17,132 | 2.76 | 211 |

**The named cause, class by class** (30 fresh commits each; a refusal is not a guess):

| class | round 10 femto right | this femto right | refused | wrong answers | right or refused | open cube right |
|---|---|---|---|---|---|---|
| feat | 21 | 11 | 13 | 6 | **24** | 20 |
| fix | 21 | 10 | 16 | 4 | **26** | 23 |
| docs | 24 | 24 | 5 | 1 | **29** | 27 |
| refactor | 3 | 0 | 23 | 7 | **23** | 13 |
| test | 23 | 19 | 10 | 1 | **29** | 25 |
| chore | 9 | 7 | 15 | 8 | **22** | 15 |
| ci-build | 18 | 6 | 21 | 3 | **27** | 24 |
| perf | 0 | 0 | 22 | 8 | **22** | 14 |

**Every arm** (the same 400 fresh decisions, the same build path and scorer; each arm differs from its neighbour in one piece; `out/R12.json`):

| arm | right | commit / scaffold / config | vertex 7 called | refusals | commit femto bytes |
|---|---|---|---|---|---|
| R10-closed | 253 | 119 / 56 / 78 | 0 | 0 | 16867 |
| R10-open | 310 | 160 / 72 / 78 | 157 | 0 | 16867 |
| R10P-closed | 268 | 134 / 56 / 78 | 0 | 0 | 16999 |
| R10P-open | 310 | 160 / 72 / 78 | 144 | 0 | 16999 |
| SED-closed | 264 | 130 / 56 / 78 | 0 | 0 | 16695 |
| SED-open | 315 | 165 / 72 / 78 | 152 | 0 | 16695 |
| ABS-closed | 227 | 93 / 56 / 78 | 0 | 114 | 16831 |
| ABS-open | 314 | 164 / 72 / 78 | 150 | 114 | 16831 |
| FOLD-closed | 211 | 77 / 56 / 78 | 0 | 130 | 16628 |
| FOLD-open | 313 | 163 / 72 / 78 | 166 | 130 | 16628 |
| FULL-closed | 211 | 77 / 56 / 78 | 0 | 125 | 17132 |
| FULL-open | 311 | 161 / 72 / 78 | 161 | 125 | 17132 |
| ENT | 310 | 160 / 72 / 78 | 161 | 0 | 17132 |
| BES | 311 | 161 / 72 / 78 | 162 | 0 | 17132 |
| V7ALL | 323 | 172 / 73 / 78 | 320 | 125 | 17132 |
| R10-seamless-ent | 313 | 163 / 72 / 78 | 161 | 0 | 16867 |
| frontier (blind) | 344 | | | | |

**What each piece was worth** (two arms that differ in that piece only; the sign test runs over the commit and scaffold decisions):

| piece | arms | decisions | right only in the first / only in the second | sign test p |
|---|---|---|---|---|
| what the packing alone is worth to round 10's femto: the same leaf, a grid and LIGHT, as many buckets as the same bytes hold, femtos alone | R10P-closed vs R10-closed | +15 | 23 / 8 | 0.0107 |
| the sedenion leaf against round 10's leaf at the same packing and the same bytes, femtos alone (what the algebra's 16 dimensions add once the packing is the same) | SED-closed vs R10P-closed | −4 | 12 / 16 | 0.5716 |
| the byte-cheap sedenion leaf (+SED) against round 10's femto as shipped, femtos alone (C-SED) | SED-closed vs R10-closed | +11 | 18 / 7 | 0.0433 |
| the seam trained and refusing (+ABS) against the state alone, femtos alone (a refusal is an unanswered decision) | ABS-closed vs SED-closed | −37 | 3 / 40 | < 0.0001 |
| the golden fold (+FOLD) against the flat cube (+ABS), femtos alone (C-FOLD) | FOLD-closed vs ABS-closed | −16 | 8 / 24 | 0.007 |
| the diff-shape views (FULL) against +FOLD, femtos alone | FULL-closed vs FOLD-closed | +0 | 10 / 10 | 1 |
| the whole fusion against round 10, femtos alone | FULL-closed vs R10-closed | −42 | 2 / 44 | < 0.0001 |
| the seam against the coordinator, same femto family, open cube | ABS-open vs SED-open | −1 | 9 / 10 | 1 |
| the golden fold, open cube | FOLD-open vs ABS-open | −1 | 10 / 11 | 1 |
| the diff-shape views, open cube | FULL-open vs FOLD-open | −2 | 6 / 8 | 0.7905 |
| the whole fusion against round 10, open cube | FULL-open vs R10-open | +1 | 12 / 11 | 1 |
| the byte-cheap sedenion leaf, open cube (both under the coordinator) | SED-open vs R10-open | +5 | 12 / 7 | 0.3593 |
| the sedenion leaf against round 10's leaf at the same packing, open cube | SED-open vs R10P-open | +5 | 14 / 9 | 0.4049 |
| the seam's refusals against the same number of hand-offs chosen by entropy, same femto (what the algebra's refusal is worth) | FULL-open vs ENT | +1 | 3 / 2 | 1 |
| the seam against round 10's online coordinator on the same femto | FULL-open vs BES | +0 | 5 / 5 | 1 |
| vertex 7 on everything against the open cube (what the femtos cost) | V7ALL vs FULL-open | +12 | 14 / 2 | 0.0042 |
| the fusion open cube against round 10's femto given the same number of hand-offs by entropy | FULL-open vs R10-seamless-ent | −2 | 8 / 10 | 0.8145 |

**The doubt against the softmax.** On the 240 fresh commits the doubt ranks the shipped femto's own errors with AUC **0.801**; the answer's top probability 0.757; its entropy 0.739; the lit share the seam reads 0.729; the raw `|shadow|²` 0.641. Handing over the same 125 decisions that the seam refused, chosen by: the seam (what ships) leaves 77 of 115 answered decisions right (67.0 %); the doubt 88 (76.5 %); the entropy of the answer 78 (67.8 %); the top probability 81 (70.4 %). At the sealed tolerance (48128 of 65536) the femto refused 52.1 % of the 240 fresh commits. The same femto with the seam off and the same number of hand-offs chosen by entropy (ENT) scored 310; under round 10's online coordinator (BES) 311; with the seam 311. Round 10's femto given the same number of hand-offs by entropy: 313. On validation the head scored AUC 0.7808 in five-fold cross-validation by repository (the seven statistics the softmax does not read, alone: 0.7177; without the class biases: 0.74).

**Per test repository** (commit lane; round 10's femto / the femto alone / refused / open cube / frontier, of n):

| repository | n | round 10 | femto | refused | open | frontier |
|---|---|---|---|---|---|---|
| marktext/marktext | 19 | 12 | 7 | 10 | 16 | 15 |
| Greedysky/TTKMusicPlayer | 10 | 3 | 3 | 6 | 5 | 6 |
| jpudysz/react-native-unistyles | 19 | 9 | 8 | 7 | 13 | 16 |
| leandrocp/mdex | 20 | 8 | 6 | 9 | 13 | 17 |
| supabase/supabase-flutter | 18 | 8 | 7 | 9 | 12 | 15 |
| arkntools/arknights-toolbox | 10 | 4 | 2 | 4 | 4 | 6 |
| the-momentum/open-wearables | 13 | 7 | 3 | 7 | 9 | 11 |
| usememos/memos | 12 | 7 | 5 | 4 | 8 | 10 |
| acsandmann/rift | 18 | 8 | 3 | 14 | 12 | 17 |
| rukamori/ArchiveTune | 17 | 7 | 4 | 12 | 9 | 9 |
| 1Panel-dev/CordysCRM | 18 | 6 | 6 | 10 | 12 | 8 |
| enzonotario/dolarapi.com | 13 | 10 | 7 | 4 | 10 | 12 |
| obra/superpowers | 13 | 8 | 7 | 2 | 7 | 9 |
| rubycdp/ferrum | 16 | 10 | 4 | 11 | 15 | 15 |
| ATQQ/sugar-blog | 14 | 8 | 4 | 8 | 10 | 12 |
| kawre/leetcode.nvim | 10 | 4 | 1 | 8 | 6 | 6 |

**The tolerance, fixed by a rule.** `tol` = 48128 of 65536 (a lit share of 0.734): the largest multiple of 1/256 whose refused share of the 800 commit validation decisions is at most 51.5 %, the share round 10's online coordinator handed over on the same decisions (unchanged from round 11). Round 10's coordinator (k = 0.25, W = 64) remains the hand-off of the arms without a seam (R10, R10P, +SED, BES) and of the scaffold lane.

**The grid and the scales, fixed by rules.** The grid is the one whose LIGHT-coded file is closest to round 10's 16,867 bytes within 95–105 % (a snap of 24 int8 units for the shipped femto; 15 for +SED, 18 for the control). The bucket scale of the sedenion arms (round 10's 2,080 buckets times 3) and of the control (times 5) are the output of the selection rule written before the fits (`tools/seal-constants-r12.mjs`, validation only).

**Vertex 7 itself** is round 10's, unchanged: one roberta-large with two heads, int8 ONNX, 358 MB, trained on the same 500 repositories (commit 66.7 % on round 10's fresh test in int8, 71.7 % on this round's). Its answers on the fresh test were computed after the seal, on the laptop CPU, with onnxruntime-node, one record at a time, as it ships.

**The frozen checks (secondary, never the design).** Round 11's 400 decisions byte for byte, against round 11's frontier (333): this round's femto alone 208 (62.5 %), open on the commit lane 285 (85.6 %); round 10's femto 250 alone and 285 open. Round 10's 400 (frontier 317): 219 alone, 291 open. Both have been seen by earlier rounds, so a clean pass on them would need fresh-item replication before it counts.

**C6, plainly.** Commit (FULL) hard 35.4 % against distilled 32.1 %. Scaffold S0 hard 67.7 % against distilled 71.9 %. Config hard 97.6 % against distilled 98.4 %.

**C5, plainly.** C5 passes as sealed on the femto cube's page code (`page/template.html`, `page/app.js`). Vertex 7's loader (`page/vertex7.js`) is the page's one network script: when the user presses the button it downloads vertex 7 once from this site (sha-256 checked, kept for offline use) and runs it on the user's machine. The user's records never leave the tab.

**The development the design rests on** (validation only; `tools/sealed-r12.json` lists every run): the sedenion leaf's best scale was k = 3 (6,240 buckets: 56.5 % of the 800 balanced decisions, 58.3 % by class on 1,482 natural-mix records), the control's k = 5 (10,400 buckets of round 10's own leaf: 55.5 % / 60.2 %), round 10's femto 48.9 % / 52.9 % as shipped (50.0 % / 51.4 % refitted on hard labels); the hard-label pilots of the five arms at the chosen scales read R10P 55.5 %, +SED 56.5 %, +ABS 56.3 %, +FOLD 55.1 %, FULL 53.8 %; the sealed distilled fits read 54.3 %, 50.8 %, 50.4 %, 52.5 %, 50.0 % on the same decisions. The doubt head's five-fold cross-validated AUC by repository on validation: 0.773 (+SED), 0.773 (+ABS), 0.787 (+FOLD), 0.781 (FULL), against the answer's entropy 0.715, 0.721, 0.742, 0.739.

**What was shrunk, and why, exactly:**
1. The leaf stays 16 numbers wide. The octonion lift (8-number leaves lifted into the sedenion by the vertices' golden roles, round 11's proposed fix) is built into the kernel, gated and measured, and is not what ships: at 6,240 buckets it scored 52.3 % / 58.2 % on validation against the 16-number leaf's 56.5 % / 58.3 % and round 10's own leaf's 55.5 % / 60.2 % at equal bytes.
2. The fold is at two vertices, as in round 11 (the files cube and the diff-shape cube); a cube of cubes of cubes is not built.
3. No quantisation-aware training: the grid is set after training, by the bytes. Training on a grid (7, 15 or 31 levels from epoch 4) was built and measured on three models; the files were 24 to 25 KB for 3,100 to 4,200 buckets, no smaller and no more accurate.
4. The doubt's inputs include the answer's own top probability and entropy and a bias for each answered class. They were added before the seal, after the seven statistics the softmax does not read lost to the softmax on validation (cross-validated AUC 0.67 to 0.72 against 0.75 to 0.77). On the fresh test the seven alone rank the errors at 0.740 against the softmax's 0.757 (top probability) and 0.739 (entropy); the nine without the class biases at 0.769; with the class biases, as shipped, at 0.801. The part of the doubt that the softmax lacks is mostly the class bias, how often an answer of that class is wrong, not the cross-view disagreement.
5. The recipe is round 10's and round 11's (distilled from vertex 7's soft targets, T = 2, alpha 0.5, 19,621 unlabeled pool records). It cost this packed femto 5.7 points on validation (56.5 % on hard labels, 50.8 % distilled, +SED) where it cost round 10's femto about one (50.0 % to 48.9 %). The pre-registered expectation said 'about a point': it was wrong, and it is why C-SED is one decision short.
6. No GPU, no retrained vertex 7; scaffold and config femtos are round 10's, byte for byte, in every arm.

**Changed after the seal, and disclosed:**
1. scripts/gate-sum-r12.mjs and out/gate.json: the 15 upstream reviewed-equivalent mutants of the vendored fifth-number kernels stay excused beside the total, as in round 11; the gate run itself (out/gate-r12.json: 243 of 243, nothing excused) and every source file are unchanged since the seal. scripts/seal.mjs's file hashes all match SEAL.json today.
2. The page (page/template.html, page/app.js, scripts/make-page.mjs), its tests (test/page.test.mjs), the result and readme writers (tools/result-r12.mjs, tools/readme-r12.mjs, tools/next-cause-r12.mjs), the headless Chrome walker (scripts/walk-r12.mjs) and the command-line runner's display of the doubt (scripts/cli.mjs) were written or revised after the seal. None of them feeds a score.
3. tools/doubt-ablate-r12.mjs is a post-run diagnostic: it refits the doubt head three ways on the same 800 validation decisions and scores each on the 240 fresh commits (out/doubt-ablation.json). It changes nothing that shipped and no bar.
4. tools/doubt-margin-r12.mjs is a post-run diagnostic: it scores the shipped doubt head and the softmax's two readings on the 240 fresh commits and on the 800 validation decisions, and redraws the 16 fresh repositories 4,000 times (seeded) for the margin's interval (out/doubt-margin.json): the doubt's margin over the softmax's best reading is +0.044 AUC (95% interval by repository 0.015 to 0.071) and it is above both softmax readings in 99.9% of the redraws. It changes nothing that shipped and no verdict.
5. The blind frontier baseline (three Claude Sonnet 5.5 lane agents), vertex 7's answers on the fresh test and the five distilled fits ran after the seal, as sealed.

**Gates.** Round 12. Changed: src/sedenion.mjs 210/210 (the leaf dimension, the lift, the LIGHT-coded body, the doubt head). New: src/claims-r12.mjs 33/33. The vendored LIGHT codec (vendor/light/codec.mjs, Thomas Frumkin's) is byte-identical to its upstream pin and is exercised by the sedenion tests on every coded shape. Every other kernel (validate, gate, router, emit, build, claims, claims-fold, claims-stitch, claims-cube, coordinator, claims-open, bpe, claims-r10, claims-r11, dshape, featurize, femto, and the vendored fifth-number kernels) is byte-identical to its gated round-11 copy, checked by scripts/seal.mjs. 1638 of 1638 mutants killed across the kernels; 15 more mutants of the vendored fifth-number kernels are equivalent to the original (no test can tell them apart) and are excused, each with its written reason in vendor/fifth-number/src/witness.baseline.json. The gate run itself (out/gate-r12.json) is clean: 243 of 243, nothing excused, no survivor.

**GPU.** None. Vertex 7 and the targets the femto learned from are round 10's (the same 500 repositories, the same recipe, the same int8 ONNX file), and nothing in round 12 changes what vertex 7 reads or learns, so no GPU was rented: every femto was fitted on the laptop CPU, and vertex 7 answered the fresh test on the laptop CPU with onnxruntime-node. Spend $0.00; no pod was created.

## The named next cause

**The exact refusal is the weakest link of the open cube, and the sedenion leaf bought no accuracy of its own.** (1) C-SED misses by one decision (+11 against a bar of +12), and the control says what bought the rest: round 10's own leaf, given the same grid and the same bytes (10,400 buckets of 8 numbers), scores +15 over round 10 as shipped, and the 16-number sedenion leaf scores −4 against it (sign test p = 0.57). The byte gain is the packing: the same bytes hold three times the buckets. At equal bytes the sedenion leaf shows no accuracy edge and the control wins, so the leaf leaves the accuracy path. What the next round chases is the packing (more buckets for the same bytes: the grid, the quantisation, the coder's contexts) and the question the numbers raise: does denser packing lose the capacity to absorb vertex 7's soft labels? Distilling cost this packed femto 5.7 points on validation (56.5 % on hard labels, 50.8 % distilled) where it cost round 10's femto about one. (2) The seam refuses exactly (C-ABS: 0 disagreements with an independent reference in 54,974 records, every refusal handed to vertex 7) but ranks the femto's errors at AUC 0.729, while the doubt, a head fitted on repositories the femto never trained on, ranks them at 0.801 (the answer's top probability 0.757, its entropy 0.739). Handing over the same 125 decisions by the doubt would have kept 88 of the 115 answered decisions right against the seam's 77: eleven decisions the open cube leaves on the table (311 of 400 against the frontier's 344). The cause for the next round is that the provable refusal does not read the evidence that ranks the errors: the class the femto answered (the class biases carry 3.2 of the doubt's 4.4 points of AUC over the softmax) and the eight views' disagreement (integer arithmetic, so it can be exact). The next substrate: a refusal that stays an exact comparison of integers and reads those two things. (3) The fold (C-FOLD −16), which goes with the sedenion leaf, moved nothing the seam did not: it changed how many commits the seam refuses (130 against 114), not how often the answered ones are right (the open cubes score 313 and 314). Whole builds exactly right (C2) reach 67.5 % of the frontier's, 2.5 points under the bar.
