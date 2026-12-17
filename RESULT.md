# femto-cube — the sealed results (real, with the misses in red)

Rounds 1 to 9 are kept in [`rounds/r1/`](rounds/r1/RESULT.md) … [`rounds/r9/`](rounds/r9/RESULT.md). **Round 10** (sealed `32405be`, before vertex 7 was retrained, any round-10 femto was distilled for the run, or any frontier answer was read) **changes the training substrate: hundreds of repositories.**

Round 9 named its cause: the commit models do not generalise across repositories (its femto scored 67 % on validation and 37 % on its fresh test). Round 10 trains on **500 repositories** (170,216 class-balanced records, at most 400 per repository), found by a GitHub search over 26 languages and split **by repository** before any was mined. Round 9 trained on 38. Validation is 40 other repositories, scored the way the test is scored. The fresh test is **16 repositories** in no earlier round, 30 records per class; two were chosen by rule to shift the coordinator's entropy streams: Aethersailor/Custom_OpenClash_Rules (every one of its newest commits written by a bot) and openclaw/openclaw (144,927 commits). The commit femto's design (**R8**, round 8's cube) was chosen on validation before the seal. Vertex 7 (one roberta-large with two heads, int8 ONNX, 358 MB, run on the user's machine) was retrained on the same 500 repositories.

| claim | round 9 | **round 10** |
|---|---|---|
| **C1** swarm ≥ 85 % of the frontier's 400 decisions — **open cube (vertex 7 loaded)** | PASS 85.6 % | PASS **92.7 %** (294 vs 317; bar 270) |
| **C1** — the femtos alone (vertex 7 unloaded) | FAIL 70.9 % | **FAIL** 79.8 % (253 vs 317) |
| **C2** whole builds exact ≥ 70 % of the frontier's — open / femtos alone | FAIL / FAIL | **FAIL** 65.0 % / **FAIL** 50.0 % |
| C3 / C4 / C5 / C7 | PASS | C3 PASS · C4 PASS · C5 PASS · C7 PASS (C4: 44294 B) |
| **C6** distilled ≥ hard-label femtos | | PASS +0.83 pt |
| **C19** the femtos alone settle ≥ 50 %, vertex 7 called on ≤ 50 % | PASS | PASS the femtos settled 232 of 400 (58.0 %), vertex 7 was called on 168 |
| **C20** the online BES threshold beats a validation-fixed one by ≥ 12, **on deliberately shifted streams** | FAIL +3 | **FAIL** +0 (294 vs 294; calls 168 vs 172) |
| **C23** the fix: 500 repositories over round 9's 38, the same recipe and teacher, femtos alone | – | PASS +28 (253 vs 225) |
| **C24** validation predicts the fresh test within 8 points (the shipped commit femto) | – | PASS 2.2 points (validation 48.9 %, test 46.7 %) |
| **C25** many repositories over 38 at the same number of records, femtos alone | – | **FAIL** +2 (250 vs 248) |
| **C26** class-balanced over the natural class mix, the same repositories, femtos alone | – | PASS +13 (253 vs 240) |

C21 and C22 measured round 9's topology and views, which round 10 does not change: they are retired this round, and the other designs are still scored below.

The **frontier baseline** reads the same seven-part records: 317 of 400. It comes from three blind lane agents on Claude Sonnet 5.5, the same model family as rounds 8 and 9, each reading only its own lane's labels-stripped sheet. Lanes: commit 67.5 %, scaffold 90.6 %, config 100.0 %.

**Who settled what in the open cube.** The femtos settled 232 decisions and 192 of them were right (82.8 %). Vertex 7 took 168 and 102 were right (60.7 %). Lanes, open / femtos alone: commit 147 / 112 of 240, scaffold 67 / 61 of 80, config 80 / 80 of 80. With vertex 7 on every commit and scaffold decision the swarm scores 306 (96.5 %). With **round 9's** vertex 7 in the same open cube: 278.

**Every arm** (the same 400 sealed decisions, the same build path and scorer; each arm differs from the shipped one in one piece; `out/R10.json`):

