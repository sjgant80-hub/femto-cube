# femto-cube

**Live: https://sjgant80-hub.github.io/femto-cube/** — run the build in your browser tab (no server, no GPU, works offline).

A sealed experiment, now in round 9. Rounds 1–8 are kept in `rounds/`, and all eight missed C1 (71.3 %, 74.4 %, 76.1 %, 76.4 %, 78.0 %, 76.3 %, 77.5 %, 76.5 %).

**Round 9 opens the cube, and C1 clears for the first time: 85.6 % of the frontier's decisions (274 against 320; the bar is 272).** Vertex 7, the hand-off slot of Thomas Frumkin's Konomi design that the cube never loaded, is now a bigger sovereign model on the user's own machine: one roberta-large with two heads, int8 ONNX, run in the browser from [femto-cube-vertex7](https://github.com/sjgant80-hub/femto-cube-vertex7). A central coordinator reads each decision's entropy against its own stream's rolling baseline (the estate's reading of Gary W. Floyd's GEP and BES) and hands the uncertain ones across the face.

- **Vertex 7 loaded:** +47 decisions (p < 0.0001). Routing by entropy beats routing at random, at the same compute, by +19 (p = 0.007).
- **C19 passes:** the femtos settled 60 % of the decisions alone.
- **The femtos alone:** 70.9 %, red.
- **The new femto pieces did not pay**, and their claims stay red: C20 +3 (the online baseline against a validation-fixed threshold), C21 −6 (the files sub-cube), C22 −8 (the diff view).
- **The named next cause:** the commit models do not generalise across repositories. The femto scored 67 % on validation and 37 % on the fresh test.

Everything is in [`RESULT.md`](RESULT.md) and on the page.

The question: can **three kilobyte-sized expert models** (femtos), wired as **one cube** (8 parts, 12 deterministic edges,
one verify-gate at the centre), complete a small defined build in a single HTML page at a respectable fraction of a frontier model's
correctness — at zero marginal cost after a one-time GPU training run?

The sealed claims, the bars and the real result are on the live page and in [`CLAIMS.md`](CLAIMS.md) / `out/RESULT.json`.
The bars were committed (`SEAL.json`; earlier seals are in `rounds/r1/` … `rounds/r8/`) **before** any femto was trained or any frontier answer was read. Misses stay red.

* `src/` — the kernels (mutation-gated with the witness; every mutant killed, nothing excused)
* `vendor/` — cube-law, fold12, LIGHT (byte copies, credited below)
* `tools/` — data mining, the GPU teacher script, the CPU distillation (`fit-all.mjs`)
* `scripts/run.mjs` — recomputes every number from the shipped files · `scripts/make-page.mjs` — builds `index.html`

```
node --test test/*.test.mjs
node scripts/run.mjs
```

Credit: the round-7/8 mechanism is **Balestriero & LeCun** (the estate's reading of it, not their method); the round-8 entropy-surface combine is the estate's reading of **Gary W. Floyd**'s GEP (Lumiea Systems Research Division — ThunderStruck Service, LLC; not an implementation of his work); the cube, LIGHT and the nested cube-in-cube idea behind the round-5 fold (his Konomi hypercube seed) are **Thomas Frumkin**'s Konomi architecture; the round-6 entropy-gated router is the estate's reading of **Gary W. Floyd**'s Guided Entropy Principle (*Laws of Entropy-Time* / NEXUS-DSI; Lumiea Systems Research Division, ThunderStruck Service, LLC) — not an implementation of his work; the centre gate (born provisional, retained only by a
non-maker verifier, any finding refuses) is **Gary W. Floyd**'s DSI / NEXUS work — ThunderStruck Service, LLC.

Powered by the Konomi architecture, created by Thomas Frumkin.
DSI (Distributed Synthetic Intelligence) and GEP by Gary W. Floyd, Lumiea Systems Research Division — ThunderStruck Service LLC.
