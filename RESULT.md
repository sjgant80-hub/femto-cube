# femto-cube — the sealed results (real, with the misses in red)

Rounds 1 to 8 are kept in [`rounds/r1/`](rounds/r1/RESULT.md) … [`rounds/r8/`](rounds/r8/RESULT.md). **Round 9** (sealed `36739ae`, before vertex 7 was trained, any round-9 femto was fitted for the run, or any frontier answer was read) **opens the cube**.

Vertex 7 is the hand-off slot of Thomas Frumkin's design. In rounds 1–8 it was never loaded. It is now a **sovereign** model that runs on the user's own machine: one roberta-large with two heads, int8 ONNX, 358 MB, run in the browser. A **central coordinator** reads the femto's entropy for each decision against its own stream's rolling baseline. A decision whose entropy sits above baseline + k · spread is handed across the face to vertex 7 (k = 0.25, W = 64; this is the estate's reading of Gary W. Floyd's GEP and BES: entropy as measurement and control, regulate don't hardcode). Every decision the gate rejects is handed over too. The **files vertex is a sub-cube** of eight views, and the **diff** and the **forge** (pull-request labels, issue titles) are new observations. The test is **fresh** everywhere: 11 repositories in no earlier round, 96 new briefs, new npm packages.

| claim | round 8 | **round 9** |
|---|---|---|
| **C1** swarm ≥ 85 % of the frontier's 400 decisions — **open cube (vertex 7 loaded)** | – | PASS **85.6 %** (274 vs 320; bar 272) |
| **C1** — the femtos alone (vertex 7 unloaded) | FAIL 76.5 % (247 vs 323) | **FAIL** 70.9 % (227 vs 320) |
| **C2** whole builds exact ≥ 70 % of the frontier's — open / femtos alone | FAIL 7.7 % | **FAIL** 50.0 % / **FAIL** 5.0 % |
| C3 / C4 / C5 / C7 | PASS | C3 PASS · C4 PASS · C5 PASS · C7 PASS (C4: 44399 B) |
| **C6** distilled ≥ hard-label femtos | FAIL −0.02 pt | PASS +1.74 pt |
| **C19** the femtos alone settle ≥ 50 %, vertex 7 called on ≤ 50 % | – | PASS the femtos settled 241 of 400 (60.3 %), vertex 7 was called on 159 |
| **C20** the online BES threshold beats a validation-fixed one by ≥ 12 | – | **FAIL** +3 (274 vs 271; calls 159 vs 163) |
| **C21** the files sub-cube beats one flat files vertex at equal bytes by ≥ 12 (femtos alone) | – | **FAIL** −6 (227 vs 233) |
| **C22** the diff observation adds ≥ 12 at equal bytes (femtos alone) | – | **FAIL** −8 (227 vs 235) |

The **frontier baseline** reads the same seven-part records: 320 of 400. It comes from three blind lane agents on Claude Sonnet 5.5, the same model family as round 8's, each reading only its own lane's labels-stripped sheet. Lanes: commit 72.1 %, scaffold 89.6 %, config 97.6 %.

**C5, said plainly.** C5 passes as sealed: its static scan of the femto cube's page code (`page/template.html`, `page/app.js`) finds no network call, and the same sheet gives byte-identical output twice. Vertex 7's loader (`page/vertex7.js`) is the page's one network script. When the user presses the button it downloads vertex 7 once from this site (358 MB, sha-256 checked, kept for offline use) and runs it on the user's machine. The user's records never leave the tab, and C5 does not cover that file.

**Who settled what in the open cube.** The femtos settled 241 decisions and 184 of them were right (76.3 %). Vertex 7 took 159 and 90 were right (56.6 %). Lanes, open / femtos alone: commit 126 / 89 of 240, scaffold 68 / 58 of 80, config 80 / 80 of 80. With vertex 7 on every commit and scaffold decision the swarm would score 290 (90.6 %).

**Every arm** (the same 400 sealed decisions, the same build path and scorer; each arm differs from the shipped one in one piece; `out/OPEN.json`):

| arm | right | commit / scaffold / config | vertex 7 called |
|---|---|---|---|
| OPEN | 274 | 126 / 68 / 80 | 159 |
| CLOSED | 227 | 89 / 58 / 80 | 0 |
| FIXED | 271 | 124 / 67 / 80 | 163 |
| RANDOM | 255 | 114 / 61 / 80 | 160 |
| V7ALL | 290 | 143 / 67 / 80 | 320 |
| FLAT-closed | 233 | 95 / 58 / 80 | 0 |
| FLAT-open | 277 | 129 / 68 / 80 | 169 |
| NODIFF-closed | 235 | 97 / 58 / 80 | 0 |
| NODIFF-open | 275 | 127 / 68 / 80 | 160 |
| NOFORGE-closed | 232 | 94 / 58 / 80 | 0 |
| NOFORGE-open | 274 | 126 / 68 / 80 | 158 |
| R8-closed | 234 | 96 / 58 / 80 | 0 |
| R8-open | 280 | 132 / 68 / 80 | 170 |
| S1-closed | 217 | 79 / 58 / 80 | 0 |
| S1-open | 262 | 114 / 68 / 80 | 139 |
| R8SHIPPED-closed | 235 | 97 / 58 / 80 | 0 |
| frontier (blind) | 320 | | |

**What each piece was worth** (two arms that differ in that piece only; the sign test runs over the commit and scaffold decisions):

| piece | arms | decisions | right only in the first / only in the second | sign test p |
|---|---|---|---|---|
| vertex 7 loaded (the open cube vs the femtos alone) | OPEN vs CLOSED | +47 | 54 / 7 | < 0.0001 |
| the regulated +1: online BES threshold vs a threshold fixed on validation (C20) | OPEN vs FIXED | +3 | 6 / 3 | 0.5078 |
| entropy hand-off vs the same number of hand-offs at random | OPEN vs RANDOM | +19 | 32 / 13 | 0.0066 |
| vertex 7 on everything vs the open cube (what the femtos cost) | V7ALL vs OPEN | +16 | 25 / 9 | 0.009 |
| recursion: files sub-cube vs one flat files vertex, femtos alone (C21) | CLOSED vs FLAT-closed | −6 | 7 / 13 | 0.2632 |
| recursion, open cube | OPEN vs FLAT-open | −3 | 4 / 7 | 0.5488 |
| the diff view, femtos alone (C22) | CLOSED vs NODIFF-closed | −8 | 2 / 10 | 0.0386 |
| the diff view, open cube | OPEN vs NODIFF-open | −1 | 1 / 2 | 1 |
| the forge view (labels + issues), femtos alone | CLOSED vs NOFORGE-closed | −5 | 6 / 11 | 0.3323 |
| the forge view, open cube | OPEN vs NOFORGE-open | +0 | 6 / 6 | 1 |
| everything new in the femto at once vs round 8's cube on the same data | CLOSED vs R8-closed | −7 | 6 / 13 | 0.1671 |
| the open cube's femto vs one femto reading every observation in one bag | CLOSED vs S1-closed | +10 | 21 / 11 | 0.1102 |
| this round's femto vs round 8's shipped file | CLOSED vs R8SHIPPED-closed | −8 | 9 / 17 | 0.1686 |

**Vertex 7 itself.** In fp16 on the GPU it scored commit 77.2 % on validation and 58.8 % on the full fresh test; scaffold 72.0 % on validation and 86.5 % on test. On round 8's frozen test it scored 59.6 % (round 8's teacher scored 60.0 %). The int8 file that ships agrees with the fp16 model on the top answer for 96.0 % of the 2,000 commit validation records and 95.5 % of the 1,576 scaffold validation briefs. The same commit recipe trained **without** the labels, issue and diff segments scored 74.3 % on validation and 53.3 % on test. **Which vertex 7 ships** was decided by the sealed rule on validation: on the seeded sample of handed-over validation items that the local instruct model answered (200 commit, 100 scaffold), (a) the int8 roberta-large got 187 right, (b) the local instruct model 119, and both together 175. **(a) ships.** The tokenizer `src/bpe.mjs` gives the Hugging Face tokenizer's ids exactly on 404 of 404 texts.

