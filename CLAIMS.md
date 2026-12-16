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

---

## ROUND 2 (cycle 2) — the same claim, the same bars, a fresh test

Round 1 (sealed `dec3bc4`, kept in `rounds/r1/`) **failed C1 at 71.3 %**. Round 2 tries again **without moving a word of the claim or a single bar**:
the claim sentence, the seven claims, the bars and the scorer (`src/claims.mjs`, `scripts/run.mjs`, `scripts/sheet.mjs`) and every kernel (`src/*.mjs`) are
**byte-identical** to round 1 — `SEAL.json` checks that, and refuses to be written otherwise.

What changes (training side only, plus one gate-calibration rule), each chosen from round 1's failure analysis:

1. **Better teachers.** Commit and scaffold teachers are `roberta-large` (355 M open weights, trained once on a rented GPU, public + synthetic data only); config stays `roberta-base` (its femto already matches the exact validator).
2. **Scaffold training data that is not templates.** Round 1's scaffold training set was template-generated; its validation set was the same generator, so it scored 99.8 % while the frontier-written test scored 74 %. Round 2's train / pool / val briefs are written by an open-weight instruct model on the rented GPU, with the label known by construction. **VAL uses styles and subject areas TRAIN never sees**, so it can still tell a model that generalises from one that memorised.
3. **The gate's confidence floor** (`tools/fit-all.mjs`, `calibrateTau`): a deferral scores zero in v0 (vertex 7 is not loaded), so a floor can never raise the number of right decisions. Round 1 set it where the rejected set was ≤ 35 % right on VAL; round 2 sets it only where the rejected set is ≤ 10 % right. Chosen on VAL only. The gate kernel is unchanged.

**Fresh test — nothing from round 1's test is reused:**

| lane | round-2 test |
|---|---|
| commit | 240 subjects (30 per class) from 5 public repos that appear nowhere in round 1: vitest-dev/vitest, sveltejs/svelte, TanStack/query, facebook/docusaurus, remix-run/remix |
| scaffold | 96 new briefs (12 per class) written by the frontier model in a fresh session, independent of any training generator |
| config | 126 manifests from 665 public npm packages that appear nowhere in round 1 |

The **frontier baseline is re-run blind on the fresh 400 decisions** (new answers; round 1's are not reused).

**Disclosure.** Round 2 is designed knowing why round 1 failed (its post-hoc diagnostics). The fresh test items are what stop that knowledge from being tuned to the answers; the *design* is informed, the *score* is not. If C1 clears, it clears on items nobody had seen when the recipe was fixed. If it does not, it stays red and round 1 stays red in the record. Both rounds are published.

The rules of the run are unchanged: model choice on VAL only, test read once by `scripts/run.mjs`, only open weights and public / synthetic / hand-written data on the rented GPU, kernels mutation-gated with nothing excused.

---

## ROUND 3 (cycle 3) — the natural description pool

Rounds 1 and 2 are kept (`rounds/r1/`, `rounds/r2/`) and both missed C1 (71.3 %, 74.4 %). Round 3 changes **no word of the claim and no bar**; the scorer and every kernel are again **byte-identical** (`SEAL.json` refuses to be written otherwise) and the gate-floor rule is round 2's.

**Pre-registered expectation.** Round 2's post-hoc diagnostic said the three GPU teachers answering directly (no size limit) would score about 86.6 % — barely over the bar — and that the scaffold femto lost 21 decisions to its teacher while the commit femto lost 27. Round 3 attacks the scaffold gap and adds commit data; it does **not** make the commit femto bigger or load vertex 7. So a pass is not likely; whatever the number is, it is reported, and a miss stays red.

What changes (training side only):

1. **A natural pool for the scaffold femto.** Round 2's pool was written by the same model as its training briefs, so distillation added no new wording. Round 3's pool is **real descriptions of real projects**: PyPI summaries, npm descriptions and GitHub repository descriptions (`tools/fetch-natural.mjs`), plus round 2's briefs. The GPU teacher labels each one; each item remembers its ecosystem (PyPI → only the python classes, npm → only the node classes, GitHub topic → that topic's classes), and the teacher's answer is restricted to what that ecosystem can be. The femto learns the teacher's behaviour on natural text. No weak label is ever used as a training target.
2. **A natural validation set.** Model choice is on VAL only; VAL is now round 2's held-out-style briefs **plus** 12 % of the natural descriptions held out of the pool, weakly labelled by their source (PyPI classifier, npm `bin` / keywords, GitHub topic). Noisy, but it is real text no recipe has seen.
3. **More commit data.** The five repos that were round 2's commit test (vitest, svelte, TanStack/query, docusaurus, remix) join the commit training set. The teachers are retrained (same recipe as round 2).

