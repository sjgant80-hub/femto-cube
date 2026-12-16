# femto-cube

**Live: https://sjgant80-hub.github.io/femto-cube/** — run the build in your browser tab (no server, no GPU, works offline).

A sealed experiment — **round 5 of it is live; rounds 1–4 are kept in `rounds/`**. Result so far: **all five rounds missed C1** (71.3 %, 74.4 %, 76.1 %, 76.4 %, 78.0 % of the frontier model's correctness, bar 85 %). Round 5 asked whether femtos *composed* by a structure (a product of conditional specialists: the fold) beat a vote and the best single femto, under four new sealed bars (C8–C11): **no** — +5 over a vote (bar +12), +0 over round 4's femtos (bar +12), 31 under the unshrunk teachers. Misses stay red.

The question: can **three kilobyte-sized expert models** (femtos), wired as **one cube** (8 parts, 12 deterministic edges,
one verify-gate at the centre), complete a small defined build in a single HTML page at a respectable fraction of a frontier model's
correctness — at zero marginal cost after a one-time GPU training run?

The sealed claims, the bars and the real result are on the live page and in [`CLAIMS.md`](CLAIMS.md) / `out/RESULT.json`.
The bars were committed (`SEAL.json`; earlier seals are in `rounds/r1/` … `rounds/r4/`) **before** any femto was trained or any frontier answer was read. Misses stay red.

* `src/` — the kernels (mutation-gated with the witness; every mutant killed, nothing excused)
* `vendor/` — cube-law, fold12, LIGHT (byte copies, credited below)
* `tools/` — data mining, the GPU teacher script, the CPU distillation (`fit-all.mjs`)
* `scripts/run.mjs` — recomputes every number from the shipped files · `scripts/make-page.mjs` — builds `index.html`

```
node --test test/*.test.mjs
node scripts/run.mjs
```

Credit: the cube, LIGHT and the nested cube-in-cube idea behind the round-5 fold (his Konomi hypercube seed) are **Thomas Frumkin**'s Konomi architecture; the centre gate (born provisional, retained only by a
non-maker verifier, any finding refuses) is **Gary W. Floyd**'s DSI / NEXUS work — ThunderStruck Service, LLC.
