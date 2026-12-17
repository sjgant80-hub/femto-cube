# femto-cube — the sealed results (real, with the misses in red)

Rounds 1 to 7 are kept in [`rounds/r1/`](rounds/r1/RESULT.md) … [`rounds/r7/`](rounds/r7/RESULT.md). **Round 8** (sealed `2b9d38b`, before any teacher was trained, any femto fitted for the run or any frontier answer read): the **full design** on a **fresh test** — the substrate changes, not just the combine. Round 7's named cause was that its members re-read one string; here a commit is a *record* of independent observations (subject, files touched, shape of the change, body, author) and the members are **eight cube vertices trained jointly, JEPA-style, into one shared latent** (per-view decode through one shared head + predictors along the 12 cube edges), combined by an **entropy-surface (GEP) rule that coasts while the surface is flat and intervenes when it steepens**, on the **Konomi cube topology** (neighbours v⊕1, v⊕2, v⊕4). Mechanism: **Balestriero & LeCun**, "Proving and Improving the Platonic Representation Hypothesis with JEPAs" (Brown / NYU / AMI Labs, 2026, arXiv 2610.39302); combiner: the estate's reading of **Gary W. Floyd**'s Guided Entropy Principle (Lumiea Systems Research Division — ThunderStruck Service, LLC); topology: **Thomas Frumkin**'s Konomi cube — the estate's readings, not implementations of their work. New kernel piece `src/femto.mjs` FMT6 (gate 409/409) and `src/featurize.mjs` views 4–8 (71/71), new bars `src/claims-cube.mjs` (23/23); whole cube gate **682/682**, nothing baselined.

| claim | round 7 | round 8 (fresh test) |
|---|---|---|
| **C1** swarm >= 85% of the frontier's 400 decisions | FAIL 77.5% (245 vs 316) | **FAIL 76.5%** (247 vs 323) |
| **C2** whole builds exact >= 70% of the frontier's | FAIL 23.8% | **FAIL 7.7%** (2 vs 26) |
| C3 / C4 / C5 / C7 | PASS | PASS (C4: 44,287 B) |
| **C6** distilled >= hard-label femtos | PASS | **FAIL −0.02 pt** (a tie; distilling did not help) |
| **C14** cube beats the plain vote of the same members by >= 12 | – | **PASS +27** (247 vs 220) |
| **C15** cube beats the best single femto at equal bytes by >= 12 | – | **FAIL −6** (247 vs 253: one femto reading every observation in one bag) |
| **C16** cube beats round 7's rotation-average of the same members by >= 12 | – | **FAIL +3** (247 vs 244) |
| **C17** cube beats the unshrunk teachers reading the same records | – | **FAIL −35** (247 vs 282) |
| **C18** equal-bytes fairness | – | PASS |

The frontier baseline reads the same records (three blind lane agents on Sonnet 5.5; commit 69.6%, scaffold 93.8%, config 100%); the commit teacher reads them too (60.0%). The cube's commit lane scores 44.6% on the fresh test (68.5% on validation: the fresh test's eight large monorepos are a real distribution shift; the teacher fell too, 70.8% → 60.0%).

**What each piece was worth** (arms that differ in that piece only; commit lane, 240 items; sign test on the items one arm gets right and the other wrong):

| piece | measured as | decisions | sign test p |
|---|---|---|---|
| **good views** | FULL vs the same recipe on same-string views | **+30** | < 0.0001 |
| joint training vs the plain vote | J0 vs A2 | +25 | < 0.0001 |
| joint JEPA-style training vs round 7's mechanism | FULL vs A3 (separate + Procrustes) | +3 | 0.71 |
| the JEPA alignment (edge predictors) | J2 vs J0 | −3 | 0.55 |
| the cube topology | FULL vs J4 (all pairs) | −2 | 0.73 |
| the GEP combine | FULL vs J2 (same weights, plain mean) | +5 | 0.13 |
| everything vs the best single femto | FULL vs S1 | −6 | 0.29 |
| latent combine vs output-lane vote, separately trained | A3 vs A2 | **+24** | 0.0004 |

**The finding.** The independent observations are the whole effect: the same recipe on eight re-readings of one string scores 77 commit decisions, on independent observations 107 (+30, p < 0.0001); a single femto given the same observations in one bag scores 113. Round 7's mechanism *does* work once the views are good — combining separately trained nodes in a shared latent beats voting their answers by +24 (p = 0.0004), which is what the paper predicts and what round 7 could not show — but joint JEPA-style training adds +3 over it (noise), the alignment predictors and the cube topology are worth about −3 and −2 (noise), the GEP combine +5 (noise), and none of it beats a single femto that simply reads all the observations at once. C14 passing is therefore mostly "a vote of unequal-quality nodes is bad": **the pre-registered expectation said C14 would fail, and it passed.**

**How independent the views are** (fresh commit test, no labels; share of the nodes' latent energy that is *not* common after the best orthogonal maps / mean |correlation| of carried latents across the cube's edges): the cube's nodes **32.8% / 0.62**; the same nodes trained separately 38.8% / 0.50; a cube whose vertices all read one string **14.1% / 0.90** — independent observations leave 2.3× the unshared energy of re-readings.

**What was shrunk, exactly.** (1) The scaffold lane has no independent second observation (a brief is one text): its cube arms read the four text views twice and its structure was **selected on validation** by a rule fixed before the seal — validation chose the single femto (72.1% vs 65.6% best cube arm), so the shipped swarm's scaffold lane is not a cube; every arm swarm differs from the shipped one in the commit lane only. (2) 8 vertices, no recursion (the rest of Thomas Frumkin's design — vertices that are themselves cubes — is not tested). (3) The independent observations are those a commit really has; the diff (file contents) was not available (blobless clones). (4) The frontier baseline ran on Sonnet 5.5, not Opus, so its count is not comparable with earlier rounds'. (5) C8–C13 of rounds 5–7 are retired for this round (their baselines do not exist on a new substrate), replaced by C14–C18.

GPU: about 9 cents ($95.46 → $95.37), one community RTX A4500 (no 3090 in stock) for about 35 minutes, the three teachers only; the pod was terminated and the account shows no running pod.