**Fresh test — again nothing from rounds 1–2 is reused:** commit = 240 subjects (30 per class, round-robin over repos) from 8 public repos that appear nowhere before: denoland/deno, unjs/nitro, unocss/unocss, vueuse/vueuse, trpc/trpc, vuejs/pinia, TanStack/router, prisma/prisma; scaffold = 96 new briefs written by the frontier model in a fresh session; config = fresh public npm packages in none of the earlier rounds. The frontier baseline is re-run blind on the fresh 400 decisions.

Disclosure as in round 2: the design is informed by round 2's failure analysis; the fresh items are what keep the score honest.

## ROUND 4 (cycle 4) — change the femto itself

Rounds 1–3 are kept (`rounds/r1/`, `rounds/r2/`, `rounds/r3/`) and all missed C1 (71.3 %, 74.4 %, 76.1 %). Round 3's post-hoc diagnostic said the three GPU teachers answering directly (no size limit, no gate) would score about 86.8 % — the bar's own ceiling — while the three-kilobyte femtos sit about 10 points under their teachers every round, whatever the data. So round 4 changes **the femto**, nothing else on the model side. Round 4 changes **no word of the claim and no bar**. The scorer (`scripts/run.mjs`, `scripts/sheet.mjs`, `scripts/frontier-items.mjs`) and the verifiers (`src/claims.mjs`, `gate.mjs`, `router.mjs`, `emit.mjs`, `build.mjs`, `validate.mjs`) are **byte-identical** to round 1 (`SEAL.json` refuses to be written otherwise). The C4 size bars (20,000 bytes each, 48,000 total) are unchanged.

What changes — two kernels, each with its own mutation gate (fresh run, no survivors, nothing baselined):

1. **`src/femto.mjs` — a hidden layer.** A second packed format, FMT2: the same hashed buckets feed **H ReLU units**, then a softmax over the labels; int8 at rest, one scale per layer. A flat femto can only add its features up; a hidden layer lets two features act together. `pack` / `unpack` / `predict` dispatch on the model, so the flat format still loads and `build.mjs` and the page need no change. The shipped femto is always a hidden-layer femto; the flat femto is fitted too, only as the like-for-like comparison in the report.
2. **`src/featurize.mjs` — character grams.** `textFeatures` adds the character 3- and 4-grams of every word longer than three letters (`^word$`). A misspelt, inflected or compound word then shares features with its relatives. The config lane's featurizer is untouched.

**Grid (fixed here, before any fit):** every hidden candidate holds at most 15,360 weights, so each femto is about 15.5 KB and the three together stay under 48 KB: D×H ∈ {256×60, 512×30, 1024×15, 2048×7} (config: the first three), two recipes (hard / distill) — as before, model choice is on VAL only.

**Dev-set disclosure.** Before this seal, on VAL only (no test item existed or was read): the hidden layer alone gave no gain at equal bytes (scaffold 70.0 vs 68.9 %, commit 51.4 vs 51.5 %); character grams added about 1.6 points on the flat scaffold femto and 2.5 with the hidden layer; 4-bit weights (twice the buckets at equal bytes) were worse (65 %) and were dropped. The hidden-layer learning rate was picked on VAL from {0.04, 0.08, 0.16}.

**Pre-registered expectation.** The val gains are a few points, against a ~10-point gap to the teachers. A pass is **not** likely; whatever the number is, it is reported, and a miss stays red. Vertex 7 (the open-ended generator slot) stays unloaded: deferrals still score zero.

**Data.** Train, val, pool and the GPU-teacher recipe are round 3's, unchanged — so the femto is the only thing that moved. **The test is fresh again:** commit = 240 subjects (30 per class, round-robin over repos) from 8 public repos that appear nowhere before (honojs/hono, biomejs/biome, rolldown/rolldown, oxc-project/oxc, nuxt/ui, vuejs/vitepress, unjs/h3, TanStack/table); scaffold = 96 briefs written by the frontier model in a separate session; config = fresh public npm packages in none of the earlier rounds. The frontier baseline is re-run blind on the fresh 400 decisions. The GPU teachers are re-run (same recipe, same data) so the report can say how a teacher does on this fresh test; they are not the product.

## ROUND 5 (cycle 5) — fold the femtos through each other, do not average them