| arm | right | commit / scaffold / config | vertex 7 called |
|---|---|---|---|
| OPEN | 294 | 147 / 67 / 80 | 168 |
| CLOSED | 253 | 112 / 61 / 80 | 0 |
| FIXED | 294 | 147 / 67 / 80 | 172 |
| RANDOM | 281 | 137 / 64 / 80 | 168 |
| V7ALL | 306 | 160 / 66 / 80 | 320 |
| V7R9 | 278 | 129 / 69 / 80 | 168 |
| R9DATA-closed | 225 | 84 / 61 / 80 | 0 |
| R9DATA-open | 290 | 143 / 67 / 80 | 170 |
| NAT-closed | 240 | 99 / 61 / 80 | 0 |
| NAT-open | 289 | 142 / 67 / 80 | 172 |
| FEW38-closed | 248 | 107 / 61 / 80 | 0 |
| FEW38-open | 298 | 151 / 67 / 80 | 171 |
| MANYEQ-closed | 250 | 109 / 61 / 80 | 0 |
| MANYEQ-open | 294 | 147 / 67 / 80 | 175 |
| REP50-closed | 246 | 105 / 61 / 80 | 0 |
| REP50-open | 298 | 151 / 67 / 80 | 178 |
| REP150-closed | 252 | 111 / 61 / 80 | 0 |
| REP150-open | 298 | 151 / 67 / 80 | 173 |
| REP300-closed | 246 | 105 / 61 / 80 | 0 |
| REP300-open | 292 | 145 / 67 / 80 | 173 |
| R9SHIPPED-closed | 225 | 84 / 61 / 80 | 0 |
| R9SHIPPED-open | 286 | 139 / 67 / 80 | 168 |
| FULL-closed | 244 | 103 / 61 / 80 | 0 |
| FULL-open | 290 | 143 / 67 / 80 | 157 |
| FLAT-closed | 247 | 106 / 61 / 80 | 0 |
| FLAT-open | 296 | 149 / 67 / 80 | 171 |
| S1-closed | 249 | 108 / 61 / 80 | 0 |
| S1-open | 294 | 147 / 67 / 80 | 155 |
| frontier (blind) | 317 | | |

**The scaling curve** (femtos alone, the shipped design, class-balanced, no pool): 50 repositories 246, 150 252, 300 246, 500 with the pool and distillation 253.

**What each piece was worth** (two arms that differ in that piece only; the sign test runs over the commit and scaffold decisions):

| piece | arms | decisions | right only in the first / only in the second | sign test p |
|---|---|---|---|---|
| vertex 7 loaded (the open cube vs the femtos alone) | OPEN vs CLOSED | +41 | 56 / 15 | < 0.0001 |
| the regulated +1: online BES threshold vs a threshold fixed on validation (C20) | OPEN vs FIXED | +0 | 4 / 4 | 1 |
| entropy hand-off vs the same number of hand-offs at random | OPEN vs RANDOM | +13 | 26 / 13 | 0.0533 |
| vertex 7 on everything vs the open cube (what the femtos cost) | V7ALL vs OPEN | +12 | 20 / 8 | 0.0357 |
| vertex 7 trained on hundreds of repositories vs round 9's vertex 7 (38 repositories), in the open cube | OPEN vs V7R9 | +16 | 28 / 12 | 0.0166 |
| the fix: hundreds of repositories vs round 9's 38, the same recipe and teacher, femtos alone (C23) | CLOSED vs R9DATA-closed | +28 | 36 / 8 | < 0.0001 |
| the same, open cube | OPEN vs R9DATA-open | +4 | 19 / 15 | 0.6076 |
| many repositories vs 38 at the same number of records, femtos alone (C25) | MANYEQ-closed vs FEW38-closed | +2 | 15 / 13 | 0.8506 |
| the same, open cube | MANYEQ-open vs FEW38-open | −4 | 6 / 10 | 0.4545 |
| class-balanced vs the natural class mix, the same repositories, femtos alone (C26) | CLOSED vs NAT-closed | +13 | 17 / 4 | 0.0072 |
| the same, open cube | OPEN vs NAT-open | +5 | 15 / 10 | 0.4244 |
| this round's femto vs round 9's shipped file | CLOSED vs R9SHIPPED-closed | +28 | 42 / 14 | 0.0002 |
| the same, open cube | OPEN vs R9SHIPPED-open | +8 | 23 / 15 | 0.2559 |
| the shipped cube (R8) vs FULL, both on the round-10 substrate, femtos alone | CLOSED vs FULL-closed | +9 | 21 / 12 | 0.1628 |
| the shipped cube (R8) vs FLAT, both on the round-10 substrate, femtos alone | CLOSED vs FLAT-closed | +6 | 15 / 9 | 0.3075 |
| the shipped cube (R8) vs S1, both on the round-10 substrate, femtos alone | CLOSED vs S1-closed | +4 | 18 / 14 | 0.5966 |

