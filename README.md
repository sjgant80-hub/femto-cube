# femto-cube

**Live: https://sjgant80-hub.github.io/femto-cube/** — run the build in your browser tab (no server, no GPU, works offline).

A sealed experiment — **round 8 of it is live; rounds 1–7 are kept in `rounds/`**. All eight rounds missed C1 (71.3 %, 74.4 %, 76.1 %, 76.4 %, 78.0 %, 76.3 %, 77.5 %, **76.5 %**). **Round 8** built the *full* design on a *fresh* test: each commit is a record of **independent observations** (subject, files touched, shape, body, author), eight cube vertices are **trained jointly** (JEPA-style) into one shared latent and combined by an **entropy-surface (GEP) rule on the Konomi cube topology** — mechanism: **Balestriero & LeCun**, "Proving and Improving the Platonic Representation Hypothesis with JEPAs" (Brown / NYU / AMI Labs, 2026, [arXiv 2610.39302](https://arxiv.org/abs/2610.39302)); combiner: the estate's reading of **Gary W. Floyd**'s Guided Entropy Principle; topology: **Thomas Frumkin**'s Konomi cube. Result: C1 76.5 % (247 vs the frontier's 323, which reads the same records), **C14 PASS +27 over a plain vote of the same members, C15 FAIL −6 against one femto reading every observation in one bag, C16 FAIL +3 over round 7's rotation-average, C17 FAIL −35 against the teachers**. Every piece was ablated: **independent views are worth +30 decisions (p < 0.0001)**, a latent combine beats an output-lane vote by +24 on good views (round 7's mechanism works once the views are good), and joint training, the alignment predictors, the cube topology and the GEP combine are each within noise. Red stays red; the scaffold lane has no independent second observation, so its structure was selected on validation (the single femto) — all said on the page and in `RESULT.md`.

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

Credit: the round-7/8 mechanism is **Balestriero & LeCun** (the estate's reading of it, not their method); the round-8 entropy-surface combine is the estate's reading of **Gary W. Floyd**'s GEP (Lumiea Systems Research Division — ThunderStruck Service, LLC; not an implementation of his work); the cube, LIGHT and the nested cube-in-cube idea behind the round-5 fold (his Konomi hypercube seed) are **Thomas Frumkin**'s Konomi architecture; the round-6 entropy-gated router is the estate's reading of **Gary W. Floyd**'s Guided Entropy Principle (*Laws of Entropy-Time* / NEXUS-DSI; Lumiea Systems Research Division, ThunderStruck Service, LLC) — not an implementation of his work; the centre gate (born provisional, retained only by a
non-maker verifier, any finding refuses) is **Gary W. Floyd**'s DSI / NEXUS work — ThunderStruck Service, LLC.
