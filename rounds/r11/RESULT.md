# femto-cube — the sealed results (real, with the misses in red)

Rounds 1 to 10 are kept in [`rounds/r1/`](rounds/r1/RESULT.md) … [`rounds/r10/`](rounds/r10/RESULT.md). **Round 11** (sealed `4039f3f`, before any round-11 femto was fitted for the run, vertex 7 answered a fresh item, or any frontier answer was read) **fuses the sedenion maths into the femto: the commit femto's 16-dimensional state is a sedenion, its head reads it through a zero-divisor, and the femto refuses when the algebra says it has nothing to say.**

Round 10 named its cause: the commit femto cannot represent perf (0 of 30 on its fresh test) or refactor (2 of 30), 58 of its 128 commit misses. Round 11 changes the substrate one level deeper than the diff-shape inputs round 10 registered (the **topology** of the state): the femto's hidden state is a point of the fifth number of the Cayley–Dickson tower, `fifth-number`'s gated kernels vendored byte for byte; the head reads `a · X` with `a = e1 + e10`; when the lit share of the state is within the file's tolerance the femto emits no class and the commit goes to vertex 7; every pass yields `|lit|²` and `|shadow|²`; a vertex may be a cube whose leaves are packed by golden roles; the diff-shape views feed it. Trained on the same 500 repositories as round 10, tested on **16 fresh repositories** in no earlier round (240 commit decisions, 30 per class).