**The coordinator, measured on validation and never on test.** The prior: the femto's entropy over 5,000 unlabeled pool texts, commit mean 0.529 and sd 0.229, scaffold mean 0.436 and sd 0.254. On validation it handed over 46.0 % of commit decisions and 40.0 % of scaffold decisions (35.6 % of the sheet). The validation-fixed comparator, matched to the same validation count: commit τ = 0.6189, scaffold τ = 0.4634.

**The frozen round-8 check (secondary, never the design).** Round 8's 400 decisions and records byte for byte, against round 8's frontier (323). The round-9 femtos alone scored 238 (73.7 %). Open on the commit lane, they scored 278 (86.1 %, 154 calls). Round 8's own swarm scored 247.

**C6, plainly.** Commit S1 hard 28.7 % against distilled 32.9 %. Scaffold S0 hard 71.9 % against distilled 72.9 %. Config hard 99.2 % against distilled 99.2 %. One oddity, plainly: the hard-label commit S1 trained on all 70,000 rows scored 58.7 % on validation, while the same recipe on 20,000 rows (pre-seal) scored 70.5 %. The per-example Adagrad recipe degrades on more hard-labelled data. The commit half of C6 inherits that.

**What was shrunk, and why, exactly:**
1. Eleven fresh test repositories, not twelve. The mining of the twelfth candidate (novuhq/novu) stalled, so it was dropped before any item was drawn from it. Eight or more were required, and eleven were used.
2. Candidate (b) for vertex 7, the local instruct model, was compared with (a) on a seeded sample of the validation items the coordinator hands over: 200 of 919 commit items and 100 of 630 scaffold briefs. That model runs at about ten seconds an item on this laptop, so the full 1,549 would have taken most of a day. The sealed rule (most right answers on the handed-over validation items, tie to (a)) was applied to exactly that sample.
3. Mining was capped at the newest 6,000 Conventional-Commit records per repository (3,000 per test repository) so that the blobs of every selected commit could be fetched. The teacher-labelled pool is 7,991 records (round 8: 31,688). In three training repositories (rolldown, unjs/h3, nuxt/cli) the forge refused some blobs, so they carry fewer diffs (30 %, 0 %, 16 % of records). Every other training repository has a diff on 89–100 % of records.
4. The fold is one level deep. A sub-cube's nodes are leaves, and only the files vertex is a sub-cube, because C4's byte budget is shared by all eight vertices (the commit femto keeps round 8's 2,080 buckets).
5. In the browser, vertex 7 runs on one thread. GitHub Pages sends no cross-origin isolation headers, so the WebAssembly runtime cannot use threads, and a decision takes seconds instead of a fraction of a second. The answers are the same, one record at a time, as the sealed run computed them.
6. The scaffold and config femtos are round 8's, byte for byte: no new observation of a brief or a package file exists. Vertex 7 answers the briefs the coordinator hands it. The config lane is decided by an exact validator and is never handed over.

**Changed after the seal, and disclosed:**
1. `tools/teacher9.py`: the miner's 72-character cut had split an emoji's UTF-16 surrogate pair in 2 of 78,000 training records (one train, one pool; none in validation or test), and the Rust tokenizer threw after 28 minutes of training. Lone surrogates now become U+FFFD, which is what the browser's TextEncoder does, and progress prints every 100 steps. The second run stalled once at 100 % CPU with the GPU idle and was restarted; nothing else changed.
2. `src/bpe.mjs` was restructured to kill 6 equivalent mutants: the merge order now has no tie-break and the merges list carries no filter. Its output is identical, 404 of 404 texts the same as the Hugging Face tokenizer before and after.
3. `tools/v7-answers.mjs` and `page/vertex7.js` now ask the model for both heads and take the lane's by name. Asking onnxruntime-node for the one named output `scaffold` returned it under the name `commit`, and the run crashed before any answer was read. They also run one record at a time, exactly as the page does: int8 dynamic quantisation scales activations per run, so a batch of eight shifted the probabilities.
4. `tools/v7b-local.mjs` answers a list of ids (the sample above), `tools/v7b-sample.mjs` draws it, and `tools/coordinate.mjs` compares (a), (b) and both on exactly that sample. The int8-against-fp16 check meant to run on the pod was replaced by the same check on the laptop over every validation item (`tools/v7-report.mjs`).
5. Reporting and presentation only: `tools/ship-r9.mjs`, `tools/v7-pack.mjs`, `tools/v7-report.mjs`, `tools/result-r9.mjs`, `scripts/make-page.mjs`, `page/*`, `test/page.test.mjs` (the vertex-7 loader is the page's one network script and is checked on its own).

**Gates.** Round 9. Re-gated from scratch, clean, nothing baselined: femto.mjs (FMT7 open cube added) 496/496 (the first run was 498/501; its 3 survivors were redundant guards in the open cube check, which were removed); featurize.mjs (views 9-20) 88/88; build.mjs (the vertex-7 hand-off) 35/35; coordinator.mjs (new) 24/24; claims-open.mjs (new) 21/21 (the first run was 20/21, and a non-finite-count test was added); bpe.mjs (new) 21/21 (the first run was 22/28 with 6 equivalent mutants; it was restructured after the seal so that the merge order has no tie-break and the merges list carries no filter, with identical output: id-for-id parity with the Hugging Face tokenizer is 404/404 before and after). validate, gate, router, emit, claims, claims-fold, claims-stitch and claims-cube are byte-identical to their gated earlier copies (SEAL.json).

**GPU.** about 48 cents ($94.05 → $93.56), one community RTX 3090 at $0.22/hr for about 2 h 12 min: vertex 7 (roberta-large, two heads, trained twice: the first run crashed on a lone UTF-16 surrogate after 28 minutes, and the second stalled once and was restarted), the ablation teacher without the new observations, and the ONNX int8 export; the pod was terminated and the account shows no running pod

## The named next cause

**C1 cleared, with vertex 7 loaded: 274 decisions against a bar of 272, two to spare.** The open cube did what the topology change set out to do. Loading vertex 7 is worth +47 decisions (p < 0.0001). Handing it the decisions the coordinator picks by entropy beats handing it the same number at random by +19 (p = 0.007). The femtos settled 241 decisions, 184 of them right (76 %), and vertex 7 took 159, 90 right (57 %): the coordinator sends vertex 7 the hard ones.

What still holds the build back is **the femto**, not the topology. On the 11 fresh repositories the shipped commit femto scored 37.1 % (67.3 % on validation), a 30-point gap, wider than round 8's 23. Every new observation left the femto alone worse or no better:
- the diff: −8 decisions, p = 0.04;
- the files sub-cube: −6, against one flat vertex at equal bytes;
- the forge: −5;
- everything new at once: −7, against round 8's recipe on the same data.

Vertex 7 on every commit and scaffold decision would score 290, so the femtos' share costs 16 decisions. Vertex 7 also drops, from 77.2 % on validation to 58.8 % on the fresh test (the frontier scored 72.1 %). Both models learned the conventions of 38 repositories and met 11 new ones. Richer views of a commit fit those 38 repositories better and the new ones worse.

**The named next cause: the commit models are trained on too few repositories' conventions, so they do not generalise across repositories, the femto above all.** The next round changes the training substrate. It should:
- train on hundreds of repositories, not 38, balanced per repository;
- validate on held-out repositories that look like the test (large monorepos and projects that land changes through labelled pull requests), so that validation predicts the test;
- spend the femto's bytes on the views that transfer, measured across repositories, instead of adding views.

C20 failed (+3) for a plain reason: on this test the validation-fixed threshold spent the same budget (163 calls against 159). The regulated threshold pays only when a stream's entropy level shifts, and these streams did not shift much. Measuring it properly needs a test with deliberately shifted streams, such as bot-heavy histories or one huge monorepo. C2 failed (50 %: 10 whole builds against the frontier's 20) because one wrong commit type spoils a whole build.