Rounds 1–4 are kept (`rounds/r1/` … `rounds/r4/`) and all missed C1 (71.3 %, 74.4 %, 76.1 %, 76.4 %). Round 4 changed the femto itself and the diagnosis stood: the three GPU teachers answering directly would score only 85.9 % of the frontier — the bar's own ceiling — and a committee that averages its members cannot exceed its members. Round 5 asks the structural question: **can femtos composed by a structure — each answering only the part of the decision it owns, the product of their answers being the label — beat what the same bytes buy as one femto, and beat a vote?** Round 5 changes **no word of C1–C7 and no C1–C7 bar**. The scorer (`scripts/run.mjs`, `scripts/sheet.mjs`, `scripts/frontier-items.mjs`), the verifiers (`src/claims.mjs`, `gate.mjs`, `router.mjs`, `emit.mjs`, `build.mjs`, `validate.mjs`) and the featurizer are **byte-identical** (to round 1; the featurizer to round 4); `SEAL.json` refuses to be written otherwise. C4 (20,000 bytes each, 48,000 total) is unchanged and binds the composed swarm too.

**The mechanism: nesting / conditioning ("cube in cube").** One new kernel piece, `src/femto.mjs` FMT3: a *fold* of small femtos that all read the same hashed buckets. Each label is a list of 1–4 factors (member, class); its score is the **product** of those members' probabilities, normalised over the labels. Two nested decompositions are tried:
1. **scaffold = stack × shape.** One femto answers *python / node / react / static*, another answers *cli / lib / api*; "python-cli" is the product of "python" and "cli". Every python brief teaches the shape femto about shapes, every cli brief teaches the stack femto about stacks — the pooling a single 8-way femto cannot do.
2. **commit = group → type.** One femto answers *code-changing (feat, fix, perf, refactor) vs maintenance (docs, test, chore, ci-build)*, a specialist per group answers the type inside its group.
The config lane is already decided by an exact validator; it has no fold. A **vote** mode (the mean of the members' answers) exists in the same kernel — it is the baseline, the thing a fold must beat. Why this and not another: the fold is structural (a member's answer is used only for the part of the label it owns), it needs no new training data and no GPU for the combiner, and it is exactly what a vote cannot do. Mechanisms not tried here and named for later: specialisation by input region, disagreement-mining.

**What ships.** Per lane, chosen on VAL only (as always), among candidates of at most 16,000 bytes (so three lanes stay under 48,000): the round-4 monolith grid {1024×15, 2048×7 (config 512×30, 1024×15)} × {hard, distill}, and the folds (scaffold D×H ∈ {1024×4, 1024×6, 2048×3} per member; commit {1024×4, 1024×5, 2048×2}). A lane ships whichever wins on VAL — so a lane may well ship a plain femto, and the report says which.

**NEW SEALED BARS (src/claims-fold.mjs), measured on the same 400 fresh sealed decisions with the same build path and scorer:**
- **C8** — the folded swarm gets at least **12** more decisions right than the **vote baseline** (three seeds of one hidden-layer femto per lane, probabilities averaged, ~equal bytes).
- **C9** — at least **12** more than the **best single-femto swarm** (round 4's three shipped femtos, unchanged).
- **C10** — **more** than the unshrunk GPU teachers answering directly (the ceiling of 85.9 % in round 4). A tie is red.
- **C11** — fairness: the folded swarm uses no more bytes than round 4's swarm (44,384), and the vote baseline has 90 %–115 % of the folded swarm's bytes.
12 decisions is 3 % of the 400: smaller differences are noise-sized. If the fold only matches its members it is still voting: those claims stay RED, and the report says so. Super-additivity is **not** assumed anywhere in this file.

**Pre-registered expectation, from validation-only development before this seal (no test item existed):** the scaffold product-fold scored 72.7 % on VAL against 72.0 % for the monolith (at 12.4 KB against 14.4 KB); the commit tree scored 51.6 % against 53.8 % (worse); averaging or multiplying the monolith with the fold gave 71.8–72.0 %. At equal bytes, composition is close to a wash on VAL. **A pass of C8 / C9 is not likely and C10 is very unlikely**; whatever the numbers are, they are reported and a miss stays red.

**Data.** Train, val, pool and the teacher recipe are round 3's and round 4's, unchanged. **The test is fresh again**: commit = 240 subjects (30 per class, round-robin over repos) from 8 public repos in no earlier round (TanStack/form, antfu-collective/ni, nuxt/cli, sveltejs/cli, vitejs/vite-plugin-react, vuejs/devtools, vuejs/language-tools, withastro/starlight); scaffold = 96 briefs written by the frontier model in a separate session; config = fresh public npm packages in none of the earlier rounds. The frontier baseline is re-run blind. The GPU teachers are re-run (same recipe, same data) only so their ceiling can be measured on the fresh test; the femtos are fitted on the laptop CPU.

## ROUND 6 (cycle 6) — members that read DIFFERENT views, routed by an entropy surface

Rounds 1–5 are kept (`rounds/r1/` … `rounds/r5/`); all missed C1 (71.3 %, 74.4 %, 76.1 %, 76.4 %, 78.0 %) and round 5's fold bars C8–C10 (+5 over a vote, +0 over round 4's femtos, 31 under the unshrunk teachers). Round 5's finding: when every member reads the **same bag of hashed words**, composing them — by vote or by a product of conditional specialists — adds no information; the whole is the size of its best part. Round 6 acts on that finding with two changes, and **only those**: (1) the members read **different views** of the text, so that rearranging them can add information a bag of words does not hold; (2) they are combined by an **entropy-gated router**, not by an average or a vote. **No bar moves**: C1–C7 are `src/claims.mjs` byte-identical to round 1, and C8–C11 are `src/claims-fold.mjs` and `scripts/run-fold.mjs` byte-identical to round 5 (`SEAL.json` refuses to be written otherwise). The same four fold bars: beat a vote at equal bytes and round 4's single-femto swarm by at least 12 of the 400 decisions each (C8, C9), beat the unshrunk GPU teachers (C10), fair bytes (C11).