| claim | round 10 | **round 11** |
|---|---|---|
| **C1** swarm ≥ 85 % of the frontier's 400 decisions — **open cube (the femto and its seam + vertex 7)** | PASS 92.7 % | PASS **87.1 %** (290 vs 333; bar 284) |
| **C1** — the femto alone (vertex 7 unloaded; a refusal is an unanswered decision) | FAIL 79.8 % | **FAIL** 59.8 % (199 vs 333) |
| **C2** whole builds exact ≥ 70 % of the frontier's — open / femto alone | FAIL / FAIL | **FAIL** 54.8 % / **FAIL** 3.2 % |
| C3 / C4 / C5 / C7 | PASS | C3 PASS · C4 PASS · C5 PASS · C7 PASS (C4: 44686 B) |
| **C6** distilled ≥ hard-label femtos | PASS | PASS +0.49 pt |
| **C-SED** the sedenion state (+SED, femtos alone) ≥ 12 over round 10's femto at equal bytes | – | **FAIL** −8 (242 vs 250; 44444 vs 44294 B) |
| **C-ABS** the seam is sound: 0 violations over ≥ 20,000 fresh inputs, every refusal handed to vertex 7 | – | PASS 0 violations in 52,622 records; 125 of 125 refusals handed over, 0 scored as a wrong guess |
| **C-CAUSE** perf and refactor right-or-refused ≥ 20 of 30 each, neither frozen nor blown up | – | PASS perf 25, refactor 22 of 30 (round 10: 0 and 2); refused 52.1 % of the 240 commits |
| **C-SHADOW** the doubt (the shadow's share of the state) ranks the femto's own errors, AUC ≥ 0.70 | – | **FAIL** AUC 0.681 (raw |shadow|² 0.616; plain entropy of the answer 0.712) |
| **C-FOLD** the golden fold (+FOLD) ≥ 12 over the flat cube of the same femto (+ABS) at equal bytes | – | **FAIL** −2 (204 vs 206) |

The **frontier baseline** reads the same eight-part records (round 10's seven parts and the shape of the change): 333 of 400. Lanes: commit 72.5 %, scaffold 99.0 %, config 100.0 %.

**Who settled what in the open cube.** The femto settled 238 decisions and 178 of them were right (74.8 %). Vertex 7 took 162 and 112 were right (69.1 %); 125 of the 240 commit decisions were the femto's own refusals. Lanes, open / femto alone: commit 139 / 61 of 240, scaffold 72 / 59 of 80, config 79 / 79 of 80. With vertex 7 on every commit and scaffold decision the swarm scores 315.

**The named cause, class by class** (30 fresh commits each; a refusal is not a guess):

| class | round 10 femto right | this femto right | refused | wrong answers | right or refused | open cube right |
|---|---|---|---|---|---|---|
| feat | 18 | 3 | 21 | 6 | **24** | 15 |
| fix | 19 | 10 | 16 | 4 | **26** | 22 |
| docs | 22 | 20 | 7 | 3 | **27** | 22 |
| refactor | 8 | 0 | 22 | 8 | **22** | 15 |
| test | 15 | 14 | 6 | 10 | **20** | 19 |
| chore | 14 | 9 | 9 | 12 | **18** | 16 |
| ci-build | 16 | 5 | 19 | 6 | **24** | 15 |
| perf | 0 | 0 | 25 | 5 | **25** | 15 |

**Every arm** (the same 400 fresh decisions, the same build path and scorer; each arm differs from its neighbour in one piece; `out/R11.json`):

| arm | right | commit / scaffold / config | vertex 7 called | refusals | commit femto bytes |
|---|---|---|---|---|---|
| R10-closed | 250 | 112 / 59 / 79 | 0 | 0 | 16867 |
| R10-open | 298 | 147 / 72 / 79 | 167 | 0 | 16867 |
| SED-closed | 242 | 104 / 59 / 79 | 0 | 0 | 17017 |
| SED-open | 297 | 146 / 72 / 79 | 175 | 0 | 17017 |
| ABS-closed | 206 | 68 / 59 / 79 | 0 | 124 | 17017 |
| ABS-open | 296 | 145 / 72 / 79 | 161 | 124 | 17017 |
| FOLD-closed | 204 | 66 / 59 / 79 | 0 | 125 | 16922 |
| FOLD-open | 293 | 142 / 72 / 79 | 162 | 125 | 16922 |
| FULL-closed | 199 | 61 / 59 / 79 | 0 | 125 | 17259 |
| FULL-open | 290 | 139 / 72 / 79 | 162 | 125 | 17259 |
| ENT | 294 | 143 / 72 / 79 | 162 | 0 | 17259 |
| BES | 293 | 142 / 72 / 79 | 165 | 0 | 17259 |
| V7ALL | 315 | 162 / 74 / 79 | 320 | 125 | 17259 |
| R10-seamless-ent | 298 | 147 / 72 / 79 | 162 | 0 | 16867 |
| frontier (blind) | 333 | | | | |

**What each piece was worth** (two arms that differ in that piece only; the sign test runs over the commit and scaffold decisions):

| piece | arms | decisions | right only in the first / only in the second | sign test p |
|---|---|---|---|---|
| the sedenion state (+SED) against round 10's femto, femtos alone (C-SED) | SED-closed vs R10-closed | −8 | 9 / 17 | 0.1686 |
| the seam trained and refusing (+ABS) against the state alone, femtos alone (a refusal is an unanswered decision) | ABS-closed vs SED-closed | −36 | 0 / 36 | < 0.0001 |
| the golden fold (+FOLD) against the flat cube (+ABS), femtos alone (C-FOLD) | FOLD-closed vs ABS-closed | −2 | 13 / 15 | 0.8506 |
| the diff-shape views (FULL) against +FOLD, femtos alone | FULL-closed vs FOLD-closed | −5 | 10 / 15 | 0.4244 |
| the whole fusion against round 10, femtos alone | FULL-closed vs R10-closed | −51 | 1 / 52 | < 0.0001 |
| the seam against the coordinator, same femto family, open cube | ABS-open vs SED-open | −1 | 9 / 10 | 1 |
| the golden fold, open cube | FOLD-open vs ABS-open | −3 | 11 / 14 | 0.69 |
| the diff-shape views, open cube | FULL-open vs FOLD-open | −3 | 9 / 12 | 0.6636 |
| the whole fusion against round 10, open cube | FULL-open vs R10-open | −8 | 15 / 23 | 0.2559 |
| the sedenion state, open cube (both under the coordinator) | SED-open vs R10-open | −1 | 8 / 9 | 1 |
| the seam's refusals against the same number of hand-offs chosen by entropy, same femto (what the algebra's refusal is worth) | FULL-open vs ENT | −4 | 7 / 11 | 0.4807 |
| the seam against round 10's online coordinator on the same femto | FULL-open vs BES | −3 | 10 / 13 | 0.6776 |
| vertex 7 on everything against the open cube (what the femtos cost) | V7ALL vs FULL-open | +25 | 31 / 6 | < 0.0001 |
| the fusion open cube against round 10's femto given the same number of hand-offs by entropy | FULL-open vs R10-seamless-ent | −8 | 12 / 20 | 0.2153 |

**The seam against plain entropy.** The doubt channel ranks the femto's own errors with AUC 0.681; the raw `|shadow|²` 0.616; the entropy of the answer 0.712; its top probability 0.725. At the sealed tolerance (43776 of 65536) the femto refused 52.1 % of the 240 fresh commits (125 hand-offs). The same femto with the seam off and the same number of hand-offs chosen by entropy (ENT) scored 294; under round 10's online coordinator (BES) 293; with the seam 290. Round 10's femto given the same number of hand-offs by entropy: 298.

**Per test repository** (commit lane; round 10's femto / the femto alone / refused / open cube / frontier, of n):

| repository | n | round 10 | femto | refused | open | frontier |
|---|---|---|---|---|---|---|
| ulsklyc/yuvomi | 17 | 8 | 3 | 10 | 10 | 13 |
| zly2006/zhihu-plus-plus | 12 | 2 | 0 | 11 | 6 | 7 |
| apache/dubbo | 18 | 10 | 8 | 6 | 11 | 11 |
| firecracker-microvm/firecracker | 17 | 7 | 6 | 8 | 11 | 10 |
| Jamailar/Beav | 17 | 5 | 3 | 9 | 9 | 13 |
| beikeshop/beikeshop | 13 | 11 | 6 | 7 | 10 | 11 |
| mingrammer/diagrams | 13 | 5 | 2 | 6 | 4 | 7 |
| gridaco/grida | 17 | 10 | 4 | 11 | 11 | 14 |
| Arthur-Ficial/apfel | 19 | 8 | 7 | 6 | 11 | 15 |
| usebruno/bruno | 16 | 5 | 3 | 8 | 7 | 10 |
| ruvnet/RuView | 17 | 11 | 5 | 10 | 13 | 14 |
| anuraghazra/github-readme-stats | 17 | 8 | 6 | 7 | 12 | 12 |
| AbsaOSS/spline | 5 | 1 | 0 | 2 | 0 | 3 |
| chantastic/sites | 10 | 6 | 3 | 5 | 4 | 7 |
| Kong/insomnia | 18 | 5 | 1 | 11 | 9 | 15 |
| microclaw/microclaw | 14 | 10 | 4 | 8 | 11 | 12 |

**The tolerance, fixed by a rule.** `tol` = 43776 of 65536 (a lit share of 0.668): the largest multiple of 1/256 whose refused share of the 800 commit validation decisions is at most 51.5 %, the share round 10's online coordinator handed over on the same decisions. Round 10's coordinator (k = 0.25, W = 64) remains the hand-off of the arms without a seam (R10, +SED, BES) and of the scaffold lane.

**Vertex 7 itself** is round 10's, unchanged: one roberta-large with two heads, int8 ONNX, 358 MB, trained on the same 500 repositories (commit 66.7 % on round 10's fresh test in int8, 67.5 % on this round's). Its answers on the fresh test were computed after the seal, on the laptop CPU, with onnxruntime-node, one record at a time, as it ships.

**The frozen checks (secondary, never the design).** Round 10's 400 decisions byte for byte, against round 10's frontier (317): the fusion alone 206 (65.0 %), open on the commit lane 278 (87.7 %); round 10's own femto 253 alone and 288 open. Round 9's (frontier 320): 217 alone, 284 open. Round 8's (frontier 323): 217 alone, 293 open. Round 10's femto has seen those decisions (its result named the cause this round fixes), so a clean pass on them would need fresh-item replication before it counts.

**C6, plainly.** Commit (FULL) hard 27.1 % against distilled 25.4 %. Scaffold S0 hard 71.9 % against distilled 75.0 %. Config hard 99.2 % against distilled 99.2 %.

**C5, plainly.** C5 passes as sealed on the femto cube's page code (`page/template.html`, `page/app.js`). Vertex 7's loader (`page/vertex7.js`) is the page's one network script: when the user presses the button it downloads vertex 7 once from this site (sha-256 checked, kept for offline use) and runs it on the user's machine. The user's records never leave the tab.

**The development the design rests on** (validation only, 800 commit decisions of 40 held-out repositories; `tools/sealed-r11.json` lists every run): SED 47.0 % (doubt AUC 0.6022), ABS 46.6 % (doubt AUC 0.7462), FOLD 47.5 % (doubt AUC 0.6851), FULL 48.0 % (doubt AUC 0.7167); round 10's R8, hard labels, on the same decisions: 50.0 %.

**What was shrunk, and why, exactly:**
1. The fold is at two vertices, not eight. The vertex-is-a-cube recursion is built in full (any vertex may hold a sub-cube of leaves, packed by golden roles from the vendored quasi kernel); the two vertices that ship as cubes are the files vertex (round 9's eight readings) and the diff-shape vertex (eight shape readings), because only those two have eight genuine readings of one source to compose. The other six vertices stay single readings. A cube of cubes of cubes is not built.
2. Half the buckets. A sedenion leaf costs twice a round-10 leaf per bucket (a 16-dimensional hidden state against 8), so at equal bytes (17,259 against round 10's 16,867: 102.3 %, inside the sealed 95 to 105 %) the commit femto holds 1,035 hashed buckets across its eight vertices against 2,080 in round 10. The femtos were not given more bytes to hide this.
3. The diff-shape cube takes the place of the subject-surface vertex (view 3: capital letter, digit, bracket, length). A cube has eight corners; no ninth vertex was added. Which of two placements shipped was fixed on validation development before the seal (tools/sealed-r11.json), and by the doubt AUC (.717 against .663), not by the guess accuracy (48.0 % against 49.25 %).
4. No GPU and no retrained vertex 7. Vertex 7 is round 10's int8 ONNX, unchanged; its round-10 teacher logits distil the commit femtos; it answers the hand-offs on the laptop CPU, bit for bit as round 10 did (2,856 shared decisions, largest difference 0). Vertex 7 does not read the diff-shape segment (it is stripped before vertex 7 reads a record), so the shape views feed the femto alone. Spend: $0, no pod was created.
5. Scaffold and config femtos are round 10's, byte for byte: no new observation of a brief or a manifest exists, so there is nothing for them to read that round 10's did not.

**Changed after the seal, and disclosed:**
1. scripts/run.mjs, one line: the lane-level raw accuracy counted a refusal (a null observation) by reading its label and crashed. A refusal is now not a right answer and the gate rejects it (judge: no output is a REJECT). The swarm path (runBuild) already handled refusals, and no number of the sealed run changed.
2. scripts/gate-sum-r11.mjs and out/gate.json: the 15 mutants of the vendored fifth-number kernels that no test can tell from the original (each has its written reason in vendor/fifth-number/src/witness.baseline.json) are counted as excused beside the total instead of inside it, so the cube-law verifier, which asks for every mutant killed, reads the gate as it is: clean. The gate run itself (out/gate-r11.json: 1,258 of 1,273, 15 excused, no survivor) did not change, and no source file changed after the seal.
3. The page (page/template.html, page/app.js, page/femto.css, page/vertex7.js), its generator (scripts/make-page.mjs), the page tests, test/cli.test.mjs (its held-release test now reads a commit the shipped femto answers, because a refused commit waits for vertex 7 and the release waits for every commit), the command-line receipts and the headless walk (scripts/walk-r11.mjs) were written and revised after the seal. The live walk found that "Load vertex 7" showed no progress until the browser had cached a whole 100 MB part; the page now says at once that it is loading and shows progress from the first byte. None of them feeds a score.
4. The frontier baseline (three blind lane agents, each reading only its own labels-stripped sheet), the vertex 7 answers on the fresh test and the two sealed fits that distil the arms ran after the seal. ABS and FULL were fitted in their own processes beside SED and FOLD to use the laptop's cores: same recipe, same seed, same data per arm.
5. Post-run diagnostics on validation only (tools/diag-r11.mjs, out/diag11/) name the next cause. They change nothing that shipped.

**Gates.** Round 11. New kernels: src/sedenion.mjs 157/157, src/claims-r11.mjs 27/27, src/dshape.mjs 73/73. Changed: src/featurize.mjs (views 21-29) 115/115, src/femto.mjs (the FMT8 door) 501/501. The vendored fifth-number kernels, byte for byte, re-run here against their own tests and their upstream reviewed-equivalent baseline: cd 60/60, quasi 154/154 (+11 reviewed-equivalent), rat 49/49 (+3 reviewed-equivalent), rng 0/0, seam 27/27, value 63/63, zerodiv 32/32 (+1 reviewed-equivalent). Every other kernel (validate, gate, router, emit, build, claims, claims-fold, claims-stitch, claims-cube, coordinator, claims-open, bpe, claims-r10) is byte-identical to its gated round-10 copy, checked by scripts/seal.mjs. 1552 of 1552 mutants killed across the kernels; 15 more mutants of the vendored fifth-number kernels are equivalent to the original (no test can tell them apart) and are excused, each with its written reason in vendor/fifth-number/src/witness.baseline.json. The gate run itself (out/gate-r11.json) is clean: 1258 of 1273, 15 excused, no survivor.

**GPU.** None. Vertex 7 and the targets the femto learned from are round 10's (the same 500 repositories, the same recipe, the same int8 ONNX file), and nothing in round 11 changes what vertex 7 reads or learns, so no GPU was rented: every femto was fitted on the laptop CPU, and vertex 7 answered the fresh test on the laptop CPU with onnxruntime-node. Spend $0.00; no pod was created.

## The named next cause

**Bytes, not algebra: a sedenion leaf costs two round-10 leaves a bucket, so at equal bytes the 16-dimensional femto holds half the buckets (1,035 against 2,080), and that is what C-SED and C-FOLD paid for.**

The evidence (validation only, hard labels, the same recipe; tools/diag-r11.mjs, out/diag11/). The flat sedenion cube reads 47.0 % of the 800 validation commits at 17.0 KB, and 52.0 % when every leaf holds twice the buckets (33.7 KB, 2,080 buckets, round 10's bucket count, whose R8 femto reads 50.0 %): at equal buckets the sedenion state is 2.0 points ahead, at equal bytes it is 3.0 points behind. The shipped FULL design reads 48.4 % at 17.3 KB and 50.4 % at 33.8 KB. On the fresh test the same shortfall is the femto forced to answer all 240 commits getting 97 right against round 10's 112, and the seam refusing 52.1 % of them to protect it.

The next round changes the substrate again and fixes this named cause: a sedenion leaf that costs what a round-10 leaf costs (eight stored numbers a bucket: the leaf holds an octonion and its vertex's golden role lifts it into the sedenion by Cayley–Dickson multiplication), so equal bytes buys back the 2,080 buckets. C-SED and C-FOLD are judged again at equal bytes, on a fresh test, against round 11's femto and round 10's.

C-SHADOW has its own cause. The doubt (the shadow's share of the state) is real, AUC 0.681 where chance is 0.5, but the femto's own top-answer probability ranks its errors better (0.725) and so does its entropy (0.712), and at the same 162 hand-offs entropy chose 294 right against the seam's 290. The doubt is trained on the femto's own correctness, so as a hand-off signal it adds nothing the softmax does not give; the seam's worth is that its refusal is exact and provable (C-ABS: 0 violations in 52,622 records), not that it is the better ranking. It has to be trained on something the softmax cannot see, or the claim is dropped.

C-CAUSE passes by refusal, not by representation. The femto alone gets perf 0 of 30 and refactor 0 of 30 right (forced to guess: 0 and 3); it refuses 25 and 22, and the open cube resolves 15 of 30 in each class through vertex 7. The commit femto still cannot read perf or refactor; it now knows that it cannot.
