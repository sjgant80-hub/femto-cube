# femto-cube · SEALED CLAIMS

Written and committed **before any femto was trained, before the GPU was rented, and before one frontier answer was read.**
The bars live in `src/claims.mjs` (pinned by `test/claims.test.mjs`). They are never moved after a run. A miss stays red.

## The claim (one sentence)

> A swarm of **3 femtos** (a few KB each) in **one cube** — 8 vertices, 12 deterministic edges, 1 verify-gate at the centre —
> in **one HTML page, with no server**, completes the **defined build** at **≥ 85 %** of a frontier model's correctness,
> at **zero marginal cost** after the one-time GPU training.

## The defined build (the thing being measured)

`BUILD-SHEET`: 80 small builds. Each build = one brief + one package manifest + three change messages. The cube must decide
**5 things per build** (400 decisions in all):

| decision | count | the lane (a femto) | ground truth |
|---|---|---|---|
| the **commit type** of each of 3 changes | 240 | `commit` — 8 classes | the Conventional-Commit type the real maintainers wrote (prefix stripped), mined from **public** repos; the test repos (vuejs/router, withastro/astro, sveltejs/kit) are held out entirely |
| the **scaffold** the brief needs | 80 | `scaffold` — 8 classes | the label its author intended; the 96 test briefs were hand-written by the frontier model, **independently of** the synthetic generator that made the training pool |
| the **defect** (if any) in the manifest | 80 | `config` — 9 classes | an exact validator (`src/validate.mjs`); manifests are **real public npm packages**, split by package name so no test package appears in training |

From those decisions the deterministic vertices emit the file list, a changelog, the version bump and the manifest verdict.
A decision counts only if the **gate accepted** it **and** it is right. A rejected femto output is **deferred** (it would go to
the open-ended generator slot, vertex 7 — **v0 does not load one**), and a deferred decision scores zero.

The **frontier baseline** answers the same 400 decisions blind (text + label definitions, no labels, no gate), scored by the same scorer.

## The seven claims

| id | claim | bar |
|---|---|---|
| **C1** | the swarm gets ≥ 85 % as many of the 400 decisions right as the frontier model | ratio ≥ 0.85 |
| **C2** | the swarm finishes ≥ 70 % as many **whole builds** exactly right (all 5 decisions + every emitted artifact) as the frontier model | ratio ≥ 0.70 |
| **C3** | what the gate accepts is at least as accurate as the raw femtos, and the config lane accepts **zero** wrong answers | accepted-acc ≥ raw-acc; silent-wrong = 0 |
| **C4** | each femto ≤ 20 KB packed, all three ≤ 48 KB | bytes |
| **C5** | the page makes no network call and the same sheet gives byte-identical output twice (zero marginal cost) | static scan + determinism |
| **C6** | distilling from the GPU teachers beats training on hard labels alone (mean held-out test accuracy over the 3 lanes) | dist ≥ hard |
| **C7** | the vendored cube-law verifier **retains** the cube (witness gate clean = independent verifier); 8 vertices, 12 cube edges; the cube's address folds and unfolds exactly (twelve-faces fold) | state = retained |

Not a claim, only reported: the teachers' own accuracy; per-lane accuracy; coverage of the gate; GPU dollars.

## Rules of the run

* Model choice (recipe, bucket count) is made on **VAL only**. Test accuracy is read once, by `scripts/run.mjs`.
* Only open weights and public / synthetic / hand-written data touch the rented GPU. No private memory, no journal, no secrets.
* The kernels (`src/*.mjs`) are mutation-gated with the witness: every mutant killed, nothing baselined.
* If the swarm misses a bar, the page says so in red and the report says so. That is still a result.

## Credit

Cube shape and LIGHT: **Thomas Frumkin** (Konomi). The centre gate — born provisional, retained only by a verifier that is not the
maker, any finding refuses, deferral is a verdict (DSI / NEXUS): **Gary W. Floyd, ThunderStruck Service, LLC**.
