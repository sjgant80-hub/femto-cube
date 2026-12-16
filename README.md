# femto-cube

**Live: https://sjgant80-hub.github.io/femto-cube/** — run the build in your browser tab (no server, no GPU, works offline).

A sealed experiment — **round 7 of it is live; rounds 1–6 are kept in `rounds/`**. Result so far: **all seven rounds missed C1** (71.3 %, 74.4 %, 76.1 %, 76.4 %, 78.0 %, 76.3 %, **77.5 %** of the frontier model's correctness, bar 85 %). **Round 7** tried a mechanism from outside the estate — **Balestriero & LeCun, "Proving and Improving the Platonic Representation Hypothesis with JEPAs"** (Brown / NYU / AMI Labs, 2026, [arXiv 2610.39302](https://arxiv.org/abs/2610.39302)): combine the members by one learned rotation each into a **shared latent**, then decode, instead of voting in the output lane. Same three members as round 6, same test, same teachers, same blind frontier answers. **The rotation-stitch scored 245 of 400; a commit-lane vote of the very same members also scored 245 (C12: +0 against a bar of +12, FAIL); it beat the same shared-latent combine without the rotation by 10 (C13, bar +12, FAIL); it is 7 under a vote of three same-view seeds (C8), 14 under round 4's single femtos (C9) and 35 under the unshrunk teachers (C10).** Red stays red. The test was **not fresh** (round 6's re-used on purpose) and the views are deterministic readings of one string, not independent observations — both said plainly on the page and in `CLAIMS.md`.

The question: can **three kilobyte-sized expert models** (femtos), wired as **one cube** (8 parts, 12 deterministic edges,
one verify-gate at the centre), complete a small defined build in a single HTML page at a respectable fraction of a frontier model's
correctness — at zero marginal cost after a one-time GPU training run?

The sealed claims, the bars and the real result are on the live page and in [`CLAIMS.md`](CLAIMS.md) / `out/RESULT.json`.
The bars were committed (`SEAL.json`; earlier seals are in `rounds/r1/` … `rounds/r5/`) **before** any femto was trained or any frontier answer was read. Misses stay red.

* `src/` — the kernels (mutation-gated with the witness; every mutant killed, nothing excused)
* `vendor/` — cube-law, fold12, LIGHT (byte copies, credited below)
* `tools/` — data mining, the GPU teacher script, the CPU distillation (`fit-all.mjs`)
* `scripts/run.mjs` — recomputes every number from the shipped files · `scripts/make-page.mjs` — builds `index.html`

```
node --test test/*.test.mjs
node scripts/run.mjs
```

Credit: round 7's mechanism is **Balestriero & LeCun** (the estate's small reading of it, not their method); the cube, LIGHT and the nested cube-in-cube idea behind the round-5 fold (his Konomi hypercube seed) are **Thomas Frumkin**'s Konomi architecture; the round-6 entropy-gated router is the estate's reading of **Gary W. Floyd**'s Guided Entropy Principle (*Laws of Entropy-Time* / NEXUS-DSI; Lumiea Systems Research Division, ThunderStruck Service, LLC) — not an implementation of his work; the centre gate (born provisional, retained only by a
non-maker verifier, any finding refuses) is **Gary W. Floyd**'s DSI / NEXUS work — ThunderStruck Service, LLC.
