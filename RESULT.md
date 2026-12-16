# femto-cube — the sealed results (real, with the misses in red)

Rounds 1 to 6 are kept in [`rounds/r1/`](rounds/r1/RESULT.md) … [`rounds/r6/`](rounds/r6/RESULT.md). **Round 7** (sealed `9ab3557`, before any stitched femto was scored on a test item): the same claim and the same C1–C11 bars (`src/claims.mjs` byte-identical to round 1; `src/claims-fold.mjs` and `scripts/run-fold.mjs` byte-identical to round 5) plus two new sealed bars C12–C13 (`src/claims-stitch.mjs`, 17/17). The mechanism comes from outside the estate: **Balestriero & LeCun, "Proving and Improving the Platonic Representation Hypothesis with JEPAs"** (Brown / NYU / AMI Labs, 2026, arXiv 2610.39302) — models trained separately on good views converge to one representation up to a single rotation, so combine them by a learned rotation into a shared latent, not by a vote in the output lane. The estate's small reading of it: **the same three members as round 6** (words / order / surface for commit; words / order / characters for scaffold), each carried by **one learned orthogonal 4×4 map** into a shared latent (generalised Procrustes on unlabeled train + pool; nothing retrained), **averaged there and decoded by one shared head** (`src/femto.mjs` FMT5, gated 295/295; whole cube 524/524, nothing baselined). **The test is not fresh**: round 6's test sets, teacher logits and blind frontier answers (316 of 400) are re-used byte for byte, so only the combine differs and C1 is comparable with round 6's — and so the design was drawn knowing round 6's numbers on these items. The "views" are deterministic readings of one string, not the paper's independent observations.

| claim | round 6 | round 7 |
|---|---|---|
| **C1** swarm >= 85% of the frontier's 400 decisions | FAIL 76.3% (241 vs 316) | **FAIL 77.5%** (245 vs 316) |
| **C2** whole builds exact >= 70% of the frontier's | FAIL 28.6% | **FAIL 23.8%** (5 vs 21) |
| C3 / C4 / C5 / C6 / C7 | PASS | PASS (C4: 41,018 B) |
| **C8** composed beats a vote of equal bytes by >= 12 | FAIL −11 | **FAIL −7** (245 vs 252) |
| **C9** composed beats round 4's single femtos by >= 12 | FAIL −18 | **FAIL −14** (245 vs 259) |
| **C10** composed beats the unshrunk teachers | FAIL −39 | **FAIL −35** (245 vs 280) |
| **C11** equal-bytes fairness | PASS | PASS (41,018 B vs 44,384 B; vote 40,587 B) |
| **C12** stitch beats the commit-lane vote of the SAME members by >= 12 | – | **FAIL +0** (245 vs 245) |
| **C13** stitch beats the identity-map shared latent by >= 12 | – | **FAIL +10** (245 vs 235) |

**Did the rotation-stitch beat the commit-lane vote? No — a tie, 245 and 245** (commit 103 vs 104, scaffold 64 vs 63). Against the best single femto at equal bytes (round 4's, 259 of 400 on this test = 82.0% of the frontier — itself under the bar) it is 14 behind. What the rotation does buy: with the identity map in its place the same shared-latent combine scores 235, so the learned rotation is worth +10 (commit lane: right where the identity version is wrong 13 times, the reverse 4, exact sign test p = 0.049; post-hoc, `out/PAIRWISE.json`) — a real, small effect on top of a combine that is no better than a vote of the same members. Round 6's router on the same members: 241. A stitch of three same-view seeds (diagnostic): 246 — those seeds' latents align almost perfectly up to a rotation (6% of latent energy unshared on commit, against 28% unrotated), which agrees with the paper's convergence claim, but aligned latents are not complementary ones and the combine does not beat their vote (252).

**Validation said so before the seal and it was written down** (CLAIMS.md): VAL commit / scaffold — stitch 45.4 / 69.9, same-member vote 44.7 / 71.3, identity map 41.2 / 69.2, one full-size femto 53.8 / 72.1. Expected: C12, C13, C8, C9 fail, C1 red. They did.

Not claimed: that a rotation-stitch cannot help with independent views (a commit's diff, a second paraphrase), larger latents, or members trained for a shared latent (JEPA-style) — none of that was tested; nor anything about the paper's theorem. No GPU was rented (no new teacher or frontier answer was needed).
