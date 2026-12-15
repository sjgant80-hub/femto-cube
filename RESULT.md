# femto-cube — the sealed results (real, with the misses in red)

Round 1 (sealed `dec3bc4`) is kept in [`rounds/r1/`](rounds/r1/RESULT.md). **Round 2** (sealed `2f6b06d`) is below: the same claim and the same bars, byte-identical scorer and kernels, a changed training recipe and a **fresh test** (5 new commit repos, 665 new npm packages, 96 new briefs, a re-run blind frontier baseline).

| claim | round 1 | round 2 |
|---|---|---|
| **C1** swarm >= 85% of the frontier model's 400 decisions | **FAIL** 71.3% (221/310) | **FAIL** 74.4% (swarm 250, frontier 336) |
| **C2** whole builds exact >= 70% of the frontier's | **FAIL** 10% (2/20) | **FAIL** 14.7% (5/34) |
| **C3** gate-accepted accuracy >= raw; config lane accepts 0 wrong | PASS | PASS (config silent-wrong 0) |
| **C4** each femto <= 20 KB, all <= 48 KB | PASS 29,754 B | PASS 42,042 B |
| **C5** no network call; byte-identical rerun | PASS | PASS |
| **C6** distilled femtos >= hard-label femtos | **FAIL** -4.5 pts | PASS +0.4 pts (marginal) |
| **C7** cube-law retains the cube | PASS | PASS |

Round-2 lane accuracy on the fresh held-out tests (femto raw / frontier / GPU teacher): commit 47.1 / 73.3 / 58.3, scaffold 76.0 / 100 / 99.0, config 97.6 / 100 / 88.1.

Post-hoc diagnostics (not a claim; `out/DIAGNOSTICS.json`): on the same 400 decisions, if **all three GPU teachers answered** (no size limit, no gate) they would score 291/336 = 86.6% — barely over the bar — so shrinking to kilobytes costs about 41 decisions and the bar sits near the ceiling of these models. Swapping one lane at a time for its teacher: commit +27 decisions (82.4%), scaffold +21 (80.7%), config -7.

GPU (round 2): about 15 cents, one community RTX 3090 for ~37 minutes (13 of them installing / downloading open weights), pod terminated, none left. Kernels: witness re-run clean (see page).