**The members' views** (`src/featurize.mjs`, three new featurizers, gated): *order* (the first three words with their position, the last two counted from the end, positional bigrams, every word trigram and skip-trigram, the length), *characters only* (the 3/4-grams of long words, no whole words), *surface* (a capital first letter, a digit, a bracket, the length in steps, how much punctuation, the last two letters of each word). Commit reads words / order / surface; scaffold reads words / order / characters. Each member is a hidden-layer femto of D = 1024 buckets × H = 4 units (about 4.2 KB), so a routed lane is about 12.5 KB; with the config femto (15.5 KB) the swarm is about 40.5 KB — under C4's 48,000 and under round 4's 44,384, which C11 requires.

**The router** (`src/femto.mjs`, FMT4, gated). It reads the **entropy surface** over its members: one normalised entropy per member (0 = certain, 1 = no idea). While the surface is flat — the members' entropies differ by less than the coasting threshold (0.15, stored in the model file as data) — it **coasts**: the most certain member answers alone and nothing is combined. When the gradient steepens it acts: a log-linear pool in which each member counts by (1 − entropy)². No parameter of the router is tuned on anything; they are fixed here. This is the estate's reading of the principle in **Gary W. Floyd**'s Guided Entropy Principle ("Laws of Entropy-Time" and the NEXUS / DSI work — Lumiea Systems Research Division, ThunderStruck Service LLC): intelligence lives in the surface over the members rather than in the members, and the centre acts only on a steepening gradient and otherwise coasts. It is **not an implementation of his work**; his equations are not used, and nothing here is derived from the private geometry the estate also keeps (that stays a lens, never inserted as physics). The cube — eight parts, twelve wires, one resolving centre — is **Thomas Frumkin**'s Konomi architecture; the router is the centre acting through the gate's wires.

**What ships.** Commit and scaffold ship the router. Config ships the single femto of rounds 4 and 5 (its lane is decided by an exact validator). The vote baseline is three seeds of the plain words femto at the same size (about 12.5 KB a lane for commit and scaffold; for config three seeds at D = 1024, H = 5, about 15.6 KB). `build.mjs` changes in two lines: `classify` hands the text to the model (a router reads it through its own views) and a model that cannot answer yields no answer instead of an error.

**What round 6 does not do, and why.** *Folding across the three lanes* is not tested: on this sheet the brief, the config and the three commit messages of a build are independent test items, so no answer in one lane constrains another — a cross-lane fold would have nothing to read. *A meaning view* (LIGHT / WordNet) is not tested: the table is far larger than a femto.

**Pre-registered expectation, from validation-only development before this seal** (no test item existed): at about equal bytes, three members reading *different* views pooled by the entropy rule scored **71.0 %** on the scaffold validation set against **71.8 %** for three seeds of the same view averaged, and **45.6 %** against **46.9 %** on commit validation; the order view alone is weak (37.8 % scaffold, 32.3 % commit); and a single full-size femto scored 72.0 % / 53.8 %. Different views did not add validation accuracy at this size, and small members lose capacity. **A pass of C8 or C9 is not likely and C10 is very unlikely.** Whatever the numbers are they are reported, a miss stays red, and no bar is moved.

**Data.** Train, val, pool and the teacher recipe are rounds 3–5's, unchanged. **The test is fresh again**: commit = 240 subjects (30 per class, round-robin over repos) from 8 public repos in no earlier round (shikijs/shiki, nuxt/content, nuxt/image, nuxt/devtools, unjs/unbuild, antfu/eslint-config, TanStack/virtual, sveltejs/language-tools); scaffold = 96 briefs written by the frontier model in a separate session; config = fresh public npm packages in none of the earlier rounds. The frontier baseline is re-run blind. The GPU teachers are re-run (same recipe) only to measure their ceiling on the fresh test; the femtos are fitted on the laptop CPU.