**Per test repository** (commit lane; femtos alone / open cube / frontier, of n):

| repository | n | femtos | open | frontier |
|---|---|---|---|---|
| pybind/pybind11 | 17 | 7 | 8 | 14 |
| Aethersailor/Custom_OpenClash_Rules (shifted by rule) | 15 | 10 | 10 | 13 |
| abhigyanpatwari/GitNexus | 22 | 12 | 18 | 19 |
| linshenkx/prompt-optimizer | 15 | 8 | 9 | 9 |
| openclaw/openclaw (shifted by rule) | 21 | 8 | 10 | 14 |
| FinMind/FinMind | 14 | 8 | 8 | 7 |
| gql-dart/ferry | 16 | 7 | 9 | 10 |
| quickemu-project/quickemu | 15 | 9 | 10 | 13 |
| aws-ia/terraform-aws-eks-blueprints | 15 | 6 | 8 | 9 |
| goreleaser/nfpm | 15 | 6 | 10 | 8 |
| Tresjs/tres | 17 | 8 | 12 | 12 |
| projen/projen | 8 | 6 | 8 | 8 |
| papis/papis | 14 | 3 | 10 | 10 |
| zhanghai/MaterialFiles | 7 | 4 | 4 | 6 |
| FantasticFiasco/mvvm-dialogs | 13 | 6 | 7 | 4 |
| una-ui/una-ui | 16 | 4 | 6 | 6 |

**Vertex 7 itself.** In fp16 on the GPU, trained on 170,216 records: commit 70.3 % on validation scored like the test (73.8 % on the natural-mix validation) and 67.5 % on the full fresh test; scaffold 72.3 % on validation and 81.3 % on test. On the frozen round-9 test 65.8 %, round 8's 65.4 %. The int8 file that ships: commit 66.7 % on the fresh test, and it agrees with the fp16 model on the top answer for 96.0 % of the commit validation records and 97.0 % of the scaffold validation briefs. **Round 9's vertex 7** (38 repositories), int8, on the same fresh test: commit 50.8 %, validation 58.1 %, scaffold 85.4 %.

**The commit femto's design, chosen before the seal on validation** (hard labels, the round-10 substrate): FULL 48.9 %, R8 50.0 %, FLAT 48.3 %, S1 50.9 %. The rule (the first of FULL, R8, FLAT, S1 within 1 point of the best) chose R8.

**The coordinator, measured on validation and never on test.** k = 0.25, W = 64. The prior: the femto's entropy over 5,000 unlabeled pool texts, commit mean 0.724 and sd 0.153, scaffold mean 0.436 and sd 0.254. On validation it handed over 51.5 % of commit decisions and 40.0 % of scaffold decisions (38.9 % of the sheet). The validation-fixed comparator: commit τ = 0.7633, scaffold τ = 0.4634.

