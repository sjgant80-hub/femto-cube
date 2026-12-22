# femto-cube — the sealed results (real, with the misses in red)

Rounds 1 to 12 are kept in [`rounds/r1/`](rounds/r1/RESULT.md) … [`rounds/r12/`](rounds/r12/RESULT.md). **Round 13** (sealed `183aceb`, before any round-13 femto was fitted for the run, vertex 7 answered a fresh item, or any frontier answer was read) **measured the class-prior correction on a fresh sheet: the product gained and five of the eight new bars stayed red.** The open cube holds C1 at 91.1 % of the frontier's decisions (297 against 326), 16 decisions above round 12's product on the same sheet (p 0.007; 95 % by repository +3 to +30), level with round 10's open cube (297); the femto, made to answer every commit, reads perf and refactor (14 and 12 of 30 right; round 12's femto on this sheet 0 and 6; the shipped femto refuses 25 and 23 of them); vertex 7 with its eight offsets gets 12 more of the 240 commits right. The red: the offsets earned +7 of the 240 where the bar was +15 (+23 to +26 on the three earlier sets, which found the effect), distilling cost 6 against a floor of 4, the grid cost 4 against 3, the class mix missed its class-balanced bar by 1.1 points, and the doubt tied the softmax (0.741 against 0.743). Three bars passed: C-READ, C-TEACHER and C-ABS.

Round 12 named two things: **the sedenion leaf bought no accuracy of its own** (round 10's leaf, packed alike, 268 against 264) and **distilling the packed femto cost it 5.7 validation points** (round 10's cost about one; perf and refactor collapsed). Round 13 changes the substrate once more, **training**, and found, on validation and before the seal, that the cost was a **class-prior shift**: the training rows and vertex 7's targets carry fix 22 %, perf 3.8 %; the sheets are 12.5 % a class. Eight class offsets, minus the log of the prior, no validation item read, lift every arm 6 to 12 points. The fresh sheet: 16 repositories no earlier round used, 240 balanced commits, 400 natural-mix commits, 96 new briefs, 126 new manifests; the frontier baseline is 326 of 400, read blind after the seal.

| claim | round 12 | **round 13** |
|---|---|---|
| **C1** swarm ≥ 85 % of the frontier's 400 decisions — **open cube** | PASS 90.4 % | PASS **91.1 %** (297 vs 326; bar 278) |
| **C1** — the femto alone (vertex 7 unloaded; a refusal is an unanswered decision) | **FAIL** 61.3 % | **FAIL** 63.2 % (206 vs 326) |
| **C2** whole builds exact ≥ 70 % of the frontier's — open cube / femto alone | **FAIL** 67.5 % / FAIL | **FAIL** 60.7 % / **FAIL** 7.1 % |
| C3 / C4 / C5 / C7 | PASS | C3 PASS · C4 PASS · C5 PASS · C7 PASS (C4: 44562 B) |
| **C6** distilled ≥ hard-label femtos | PASS | **FAIL** −1.63 pt |
| **C-PRIOR** matching the class prior earns ≥ 15 of the 240 (+PRIOR over R12, equal bytes) | – | **FAIL** +7 (129 vs 122) |
| **C-DISTILL** distilling costs at most 4 of the 240 against hard labels (DIST over HARD) | – | **FAIL** −6 (130 vs 136) |
| **C-GRID** the grid costs at most 3 of the 240, at most half the bytes (DIST against the same weights unpacked) | – | **FAIL** −4 (130 vs 134; 17,135 vs 67,398 B) |
| **C-READ** perf and refactor right on ≥ 9 of 30 each, the femto alone | round 12's femto: 0 and 0 as answered, 0 and 6 forced on this sheet | PASS perf 14, refactor 12 |
| **C-TEACHER** vertex 7 with its offsets ≥ +2 of the 240 | – | PASS +12 (150 vs 138) |
| **C-MIX** balanced preset ≥ +5 pts class-balanced, as trained ≥ +1 pt overall, natural-mix set | – | **FAIL** +3.9 pts class-balanced (58.4 % vs 54.5 %); overall 63.7 % as trained vs 54.0 % balanced |
| **C-ABS** the seam is sound | PASS | PASS 0 disagreements in 46,262 records; 128 of 128 refusals handed to vertex 7 |
| **C-SHADOW** the doubt beats the softmax (AUC ≥ 0.70 and above both) | PASS 0.801 | **FAIL** 0.741 (top probability 0.743, entropy 0.734) |

