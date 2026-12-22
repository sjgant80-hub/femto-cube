# femto-cube

**Live: https://sjgant80-hub.github.io/femto-cube/** — classify your own commits in your browser tab, or watch the model refuse (no server, no GPU, works offline).

A sealed experiment, now in round 12. Rounds 1–11 are kept in `rounds/`. Round 11 fused the sedenion maths into the femto and the seam proved sound (the open cube kept 87.1 % of the frontier's decisions); it named two causes: **bytes, not algebra** (a sedenion leaf cost two round-10 leaves a bucket) and a doubt trained on the femto's own correctness.

**Round 12 makes the sedenion leaf cost what a round-10 leaf costs.** The commit femto's weights sit on a grid of a few levels and the file is one LIGHT stream (Thomas Frumkin's lossless codec, vendored byte for byte): the same 17,132 bytes hold 6,210 buckets, 2.76 bytes a bucket against round 10's 8.11. The doubt is a head fitted on repositories the femto never trained on; the refusal is round 11's, exact.

- **The open cube: 90.4 %** of the frontier's decisions (311 against 344; the bar is 85 %): passed. The femto refused 52.1 % of the 240 fresh commits; vertex 7 answered those.
- **C-SED, the byte-cheap leaf at equal bytes: FAIL** +11 decisions (bar +12): 264 against round 10's 253. **The control, round 10's own leaf given the same packing: 268** — the packing, not the sedenion, bought the bytes. **C-FOLD: FAIL** −16 (bar +12).
- **C-SHADOW, the doubt against the softmax: PASS** — AUC 0.801 against the answer's top probability 0.757 and entropy 0.739 (bar 0.70 and above both).
- **C-ABS, the seam is sound: PASS** — 0 violations in 54,974 records against an independent reference; 125 of 125 refusals handed to vertex 7. **C-LEAF: PASS.** **C-CAUSE: PASS** (perf 22, refactor 23 of 30 right or refused).
- **The femto alone: 61.3 %** (211; a refusal is an unanswered decision when vertex 7 is not loaded).
- **The named next cause:** **The exact refusal is the weakest link of the open cube, and the sedenion leaf bought no accuracy of its own.** (1) C-SED misses by one decision (+11 against a bar of +12), and the control says what bought the rest: round 10's own leaf, given the same grid and the same bytes (10,400 buckets of 8 numbers), scores +15 over round 10 as shipped, and the 16-number sedenion leaf scores −4 against it (sign test p = 0.57). The byte gain is the packing: the same bytes hold three times the buckets. At equal bytes the sedenion leaf shows no accuracy edge and the control wins, so the leaf leaves the accuracy path. What the next round chases is the packing (more buckets for the same bytes: the grid, the quantisation, the coder's contexts) and the question the numbers raise: does denser packing lose the capacity to absorb vertex 7's soft labels? Distilling cost this packed femto 5.7 points on validation (56.5 % on hard labels, 50.8 % distilled) where it cost round 10's femto about one. (2) The seam refuses exactly (C-ABS: 0 disagreements with an independent reference in 54,974 records, every refusal handed to vertex 7) but ranks the femto's errors at AUC 0.729, while the doubt, a head fitted on repositories the femto never trained on, ranks them at 0.801 (the answer's top probability 0.757, its entropy 0.739). Handing over the same 125 decisions by the doubt would have kept 88 of the 115 answered decisions right against the seam's 77: eleven decisions the open cube leaves on the table (311 of 400 against the frontier's 344). The cause for the next round is that the provable refusal does not read the evidence that ranks the errors: the class the femto answered (the class biases carry 3.2 of the doubt's 4.4 points of AUC over the softmax) and the eight views' disagreement (integer arithmetic, so it can be exact). The next substrate: a refusal that stays an exact comparison of integers and reads those two things. (3) The fold (C-FOLD −16), which goes with the sedenion leaf, moved nothing the seam did not: it changed how many commits the seam refuses (130 against 114), not how often the answered ones are right (the open cubes score 313 and 314). Whole builds exactly right (C2) reach 67.5 % of the frontier's, 2.5 points under the bar.

Everything is in [`RESULT.md`](RESULT.md) and on the page.

**Run it on your own repository, without a browser (CI):**

```
git log -n 100 --no-merges -p --format="@@@ %an <%ae>%n%s%n%b%n@@@" > git.log
node scripts/cli.mjs --log git.log --brief "<one line about the project>" --config package.json [--use-validator] [--v7 <vertex-7 folder>]
node scripts/cli.mjs --verify out/receipt.json
```

It writes `build.json` (every decision, who settled it, the doubt of each commit, and the score against your own commit prefixes), `CHANGELOG.md` and `receipt.json`: the femto files' hashes and every commit's exact state, which `--verify` (or the page's "Re-run a receipt") recomputes.

The question: can **kilobyte-sized expert models** (femtos), wired as **one cube** (8 parts, 12 deterministic edges, one verify-gate at the centre), complete a small defined build in a single HTML page at a respectable fraction of a frontier model's correctness — at zero marginal cost after a one-time training run — and can the model **prove when it cannot answer**?

The sealed claims, the bars and the real result are on the live page and in [`CLAIMS.md`](CLAIMS.md) / `out/R12.json`. The bars were committed (`SEAL.json`; earlier seals are in `rounds/r1/` … `rounds/r11/`) **before** any round-12 femto was fitted or any frontier answer was read. Misses stay red.

* `src/` — the kernels (mutation-gated with the witness; every mutant killed, nothing excused that is not upstream's own reviewed-equivalent)
* `src/sedenion.mjs` — FMT8, the sedenion femto; `vendor/fifth-number/` — the number kernels, SHA-pinned
* `vendor/` — cube-law, fold12, LIGHT (byte copies, credited below; LIGHT now stores the commit femto)
* `tools/` — data mining, the CPU fitting (`fit-r12.mjs`), the independent reference (`ref8.mjs`)
* `scripts/run.mjs`, `scripts/run-r12.mjs` — recompute every number from the shipped files · `scripts/make-page.mjs` — builds `index.html` · `scripts/gate-r12.mjs` — the mutation gate

```
node --test test/*.test.mjs
node scripts/run.mjs
node scripts/run-r12.mjs
```

Credit: **Thomas Frumkin**'s Konomi architecture — the cube, the 16 of FemtoLLM's hidden dimension, the vertex that is itself a cube, LIGHT; **Gary W. Floyd**'s DSI / NEXUS work and Guided Entropy Principle (Lumiea Systems Research Division, ThunderStruck Service LLC) — the self-correcting +1 that damps toward an honest defer, the centre gate (born provisional, retained only by a non-maker verifier, any finding refuses), entropy as the measurement and the control signal; the rotation and JEPA mechanism of rounds 7–8 is **Balestriero & LeCun**'s (the estate's reading of it, not their method).

Powered by the Konomi architecture, created by Thomas Frumkin.
DSI (Distributed Synthetic Intelligence) and GEP by Gary W. Floyd, Lumiea Systems Research Division — ThunderStruck Service LLC.
