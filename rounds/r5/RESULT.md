# femto-cube — the sealed results (real, with the misses in red)

Rounds 1 to 4 are kept in [`rounds/r1/`](rounds/r1/RESULT.md) … [`rounds/r4/`](rounds/r4/RESULT.md). **Round 5** (sealed `993f9a6`, before any teacher, femto or frontier answer): the same claim and C1–C7 bars, the scorer, the verifiers and the featurizer byte-identical; **the composition changes** — a new kernel piece, the FMT3 *fold* (`src/femto.mjs`, gate 166/166), composes femtos by product (scaffold = stack x shape, commit = group -> type) or by vote (the baseline); **four new sealed bars C8–C11** (`src/claims-fold.mjs`, gate 19/19): the fold must beat a vote of equal bytes and round 4's single femtos by 12 of the 400 decisions each, beat the unshrunk GPU teachers, and do it fairly at equal bytes. Whole cube gate 363/363, nothing baselined. Fresh test again (8 new repos, new npm packages, 96 new briefs, blind frontier baseline re-run).

| claim | round 1 | round 2 | round 3 | round 4 | round 5 |
|---|---|---|---|---|---|
| **C1** swarm >= 85% of the frontier's 400 decisions | FAIL 71.3% | FAIL 74.4% | FAIL 76.1% | FAIL 76.4% | **FAIL 78.0%** (256 vs 328) |
| **C2** whole builds exact >= 70% of the frontier's | FAIL 10% | FAIL 14.7% | FAIL 4.5% | FAIL 31.8% | **FAIL 17.9%** |
| C3 / C4 / C5 / C7 | PASS | PASS | PASS | PASS | PASS (C4: 42,367 B) |
| **C6** distilled >= hard-label | FAIL | PASS | PASS | PASS | PASS +0.8 pt |
| **C8** fold beats a vote of equal bytes by >= 12 | – | – | – | – | **FAIL +5** (256 vs 251) |
| **C9** fold beats round 4's single femtos by >= 12 | – | – | – | – | **FAIL +0** (256 vs 256) |
| **C10** fold beats the unshrunk teachers answering directly | – | – | – | – | **FAIL -31** (256 vs 287) |
| **C11** equal-bytes fairness | – | – | – | – | PASS |

Lane accuracy on the fresh tests (femto raw / frontier / GPU teacher): commit 45.8 / 70.0 / 58.8, scaffold 86.5 (the fold) / 100 / 100, config 98.4 / 100 / 87.3. On the scaffold briefs: fold 86.5, single femto 85.4, vote 79.2.

**The finding.** A product of conditional specialists is a different combiner from a vote and it works as a structure — it beat averaging by 5 decisions and matched one femto at about 14% fewer bytes on the scaffold lane — but with every member reading the same bag of hashed words the arrangement adds no information: the whole is the size of its best part. Validation chose the fold only for the scaffold lane; the commit tree lost on validation and the commit and config femtos came out byte-identical to round 4's (the teacher re-run is deterministic). The unshrunk teachers score 287/328 = 87.5% this round; the commit lane is still where the swarm loses (45.8% against its teacher's 58.8%). Not claimed: that no fold can be super-additive. Next cycle: change what the members can see (word order, a word's meaning) or fold across lanes where one answer constrains another, not rearrange the same words.

GPU (round 5): about 4 cents ($97.6338 to $97.5943), one community RTX 3090 about 11 minutes, only to measure the teachers' ceiling on the fresh test; all pods terminated, none left.