The open cube is scored 2 × 2 so the gain is attributed (decisions right of 400): round 12's femto with vertex 7 as it came **281**, round 12's femto with vertex 7 calibrated **290**, round 13's femto with vertex 7 as it came **288**, round 13's femto with vertex 7 calibrated (what ships) **297**; vertex 7 on everything: 304 calibrated, 292 as it came. The femto alone (a refusal unanswered): 203 for round 12's, 206 for round 13's.

## The femtos at equal bytes (the 240 fresh commits, every decision answered)

| arm | what | buckets | bytes | right | |
|---|---|---|---|---|---|
| R12 | round 12's commit femto as shipped | 6,210 | 17,132 | 122 of 240 | 50.8 % |
| PRIOR | R12 with the eight class offsets, nothing retrained | 6,210 | 17,056 | 129 of 240 | 53.8 % |
| DIST | round 13's: the recipe, its offsets in the head (ships, with the seam and the doubt) | 6,210 | 17,135 | 130 of 240 | 54.2 % |
| HARD | the same femto on hard labels | 6,210 | 16,790 | 136 of 240 | 56.7 % |
| UNPACKED | DIST's trained weights at the finest grid | 6,210 | 67,398 | 134 of 240 | 55.8 % |
| R10P | round 10's own leaf, the same recipe, offsets, grid and bytes | 10,400 | 17,001 | 138 of 240 | 57.5 % |
| R10 | round 10's shipped commit femto | 2,080 | 16,867 | 113 of 240 | 47.1 % |

