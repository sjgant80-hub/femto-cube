# femto-cube — the sealed results (real, with the misses in red)

Rounds 1 (sealed `dec3bc4`), 2 (`2f6b06d`) and 3 (`7630725`/`e33c9b5`) are kept in [`rounds/r1/`](rounds/r1/RESULT.md), [`rounds/r2/`](rounds/r2/RESULT.md) and [`rounds/r3/`](rounds/r3/RESULT.md). **Round 4** (sealed `5affa6d`, before any teacher, femto or frontier answer): the same claim and bars, the scorer and six verifiers byte-identical to round 1, and **the femto itself changed** — a hidden layer (`src/femto.mjs`, FMT2) and character 3/4-grams (`src/featurize.mjs`), each re-gated by mutation from scratch (104/104 and 35/35, nothing baselined; whole cube 282/282). Fresh test again: 8 new commit repos (hono, biome, rolldown, oxc, nuxt/ui, vitepress, h3, TanStack/table), new npm packages, 96 new briefs, a re-run blind frontier baseline.

| claim | round 1 | round 2 | round 3 | round 4 |
|---|---|---|---|---|
| **C1** swarm >= 85% of the frontier's 400 decisions | FAIL 71.3% | FAIL 74.4% | FAIL 76.1% | **FAIL 76.4%** (swarm 243, frontier 318) |
| **C2** whole builds exact >= 70% of the frontier's | FAIL 10% | FAIL 14.7% | FAIL 4.5% | **FAIL 31.8%** (7 vs 22) |
| **C3** gate-accepted >= raw; config accepts 0 wrong | PASS | PASS | PASS | PASS |
| **C4** each femto <= 20 KB, all <= 48 KB | PASS | PASS | PASS 33,850 B | PASS 44,384 B |
| **C5** no network call; byte-identical rerun | PASS | PASS | PASS | PASS |
| **C6** distilled >= hard-label | FAIL -4.5 | PASS +0.4 | PASS +2.2 pts | PASS +7.4 pts |
| **C7** cube-law retains the cube | PASS | PASS | PASS | PASS |

Round-4 lane accuracy on the fresh held-out tests (femto raw / frontier / GPU teacher): commit 42.1 / 65.8 / 54.2, scaffold 76.0 / 100 / 96.9, config 100 / 100 / 84.1.

Like-for-like on the same fresh test (same data, recipes and featurizer; each pick made on validation only) the hidden-layer femto against the flat FMT1 femto: scaffold 76.0 vs 67.7, commit 42.1 vs 40.4, config 100 vs 100.

Post-hoc diagnostics (not a claim; `out/DIAGNOSTICS.json`): swapping only the commit femto for its teacher gives 272/318 = 85.5% (that alone would clear the bar); scaffold 259; config 228 (the config femto beats its teacher); all three teachers answering directly, no size limit and no gate, = 273/318 = 85.9% (rounds 2 and 3: 86.6%, 86.8%). The bar sits at the unshrunk models' ceiling; the commit lane is what is left.

Honest final for this build: a genuine femto-level fix lifted the scaffold femto about 8 points and whole builds from 4.5% to 31.8%, but **C1 stays red at 76.4%**. Vertex 7 (the open-ended generator slot) is still not loaded.

GPU (round 4): about 11 cents ($99.3416 to $99.2351), one community RTX 3090 about 20 minutes (~6c) plus ~4c lost on a first RTX 4090 pod that never booted; all pods terminated, none left.
