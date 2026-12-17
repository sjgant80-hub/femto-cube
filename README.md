# femto-cube

**Live: https://sjgant80-hub.github.io/femto-cube/** — run the build in your browser tab (no server, no GPU, works offline).

A sealed experiment, now in round 10. Rounds 1–9 are kept in `rounds/`. Rounds 1–8 missed C1; round 9 cleared it with vertex 7 loaded (85.6 %), and its femtos alone scored 70.9 %.

**Round 10 trains on hundreds of repositories, and the open cube reaches 92.7 % of the frontier's decisions (294 against 317; the bar is 270).** The commit femto and vertex 7 are trained on 500 public repositories (170,216 class-balanced records) instead of 38, and tested on 16 fresh ones.

- **The femtos alone: 79.8 %** (253), up from 70.9 %, still red against 85 %.
- **C23 passes:** 500 repositories beat round 9's 38 by +28 decisions, with the same recipe and teacher.
- **C24 passes:** validation now predicts the fresh test within 2.2 points (48.9 % against 46.7 %). In round 9 the gap was 30 points.
- **C26 passes:** class-balanced records beat the natural class mix by +13.
- **C25 is red** (+2: at equal records, many repositories barely beat 38). **C20 is red** (+0 on the shifted streams).
- **Vertex 7 retrained:** 66.7 % on the fresh commit test, against 50.8 % for round 9's.
- **The named next cause:** the commit femto cannot represent perf (0 of 30) or refactor (2 of 30). Those two classes are 58 of its 128 misses, and more repositories do not move them.

Everything is in [`RESULT.md`](RESULT.md) and on the page.

**Run it on your own repository, without a browser (CI):**

```
git log -n 100 --no-merges -p --format="@@@ %an <%ae>%n%s%n%b%n@@@" > git.log
node scripts/cli.mjs --log git.log --brief "<one line about the project>" --config package.json [--use-validator] [--v7 <vertex-7 folder>]
```

It writes `build.json` (every decision, who settled it, the coordinator's entropy and threshold, and the score against your own commit prefixes) and `CHANGELOG.md`.

The question: can **three kilobyte-sized expert models** (femtos), wired as **one cube** (8 parts, 12 deterministic edges,
one verify-gate at the centre), complete a small defined build in a single HTML page at a respectable fraction of a frontier model's
correctness — at zero marginal cost after a one-time GPU training run?

The sealed claims, the bars and the real result are on the live page and in [`CLAIMS.md`](CLAIMS.md) / `out/RESULT.json`.
The bars were committed (`SEAL.json`; earlier seals are in `rounds/r1/` … `rounds/r9/`) **before** any femto was trained or any frontier answer was read. Misses stay red.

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
