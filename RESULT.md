# femto-cube — the sealed results (real, with the misses in red)

Round 1 (sealed `dec3bc4`) is in [`rounds/r1/`](rounds/r1/RESULT.md), round 2 (sealed `2f6b06d`) in [`rounds/r2/`](rounds/r2/RESULT.md). **Round 3** (sealed `7630725`, re-sealed `e33c9b5` after a script typo, before anything trained) is below: the same claim and bars, byte-identical scorer and kernels, a **natural description pool** for the scaffold femto, and a **fresh test** again (8 new commit repos, new npm packages, 96 new briefs, a re-run blind frontier baseline).

| claim | round 1 | round 2 | round 3 |
|---|---|---|---|
| **C1** swarm >= 85% of the frontier's 400 decisions | FAIL 71.3% | FAIL 74.4% | **FAIL 76.1%** (swarm 242, frontier 318) |
| **C2** whole builds exact >= 70% of the frontier's | FAIL 10% | FAIL 14.7% | **FAIL 4.5%** (1 vs 22) |
| **C3** gate-accepted >= raw; config accepts 0 wrong | PASS | PASS | PASS |
| **C4** each femto <= 20 KB, all <= 48 KB | PASS | PASS | PASS 33,850 B |
| **C5** no network call; byte-identical rerun | PASS | PASS | PASS |
| **C6** distilled >= hard-label | FAIL -4.5 | PASS +0.4 | PASS +2.2 pts |
| **C7** cube-law retains the cube | PASS | PASS | PASS |

Round-3 lane accuracy on the fresh held-out tests (femto raw / frontier / GPU teacher): commit 42.1 / 65.8 / 53.3, scaffold 80.2 / 100 / 97.9, config 96.8 / 100 / 87.3.

Post-hoc diagnostics (not a claim; `out/DIAGNOSTICS.json`): if all three GPU teachers answered directly (no size limit, no gate) they would score 276/318 = 86.8% (round 2: 86.6%). The natural pool lifted the scaffold femto's raw accuracy from 76% to 80% on fresh briefs, but the teacher is at 98%. The three-kilobyte femtos land about 10 points below their teachers every round, and the bar sits at the teachers' own ceiling — so the limit is the femto, not the data.

GPU (round 3): about 4 cents, one community RTX 3090 for ~11 minutes, pod terminated, none left. Kernels: byte-identical to the copy the mutation gate cleared at 217/217 in round 2 (witness not re-run this round).