**The frozen checks (secondary, never the design).** Round 9's 400 decisions and records byte for byte, against round 9's frontier (320): the round-10 femtos alone 259 (80.9 %; round 9's own femtos 70.9 %), open on the commit lane 290 (90.6 %). Round 8's: femtos alone 263 of 323 (81.4 %), open 290 (89.8 %).

**C6, plainly.** Commit S1 hard 46.7 % against distilled 45.0 %. Scaffold S0 hard 69.8 % against distilled 74.0 %. Config hard 98.4 % against distilled 98.4 %.

**C5, plainly.** C5 passes as sealed on the femto cube's page code (`page/template.html`, `page/app.js`). Vertex 7's loader (`page/vertex7.js`) is the page's one network script: when the user presses the button it downloads vertex 7 once from this site (sha-256 checked, kept for offline use) and runs it on the user's machine. The user's records never leave the tab.

**What was shrunk, and why, exactly:**
1. Each repository is read from its newest 3,000 commits (a shallow clone), and gives at most 400 training records. That keeps any one repository from dominating and kept mining 556 repositories to hours.
2. Pull-request lookups: GitHub's secondary rate limit throttled them; 264 of 125,185 commits (0.2 %) had no answer after retries and carry no pull-request fields. Only the first pull request associated with a commit is read.
3. The GPU: no RTX 4090 was free, so vertex 7 trained on an RTX 3090. The recipe is round 9's, unchanged (2 commit epochs); nothing about the model was cut.

**Changed after the seal, and disclosed:**
1. tools/coordinate-r10.mjs first ran before round 10's vertex 7 answers existed and read round 9's answer file for its informational count of right hand-offs on validation. It was run again on the right file. k, the prior and the fixed thresholds do not read vertex 7 and did not change.
2. The page (scripts/make-page.mjs, page/app.js, page/template.html) and tools/result-r10.mjs were adapted to round 10. They present numbers and change none.
3. Two of the three blind frontier agents (commit, config) had their sheet cut off by the file viewer and read the rest of the same sheet; neither opened any other file.
4. The vertex-7 asset repository's note first quoted the pod's sample agreement (95.5 % / 100 %); it was corrected to the full validation agreement (96.0 % / 97.0 %).
5. Two tests changed after the seal, neither touching a kernel: test/bpe.test.mjs now checks the tokenizer against both rounds' Hugging Face fixtures (round 10: 400 of 400 texts id for id; round 9: 404 of 404), because round 10's pod checked 400 texts; and the page's secret scan now looks for a key VALUE (a key name followed by a quoted key-shaped literal), because the sealed sheet carries a public commit diff that names the variable OPENAI_API_KEY.
6. The page's trace section no longer says the files vertex is a cube of eight: that was round 9's design; round 10 ships R8, whose eight vertices read eight observations.
7. After a simulated buyer walkthrough (four personas) the product surface was extended, with no kernel and no sealed number changed: a buyer brochure on the page, every figure computed from the run (no prices); per-decision corrections that re-run the build; scoring against a pasted history's own Conventional-Commit prefixes; the exact validator's verdict offered when the gate refuses the package-file femto; a headless runner for CI (scripts/cli.mjs, tested in test/cli.test.mjs); a 95 % interval for C1 over the 80 builds (2,000 seeded resamples: 87.7 %–97.7 %); a glossary; and the how-it-works text corrected to the R8 design.
8. The headless runner on a fresh public repository used in no round (0no-co/gql.tada, its newest 100 commits): 45 of 60 commit types match the prefixes its maintainers wrote with the femtos alone, 48 of 60 with vertex 7.

**Gates.** Round 10. claims-r10.mjs (new) 22/22, clean, nothing baselined (the first run was 23/25: a float-boundary comparison and a redundant type check were restructured before the seal; the gap is compared in millionths and Number.isFinite alone decides what a count is). Every other kernel (validate, featurize, femto, gate, router, emit, build, claims, claims-fold, claims-stitch, claims-cube, coordinator, claims-open, bpe) is byte-identical to its gated round-9 copy, checked by scripts/seal.mjs against commit 52ad781. 878 of 878 mutants killed across the kernels.

**GPU.** One community RTX 3090 at $0.22/hr (no RTX 4090 was free) for about 2 hours: vertex 7 retrained on 170,216 records (88.9 min of training), its logits for 308,536 records, and the int8 ONNX export: about 44 cents. The account went from $93.04 to $92.25 over that window; the difference includes another session's pod ($0.178/hr), which this run did not touch. The pod was terminated and the account shows no pod.

## The named next cause

**The named next cause: the commit femto cannot represent perf and refactor.** On the fresh test it gets perf 0 of 30 and refactor 2 of 30, while vertex 7 gets 15 and 15; those two classes are 58 of the femto's 128 commit misses. It is not the data any more: validation now predicts the test within 2.2 points (C24), the femtos alone are flat from 50 to 500 repositories (246, 252, 246, 253), and at equal records many repositories beat 38 by only 2 (C25 red). Perf is 0 % in every arm of every design, balanced or not. Round 11 changes the femto's inputs: views that separate a behaviour-preserving change and a speed change from feat and fix (the shape of the diff: lines moved against lines added, identifiers renamed, benchmark and hot-path files touched), inside C4's 48,000 bytes. C20 stays red for a separate reason: even on the two streams chosen to shift, the online baseline and the validation-fixed threshold hand over almost the same decisions (168 against 172) and score the same (294 each).
