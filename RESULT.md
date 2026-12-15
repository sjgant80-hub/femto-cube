# femto-cube v0 — the sealed result (real, with the misses in red)

Sealed commit `dec3bc4` (claims, bars, scoring, kernels, every data split) **before** any femto was trained or any frontier answer was read.

| claim | result |
|---|---|
| **C1** swarm >= 85% of the frontier model's 400 decisions | **FAIL** 71.3% (swarm 221/400, frontier 310/400) |
| **C2** whole builds exact >= 70% of the frontier's | **FAIL** 10% (swarm 2/80, frontier 20/80) |
| **C3** gate-accepted accuracy >= raw; config lane accepts 0 wrong | PASS (+13.4 pts; config silent-wrong 0) |
| **C4** each femto <= 20 KB, all <= 48 KB | PASS (16,403 + 4,115 + 9,236 = 29,754 B) |
| **C5** no network call; byte-identical rerun | PASS |
| **C6** distilled femtos >= hard-label femtos (mean test, 3 lanes) | **FAIL** -4.5 pts (distillation tied on commit and config, hurt the scaffold lane) |
| **C7** cube-law retains the cube; 8 vertices / 12 cube edges; address folds exactly | PASS |

Lane accuracy on the held-out tests (femto raw / frontier / GPU teacher): commit 47.9 / 62.5 / 57.9, scaffold 74.0 / 100 / 96.9, config 100 / 100 / 84.1.

Post-hoc diagnostics (not a claim): without the commit confidence floor 82.9% of frontier; plus the scaffold femto trained on hard labels 85.5% — a number reached
after seeing the test items, so it cannot count; it would need a fresh sealed round.

GPU: about 30 cents in total, pod terminated, none left running. Kernels: witness 217/217 mutants killed, nothing excused.
