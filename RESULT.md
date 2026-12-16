# femto-cube — the sealed results (real, with the misses in red)

Rounds 1 to 5 are kept in [`rounds/r1/`](rounds/r1/RESULT.md) … [`rounds/r5/`](rounds/r5/RESULT.md). **Round 6** (sealed `489bd0c`, before any teacher, femto or frontier answer): the same claim and the same C1–C11 bars (`src/claims.mjs` byte-identical to round 1; `src/claims-fold.mjs` and `scripts/run-fold.mjs` byte-identical to round 5); **the members read different views** of the text (order / characters / surface; `src/featurize.mjs`, 50/50) and an **entropy-gated router** (`src/femto.mjs` FMT4, 209/209; `src/build.mjs` two lines, 31/31) replaces the vote — the estate's reading of Gary W. Floyd's Guided Entropy Principle (coast while the entropy surface is flat, act on a steepening gradient), not an implementation of his work. Whole cube gate 421/421, nothing baselined. Fresh test again (8 new repos, new npm packages, 96 new briefs, blind frontier baseline re-run).

| claim | round 4 | round 5 | round 6 |
|---|---|---|---|
| **C1** swarm >= 85% of the frontier's 400 decisions | FAIL 76.4% | FAIL 78.0% | **FAIL 76.3%** (241 vs 316) |
| **C2** whole builds exact >= 70% of the frontier's | FAIL 31.8% | FAIL 17.9% | **FAIL 28.6%** |
| C3 / C4 / C5 / C6 / C7 | PASS | PASS | PASS (C4: 40,522 B) |
| **C8** composed beats a vote of equal bytes by >= 12 | – | FAIL +5 | **FAIL −11** (241 vs 252) |
| **C9** composed beats round 4's single femtos by >= 12 | – | FAIL +0 | **FAIL −18** (241 vs 259) |
| **C10** composed beats the unshrunk teachers answering directly | – | FAIL −31 | **FAIL −39** (241 vs 280) |
| **C11** equal-bytes fairness | – | PASS | PASS (40,522 B vs 44,384 B; vote 40,587 B) |

Fresh-test lane accuracy (router / vote of three seeds / one full-size femto / GPU teacher / frontier): commit 41.7 / 44.2 / 45.4 / 53.8 / 65.4; scaffold 76.0 / 84.4 / 89.6 / 97.9 / 100; config (single femto in every swarm) 97.6 / 97.6 / 97.6 / 91.3 / 99.2.

**The finding.** The router is worse than the vote it replaces, and the vote is worse than one full-size femto. Validation said so before the seal and it was written down (router 71.1% vs vote 71.7% on scaffold validation, 42.9% vs 47.2% on commit). Probable reasons, read from the numbers and not separately tested: the order view is weak on its own (32–38%), an entropy router trusts whichever member sounds most certain, and four-kilobyte members each lose capacity. Two rounds of composition (round 5: a product of conditional specialists; round 6: an entropy-gated router over different views) both ended at or below the best single femto at equal bytes. Not claimed: that entropy-surface composition cannot work — this was one reading of it over tiny hand-viewed members. Untested: a fold across lanes (the three lanes' items are independent on this sheet, so none constrains another), a meaning view, members trained to be diverse. The teachers answering directly score 280/316 = 88.6%.

GPU (round 6): about 6 cents, one community RTX 3090 about 11 minutes (teacher ceiling only) plus about 2 cents on a first pod that never booted; my pods all terminated (a pod `kar-trained-memory` belongs to another session and was left alone).
