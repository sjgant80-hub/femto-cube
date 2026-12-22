# femto-cube

**Live: https://sjgant80-hub.github.io/femto-cube/** — classify your own commits in your browser tab, or watch the model refuse (no server, no GPU, works offline).

A sealed experiment, now in round 13. Rounds 1–12 are kept in `rounds/`. Round 12 named two things: the sedenion leaf bought no accuracy of its own, and distilling the packed femto cost it 5.7 validation points. **Round 13 found the cost was a class-prior shift.** The training rows and vertex 7's targets carry fix 22 %, perf 3.8 %; the sheets are 12.5 % a class. Eight class offsets, minus the log of the prior (no validation item read), calibrate the femto and vertex 7 to the sheet they are scored on, and the page says which class mix it is calibrated to.

- **The open cube: 91.1 %** of the frontier's decisions (297 against 326; the bar is 85 %; round 12: 311 on its sheet): passed. The femto alone: 63.2 % (206; a refusal is an unanswered decision when vertex 7 is not loaded).
- **C-PRIOR: FAIL** +7 of the 240 fresh commits (bar +15): round 12's femto with the offsets, nothing retrained, 129 against 122. **C-READ: PASS** — perf 14 and refactor 12 of 30 right (round 12's femto on this sheet: 0 and 6; bar 9).
- **C-DISTILL, the named cause: FAIL** −6 against hard labels (bar −4): 130 against 136. **C-GRID: FAIL** — the grid costs 4 decisions against the same weights unpacked (17,135 against 67,398 bytes).
- **C-TEACHER: PASS** vertex 7 with its offsets 150 against 138 of 240. **C-MIX: FAIL** — balanced 58.4 % class-balanced against 54.5 % as trained; as trained wins overall, 63.7 % against 54.0 %.
- **C-ABS, the seam is sound: PASS** — 0 violations in 46,262 records against an independent reference. **C-SHADOW: FAIL** — the doubt's AUC 0.741 against the softmax's 0.743 / 0.734.
- **The named next cause:** **The femto's gap is discrimination, not calibration, storage or distillation.** (1) Calibrated, every femto of the round lands inside 130 to 138 of the 240 fresh commits (packed 130, unpacked 134, hard labels 136, round 10's own leaf 138) while vertex 7 with its offsets gets 150 and the frontier 166; the femto's fix, chore and feat are right on 9, 6 and 16 of 30 against vertex 7's 16, 11 and 18. The offsets move errors between classes: on this sheet they bought perf (0 → 14) and refactor (6 → 11) and cost fix (19 → 9) and chore (13 → 6), a net +7; pooled over four sets of 240 commits they earn +79 of 960, but the three earlier sets are the ones that found the effect, so they confirm no size: the fresh sheet confirms the direction (+7, p 0.38) and not the sealed +15. The correction stays because it is a zero-parameter rule that has not lost on any of the four sets; its size on repositories nobody has looked at is the fresh sheet's +2.9 points. (2) Distilling from vertex 7 earns nothing once the prior is matched (DIST against HARD: −6 here, −2 pooled over 960, p 0.92), and C6, the claim since round 1 that distilled is at least as good as hard labels, is red by 1.6 points: the next fit uses hard labels. (3) The sedenion topology trails round 10's own leaf at the same recipe, offsets, grid and bytes on all four sets, −32 of 960 pooled (p 0.02): the exact refusal costs about three points of forced accuracy and does not hand over better than entropy does (the open cube is +1 over ENT and 0 over BES). (4) The doubt ranks no better than the answer's own probability once the prior is matched (0.741 against 0.743): it is not a keeper beyond the softmax. The cause for the next round: what the femto reads and how its state separates fix, chore and feat. The next substrate: the views and the readout (a hidden layer or a head per class inside the same 17 KB), judged against R10P pooled over four sets, with hard labels.

Everything is in [`RESULT.md`](RESULT.md) and on the page.

**Run it on your own repository, without a browser (CI):**

```
git log -n 100 --no-merges -p --format="@@@ %an <%ae>%n%s%n%b%n@@@" > git.log
node scripts/cli.mjs --log git.log --brief "<one line about the project>" --config package.json [--use-validator] [--v7 <vertex-7 folder>] [--mix balanced|as-trained]
node scripts/cli.mjs --verify out/receipt.json
```

It writes `build.json` (every decision, who settled it, the doubt of each commit, and the score against your own commit prefixes, overall and class-balanced), `CHANGELOG.md` and `receipt.json`: the femto files' hashes, the class mix and every commit's exact state, which `--verify` (or the page's "Re-run a receipt") recomputes.

The question: can **kilobyte-sized expert models** (femtos), wired as **one cube** (8 parts, 12 deterministic edges, one verify-gate at the centre), complete a small defined build in a single HTML page at a respectable fraction of a frontier model's correctness — at zero marginal cost after a one-time training run — and can the model **prove when it cannot answer**?

The sealed claims, the bars and the real result are on the live page and in [`CLAIMS.md`](CLAIMS.md) / `out/R13.json`. The bars were committed (`SEAL.json`; earlier seals are in `rounds/r1/` … `rounds/r12/`) **before** any round-13 femto was fitted or any frontier answer was read. Misses stay red.

* `src/` — the kernels (mutation-gated with the witness; every mutant killed, nothing excused that is not upstream's own reviewed-equivalent); `src/calib.mjs` — the class-prior shift the page, the command line and the scorer share
* `src/sedenion.mjs` — FMT8, the sedenion femto; `vendor/fifth-number/` — the number kernels, SHA-pinned
* `vendor/` — cube-law, fold12, LIGHT (byte copies, credited below; LIGHT stores the commit femto)
* `tools/` — data mining, the CPU fitting (`fit-r13.mjs`, the recipe in `recipe-r13.mjs`, the arms in `arms-r13.mjs`), the independent reference (`ref8.mjs`)
* `scripts/run.mjs`, `scripts/run-r13.mjs` — recompute every number from the shipped files · `scripts/make-page.mjs` — builds `index.html` · `scripts/gate-r13.mjs` — the mutation gate

```
node --test test/*.test.mjs
node scripts/run.mjs
node scripts/run-r13.mjs
```

Credit: **Thomas Frumkin**'s Konomi architecture — the cube, the 16 of FemtoLLM's hidden dimension, the vertex that is itself a cube, LIGHT; **Gary W. Floyd**'s DSI / NEXUS work and Guided Entropy Principle (Lumiea Systems Research Division, ThunderStruck Service LLC) — the self-correcting +1 that damps toward an honest defer, the centre gate (born provisional, retained only by a non-maker verifier, any finding refuses), entropy as the measurement and the control signal; the rotation and JEPA mechanism of rounds 7–8 is **Balestriero & LeCun**'s (the estate's reading of it, not their method).

Powered by the Konomi architecture, created by Thomas Frumkin.
DSI (Distributed Synthetic Intelligence) and GEP by Gary W. Floyd, Lumiea Systems Research Division — ThunderStruck Service LLC.