Per class, right of 30 (the femto's forced answer):

| arm | feat | fix | docs | refactor | test | chore | ci-build | perf | all |
|---|---|---|---|---|---|---|---|---|---|
| R12 | 18 | 19 | 25 | 6 | 20 | 13 | 21 | 0 | 122 |
| PRIOR | 16 | 9 | 26 | 11 | 24 | 6 | 23 | 14 | 129 |
| DIST | 16 | 9 | 26 | 12 | 24 | 6 | 23 | 14 | 130 |
| HARD | 15 | 10 | 26 | 10 | 26 | 11 | 27 | 11 | 136 |
| R10P | 13 | 13 | 27 | 13 | 23 | 9 | 24 | 16 | 138 |

## What each comparison was worth (exact two-sided sign tests)

| piece | arms | decisions | right only in the first / the second | p |
|---|---|---|---|---|
| matching the class prior: round 12's femto with its offsets, nothing retrained, every decision answered | PRIOR vs R12 | +7 | 27 / 20 | 0.3817 |
| distilling from vertex 7 once the prior is matched, same femto, same bytes | DIST vs HARD | −6 | 13 / 19 | 0.3771 |
| the grid: the same weights stored on the grid against the finest grid | DIST vs UNPACKED | −4 | 4 / 8 | 0.3877 |
| the sedenion topology against round 10's leaf at the same recipe, offsets, grid and bytes | DIST vs R10P | −8 | 15 / 23 | 0.2559 |
| round 13's femto against round 12's as shipped | DIST vs R12 | +8 | 28 / 20 | 0.3123 |
| round 13's femto against round 10's as shipped | DIST vs R10 | +17 | 40 / 23 | 0.043 |
| round 10's own leaf, packed and calibrated, against round 10 as shipped | R10P vs R10 | +25 | 48 / 23 | 0.0041 |
| the product, round 13 against round 12 as shipped: the open cube (femto and vertex 7 both calibrated against both as they came) | DIST-open vs R12-open-raw | +16 | 24 / 8 | 0.007 |
| the calibrated teacher alone: the same femto, vertex 7 with its offsets against as it came, open cube | DIST-open vs DIST-open-raw | +9 | 12 / 3 | 0.0352 |
| the calibrated teacher alone, round 12's femto, open cube | R12-open vs R12-open-raw | +9 | 12 / 3 | 0.0352 |
| the calibrated femto alone, vertex 7 as it came, open cube | DIST-open-raw vs R12-open-raw | +7 | 12 / 5 | 0.1435 |
| the seam's refusals against the same number of hand-offs chosen by entropy, same femto | DIST-open vs ENT | +1 | 7 / 6 | 1 |
| the seam against round 10's online coordinator on the same femto | DIST-open vs BES | +0 | 5 / 5 | 1 |
| vertex 7 on everything against the open cube (what the femtos cost) | V7ALL vs DIST-open | +7 | 15 / 8 | 0.21 |
| the open cube against round 10's | DIST-open vs R10-open | +0 | 13 / 13 | 1 |

## The calibrated teacher (vertex 7, weights untouched)

On the 240 fresh commit decisions vertex 7 gets **150** right with its eight offsets against **138** as it came. Per class, right of 30: feat 18 (was 19), fix 16 (was 18), docs 29 (was 27), refactor 17 (was 12), test 23 (was 21), chore 11 (was 13), ci-build 21 (was 16), perf 15 (was 12). On the validation and the frozen tests of rounds 8 to 10 (before the seal): val 0.7025 → 0.725, r10test 0.675 → 0.6875, r9test 0.6583 → 0.6875, r8test 0.6542 → 0.6917.

## The class mix (the natural-mix set: 400 fresh commits of the same repositories at their own class mix)

| preset | overall | class-balanced (mean of each type's recall) |
|---|---|---|
| balanced (what the sealed sheet is scored on; the default) | 54.0 % | 58.4 % |
| as trained (the femto's offsets taken back out) | 63.7 % | 54.5 % |

## The seam and the doubt

The seam refuses 53.3 % of the 240 fresh commit decisions, exactly (C-ABS: 0 disagreements with the independent reference). Ranking the femto's own errors, AUC: the doubt 0.741, the answer's top probability 0.743, its entropy 0.734, the lit share the seam reads 0.708. The same number of hand-offs (128) by different rules, right answers kept of the 112 still answered: the seam 80, the doubt 85, the entropy 81, the top probability 81.

## Frozen checks (secondary, never the design: earlier rounds' decisions byte for byte, against their own frontier answers)

| round | swarm | right | that round's frontier | ratio | vertex 7 called |
|---|---|---|---|---|---|
| Round 12 | R10-closed | 253 | 344 | 73.6 % | 0 |
| Round 12 | R10-open (commit lane only) | 300 | 344 | 87.2 % | 121 |
| Round 12 | R12-closed | 211 | 344 | 61.3 % | 0 |
| Round 12 | R12-open (commit lane only) | 295 | 344 | 85.8 % | 125 |
| Round 12 | DIST-closed | 214 | 344 | 62.2 % | 0 |
| Round 12 | DIST-open (commit lane only) | 307 | 344 | 89.2 % | 132 |
| Round 11 | R10-closed | 250 | 333 | 75.1 % | 0 |
| Round 11 | R10-open (commit lane only) | 287 | 333 | 86.2 % | 130 |
| Round 11 | R12-closed | 208 | 333 | 62.5 % | 0 |
| Round 11 | R12-open (commit lane only) | 285 | 333 | 85.6 % | 125 |
| Round 11 | DIST-closed | 218 | 333 | 65.5 % | 0 |
| Round 11 | DIST-open (commit lane only) | 293 | 333 | 88.0 % | 124 |
| Round 10 | R10-closed | 253 | 317 | 79.8 % | 0 |
| Round 10 | R10-open (commit lane only) | 289 | 317 | 91.2 % | 134 |
| Round 10 | R12-closed | 219 | 317 | 69.1 % | 0 |
| Round 10 | R12-open (commit lane only) | 291 | 317 | 91.8 % | 122 |
| Round 10 | DIST-closed | 221 | 317 | 69.7 % | 0 |
| Round 10 | DIST-open (commit lane only) | 296 | 317 | 93.4 % | 120 |

The femtos' forced answers on those three tests (right of 240): r12: R12 123, PRIOR 146, DIST 148, HARD 150, R10P 162; r11: R12 115, PRIOR 138, DIST 138, HARD 138, R10P 144; r10: R12 117, PRIOR 143, DIST 143, HARD 137, R10P 147.

## Development on validation (before the seal; `tools/dev-r13.mjs`, `out/dev13/`)

| run | buckets | grid | bytes | validation raw | with offsets | natural macro raw → with |
|---|---|---|---|---|---|---|
| r10p k5 hard | 10,400 | 16 | 16,915 | 55.5 % | 61.5 % | 59.2 % → 65.0 % |
| r10p k5 dist tprior | 10,400 | 19 | 16,444 | 56.6 % | 60.9 % | 59.9 % → 64.4 % |
| r10p k5 dist LA | 10,400 | 19 | 16,370 | 61.9 % | 61.9 % | 64.6 % → 64.6 % |
| r10p k5 dist nopool | 10,400 | 13 | 16,799 | 52.3 % | 61.3 % | 55.0 % → 64.7 % |
| r10p k5 dist a0.25 | 10,400 | 19 | 16,729 | 55.0 % | 62.7 % | 58.0 % → 66.3 % |
| r10p k5 dist a0.75 | 10,400 | 13 | 16,754 | 51.0 % | 61.8 % | 54.7 % → 64.3 % |
| full k6 dist | 6,210 | 24 | 17,056 | 50.0 % | 60.0 % | 53.5 % → 64.1 % |
| full k6 hard | 6,210 | 26 | 16,790 | 53.8 % | 60.6 % | 56.2 % → 63.3 % |
| full k6 dist LA | 6,210 | 21 | 16,566 | 58.6 % | 58.6 % | 61.6 % → 61.6 % |
| r10p k3 hard | 6,240 | 7 | 16,648 | 53.8 % | 62.7 % | 57.1 % → 64.8 % |
| r10p k8 hard | 16,640 | 27 | 16,691 | 54.0 % | 59.6 % | 56.4 % → 63.3 % |
| r10p k5 dist | 10,400 | 18 | 16,999 | 54.3 % | 61.5 % | 57.5 % → 65.5 % |

Hard-label and distilled recipes, the logit-adjusted loss and the pool settings are equal within noise once the prior is matched (one standard error about 1.7 points on 800 decisions); the buckets are saturated; round 12's grid is nearly lossless; the dense pack was built and measured and is not better than the grid (KL 0.0095, 0.01061, 0.01147, 0.01265, 0.01349, 0.01665, 0.01712, 0.02175, 0.02267 against 0.00806 and 0.0078).

## The named next cause

**The femto's gap is discrimination, not calibration, storage or distillation.** (1) Calibrated, every femto of the round lands inside 130 to 138 of the 240 fresh commits (packed 130, unpacked 134, hard labels 136, round 10's own leaf 138) while vertex 7 with its offsets gets 150 and the frontier 166; the femto's fix, chore and feat are right on 9, 6 and 16 of 30 against vertex 7's 16, 11 and 18. The offsets move errors between classes: on this sheet they bought perf (0 → 14) and refactor (6 → 11) and cost fix (19 → 9) and chore (13 → 6), a net +7; pooled over four sets of 240 commits they earn +79 of 960, but the three earlier sets are the ones that found the effect, so they confirm no size: the fresh sheet confirms the direction (+7, p 0.38) and not the sealed +15. The correction stays because it is a zero-parameter rule that has not lost on any of the four sets; its size on repositories nobody has looked at is the fresh sheet's +2.9 points. (2) Distilling from vertex 7 earns nothing once the prior is matched (DIST against HARD: −6 here, −2 pooled over 960, p 0.92), and C6, the claim since round 1 that distilled is at least as good as hard labels, is red by 1.6 points: the next fit uses hard labels. (3) The sedenion topology trails round 10's own leaf at the same recipe, offsets, grid and bytes on all four sets, −32 of 960 pooled (p 0.02): the exact refusal costs about three points of forced accuracy and does not hand over better than entropy does (the open cube is +1 over ENT and 0 over BES). (4) The doubt ranks no better than the answer's own probability once the prior is matched (0.741 against 0.743): it is not a keeper beyond the softmax. The cause for the next round: what the femto reads and how its state separates fix, chore and feat. The next substrate: the views and the readout (a hidden layer or a head per class inside the same 17 KB), judged against R10P pooled over four sets, with hard labels.

## What was shrunk, and what changed after the seal

1. The dense pack of the brief was built (tools/pack2-lib.mjs: a step for every leaf, importance-weighted rate-distortion quantisation, centroid levels) and measured before the seal on the same trained weights (out/dev13/*.pack.json). Every variant was worse than round 12's grid on KL divergence from the unpacked model at equal bytes (0.0095 to 0.0217 against 0.0081) and no better on validation, so round 12's grid ships. A head fine-tune after the grid was not built: the grid costs about half a point against the unpacked weights, so there was nothing left for it to recover.
2. The recipe that ships is round 12's with the eight offsets baked into the head's float bias before it is quantised, so DIST reproduces round 12's weights and what is new in the file is its head. The logit-adjusted loss, the teacher's targets prior-corrected, alpha, T and the pool were measured and are equal within noise on the control family (validation, 800 decisions, one standard error about 1.7 points) or worse (the logit-adjusted loss in the topology that ships: 0.586 against 0.600).
3. The sedenion leaf is neither retired nor credited. Round 12's call that it bought no accuracy was confounded by the prior; DIST is judged against R10P, round 10's own leaf at the same recipe, offsets, grid and bytes, by a paired sign test that is reported and is not a bar.
4. The class mix is two presets of the same eight numbers. Estimating a history's own mix from the history (an expectation-maximisation step on the femto's probabilities) is not built.
5. Vertex 7 is not retrained or re-tuned: its eight offsets come from the class share of the rows it trained on, applied to its logits afterwards; its weights are untouched and no GPU was used.

After the seal:

1. The page (page/template.html, page/app.js, page/vertex7.js, scripts/make-page.mjs), its test (test/page.test.mjs), the result and readme writers (tools/result-r13.mjs, tools/readme-r13.mjs, tools/next-cause-r13.mjs), the command-line runner's class-mix flag and class-balanced score (scripts/cli.mjs), the gate summary (scripts/gate-sum-r13.mjs) and the headless Chrome walker were written or revised after the seal. None of them feeds a score; scripts/seal.mjs's file hashes match SEAL.json today for every file but page/vertex7.js (the next item).
2. page/vertex7.js, a sealed file (the page's one network script, the loader of vertex 7), was edited after the seal by one statement: the commit answer takes vertex 7's eight offsets through src/calib.mjs shiftLogits in the balanced class-mix setting. The download, its size and sha-256 checks and the inference are untouched; C5 (no network in the page code) was measured by scripts/run.mjs on the edited file and passes. The only sealed file that differs from SEAL.json today is this one. The loader had no test: test/vertex7-loader.test.mjs now runs its exact text for real in Node against a stand-in vertex-7 repository (manifest, two model parts, a stand-in runtime), checks that the offsets are applied in the balanced class mix and not in the as-trained mix or for the scaffold lane, and that a model failing its sha-256 is refused; it fails 2 of its 4 cases against the sealed version of the file.
3. tools/pooled-r13.mjs is a post-run diagnostic: it scores the femtos' forced answers on the fresh test and on the three frozen tests of rounds 10 to 12 (the offsets were tuned on none of them) and pools the three pairs the round is about over the 960 decisions (out/pooled-r13.json): PRIOR over R12 +79 (p < 0.00001), DIST over HARD −2 (p 0.92), DIST over R10P −32 (p 0.02). It changes nothing that shipped and no verdict.
4. tools/interval-r13.mjs is a second post-run diagnostic (out/interval-r13.json): it resamples the 16 test repositories 5,000 times and reports the commit lane's open cube against the frontier, C1 pooled (the scaffold and config lanes held as measured) and the open cube's lead over round 12's product. Result: the commit lane's open cube is 88.6 % of the frontier's (95 % by repository 78.5 % to 98.2 %); C1 pooled 91.1 % (86.0 % to 96.0 %; 99.2 % of the draws at or above the 85 % bar); the lead over round 12's product +16 (+3 to +30, positive in 99.1 % of the draws). It changes no verdict. Four cold readers (a CEO and acting CFO, a CTO and CISO, a release engineer, a staff machine-learning engineer), each given the live page's visible text, read the page after the result; their findings are in out/personas-r13/ and the wording fixes they led to (the hero's claim about the refusal, forced against shipped answers in C-READ, the class-mix guidance, the frozen-check labels, the seam sentence, the security and data answers) are in the page commit after the result commit.
5. The blind frontier baseline (three Claude Sonnet 5.5 lane agents, one per lane, each reading only its own lane's sheet), vertex 7's answers on the fresh test and the three fits ran after the seal, as sealed. The fits ran at below-normal priority, a few at a time, and from the last hour at idle priority, because a local model was running on the same machine.

Gate: 68 of 68 mutants killed on the two new kernels (calib 30/30, claims-r13 38/38); the seal checks that every other kernel is byte-identical to round 12's. No GPU was rented (spend $0.00); vertex 7's answers ran on the laptop CPU after the seal.
