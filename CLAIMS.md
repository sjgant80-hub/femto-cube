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

---

## ROUND 7 (cycle 7) — combine the members in a SHARED LATENT, not in the output lane (a mechanism from outside the estate)

Rounds 1–6 are kept (`rounds/r1/` … `rounds/r6/`); all missed C1 (71.3 %, 74.4 %, 76.1 %, 76.4 %, 78.0 %, 76.3 %) and rounds 5 and 6 missed the fold bars C8–C10: composing femtos by a product (round 5) or by an entropy-gated router over different views (round 6) ended at or below the best single femto at equal bytes. Both composed in the **output lane** — they combined the members' *answers*.

**The mechanism, and whose it is.** Round 7 is the first round whose idea does not come from inside the estate. **Randall Balestriero and Yann LeCun, "Proving and Improving the Platonic Representation Hypothesis with JEPAs" (Brown University / NYU / AMI Labs, 2026)** show that models trained *separately* converge to the *same* representation **up to a single rotation**, provided they are fed **good views** (two genuine observations of the same scene — not corruptions or masks of one); that such models therefore combine by a **learned rotation into a shared latent**, not by a vote or a concatenation in the output lane; and that good views are about 42 times more sample-efficient than bad views (next-token prediction, corruptions). That is their result, in their setting, with their proof. **This round is a small, honest test of the estate's reading of it** on three kilobyte models; it does not reproduce their experiments and a miss here does not bear on their theorem. (The estate's own geometry vocabulary is a lens for thinking about this, never a derivation of their result, and nothing in it is claimed here.)

**The hypothesis.** The composition has failed because the femtos are combined in the wrong space. Test, under the same sealed protocol and at equal bytes against the best single femto: (a) feed each member a view of the same input; (b) learn **one orthogonal map per member** aligning its latent into a shared latent; (c) combine **in** that shared latent, then decode — instead of voting in the output lane.

**What ships (`src/femto.mjs`, FMT5, gated 295/295, nothing baselined).** Per lane (commit, scaffold) a stitch of the **same three members as round 6**, byte for byte (`rounds/r6/out/femtos/`: hidden-layer femtos, D = 1024 × H = 4, reading words / order / surface for commit and words / order / characters for scaffold). A member's **latent** is its hidden *pre-activation* vector (4 numbers, before the ReLU). For each member one **orthogonal** 4 × 4 map (stored as float32; the loader refuses any map that is not orthogonal within 2⁻¹⁰) carries its latent into the shared space; the **shared latent is the mean of the carried latents**; one **shared decoder head** (an int8 softmax over the 4 shared units, after a ReLU) reads it. The members' own heads are not used. Config ships the single femto of rounds 4–6, unchanged. Nothing about the shipped structure is chosen after seeing a result.

**How the maps are learned (`tools/fit-stitch.mjs`).** *Generalised orthogonal Procrustes* over the unlabeled round-3 train + pool texts (62,171 + 30,000 commit; 5,428 + 14,496 scaffold): all members' latents of the *same* text are pulled toward their common mean, 30 iterations from the identity, no labels used. The decoder head is then fitted on the **same distillation targets** round 6's members were fitted on (Adagrad, 30 epochs, rate 0.1 — fixed here, chosen on nothing). The members are **not retrained**.

**Controls — same members, same views, same bytes, same scorer (`out/stitch-controls/`, scored by `scripts/run-stitch.mjs`).** *voteViews*: FMT5 mode 1 — the three members' **own answers averaged in the output lane** (the "commit-lane vote" of this exact set of members). *identity*: the same shared-latent combine and decoder training with the **identity map** instead of the learned rotation (does the rotation matter?). *seeds* (diagnostic only): the stitch of round 6's vote members — three seeds of the plain-words femto, all reading the **same** view (do separately trained members of one view align up to a rotation, as the paper says?). And, from earlier rounds, the round-6 entropy router, the round-6 vote of three seeds, round 4's single femtos and the unshrunk teachers.

**The sealed bars.** C1–C7 are `src/claims.mjs`, **byte-identical to round 1**; C8–C11 are `src/claims-fold.mjs` and `scripts/run-fold.mjs`, **byte-identical to round 5**, run unchanged (the composed swarm is the stitch; the vote baseline is round 6's vote of three plain-words seeds at about equal bytes; "single" is round 4's three femtos; the ceiling is the unshrunk teachers). **Two new bars, `src/claims-stitch.mjs` (gated 17/17), the same 12-decision margin as C8/C9:**

| id | claim | bar |
|---|---|---|
| **C12** | the stitch gets ≥ 12 more of the 400 decisions right than the **commit-lane vote of the same members** (same views, same bytes ±10–15 %) | ≥ +12 |
| **C13** | the stitch gets ≥ 12 more right than the **identity-map** shared latent (same members, same decoder training) — the learned rotation is what helps | ≥ +12 |

C9 is the "beats the best single femto at equal bytes" bar (round 4's femtos), C8 the "beats a vote at equal bytes" bar, C1 the 85 % bar. Misses stay red.

**The test is NOT fresh — said plainly.** Every earlier round drew a fresh test. Round 7 **deliberately re-uses round 6's test sets, teacher logits and blind frontier answers, byte for byte** (`SEAL.json` checks every hash against round 6's seal). Reason: round 7 changes *one thing* — where the same members are combined — and keeping the members, the data, the test, the teachers and the blind frontier baseline fixed makes any difference attributable to the combine alone; it also makes C1 directly comparable with round 6's 76.3 % (the frontier model's 316 of 400 is the same 316), with no new frontier or GPU spend (sovereign-first). The price: this design was drawn **after round 6's numbers on these very items were known** (the members' per-lane accuracy on them, the router's loss to the vote). The stitch is fitted on train + pool only and nothing in it was tuned on any test item, but a clean pass would **not** be a clean result: it would need replication on fresh items before it counted. A red here needs no such caveat.

**What a "good view" is here — an honest limit.** The paper's good views are *two independent observations of the same scene*. The femto-cube can only offer **deterministic functions of one string** (its words, its word order, its characters, its surface form): genuine, uncorrupted readings of the same item, not masks — but not independent observations (a commit's diff, a second paraphrase of a brief would be). So this round tests *the combine* under the best views the sealed, offline, kilobyte design allows; it cannot test the paper's claim for truly independent views, and it says so.

**Pre-registered expectation, from validation-only development before this seal** (no test item was read for round 7): VAL accuracy, commit / scaffold — the stitch **45.4 % / 69.9 %**; the same members voted in the output lane **44.7 % / 71.3 %**; the identity-map shared latent **41.2 % / 69.2 %**; round 6's router 42.9 % / 71.1 %; round 6's vote of three same-view seeds 47.2 % / 71.7 %; one full-size femto 53.8 % / 72.1 %. The learned rotation beats the identity map on validation (+4.3 / +0.7 points) and the unshared energy of the three views' latents falls from 31 % to 21 % (commit) and from 34 % to 27 % (scaffold) after the rotation; but the stitch **does not beat a vote of its own members**, and a stitch of three same-view seeds is worse than their vote (44.1 % / 66.4 % against 47.2 % / 71.7 %) although those seeds' latents align almost perfectly (6 % unshared on commit). **Expected: C12, C13, C8, C9 fail and C1 stays red. This is written down before the run.**

**Disclosure of the development done before the seal** (all on validation, none on test): the first prototype (a scratch script) used the same recipe now in `tools/fit-stitch.mjs`; variants tried on validation only were the ReLU or no ReLU after the mean (no difference) and the identity map; nothing was tuned afterwards.

**Data, GPU.** Nothing new: train / val / pool, the teacher logits (including the round-6 test logits for the C10 ceiling) and `out/frontier.json` are round 6's, unchanged. No GPU was rented.

---

## ROUND 8 (cycle 8) — the FULL mechanism: independent views, joint training, an entropy-surface combine, the cube as the real topology

Rounds 1–7 are kept (`rounds/r1/` … `rounds/r7/`); all missed C1 (71.3 %, 74.4 %, 76.1 %, 76.4 %, 78.0 %, 76.3 %, 77.5 %). Round 7 tested one piece of the Balestriero & LeCun mechanism — carry separately trained members into a shared latent by one rotation each and combine there — and found the combine tied a plain vote of the same members (245 vs 245). It named its own cause: **the views were not good views**. Its members read four deterministic functions of *one string*; the paper's result needs two *independent* observations of the same thing. Round 7 also re-used round 6's test and combined, rather than trained, the members. **Round 8 fixes the named cause and applies the whole design, with a fresh test.** (Standing rule from the estate, written down by the master window: no sub-par builds — attempt the full mechanism; every round changes the substrate, not only the combine; a frozen comparable test is a secondary check, never the design; say exactly what was shrunk and why.)

**Credit, in full.** The mechanism: **Randall Balestriero and Yann LeCun, "Proving and Improving the Platonic Representation Hypothesis with JEPAs"** (Brown University / NYU / AMI Labs, 2026, arXiv 2610.39302) — models trained *separately* on **good views** (two independent observations of the same state of the world, not corruptions of one observation) converge to the same representation up to one rotation; they combine by a rotation into a shared latent, not by a vote in the output lane; good views are about 42× more sample-efficient than bad ones. The combiner: **Gary W. Floyd, Lumiea Systems Research Division — ThunderStruck Service, LLC**, Guided Entropy Principle (*Laws of Entropy-Time*; NEXUS / DSI): act on a steepening entropy gradient, otherwise coast (the estate's reading, not an implementation of his work, and his equations are not used). The topology: **Thomas Frumkin**'s Konomi cube — eight vertex nodes, a central coordinator, neighbours across edges. All three are the estate's *readings* of their work, on kilobyte models; a miss here says nothing against any of them. (The estate's private geometry vocabulary is a lens, never a derivation of anyone's result, and it is not claimed.)

**The four changes, each isolated by an ablation (not a bar — a measurement):**
1. **GOOD VIEWS (the named cause).** A commit is not only a subject line. A *record* now holds five observations of one commit, each from a different source: the **subject** text, the **files it touched** (status + paths: a different representation), the **shape** of the change (how many files, which kinds, which share: structure), the **body** (a different segment of the message) and the **author** (bot or human: metadata). Mined from the public git history of 46 repositories (`tools/mine-r8.mjs`); any Conventional-Commit prefix inside a squash-merge body is stripped, because that prefix *is* the label. The 8 vertices of the cube read these five plus three more readings of the subject (characters, order, surface), placed so that 10 of the 12 edges join two *different* observations. **Measured, not assumed:** `scripts/run-cube.mjs` reports, on the fresh test, the share of the nodes' latent energy that is *not* common after the best orthogonal maps and the mean correlation of the carried latents across the cube's edges — for the cube's nodes, for the same nodes trained separately, and for a control cube whose 8 vertices all read the *same string* (the bad-views control).
2. **JOINT TRAINING, JEPA-style (`tools/cube-lib.mjs`).** The 8 nodes are trained **together** into one shared latent: the one shared head decodes the *mean* latent and *every node's latent alone* (so each view must land in the head's space on its own — "one space by construction"), and along each cube edge a small predictor must predict the neighbour's latent from this node's, against a stop-gradient target (latent prediction, as in a JEPA). Latent size 8 (round 7: 4). The distillation targets are the same recipe as every round (GPU teacher logits, α = 0.5).
3. **GEP COMBINER (`src/femto.mjs` FMT6, mode 1).** Each node's latent is decoded alone; its entropy is its place on the surface; the gradient at a node is how far its entropy sits from its neighbours'. While the steepest gradient stays under the coasting threshold the centre **coasts** on the plain mean; when it steepens it **intervenes** with weights softmax(−β·entropy − γ·gradient). β = 4, γ = 2, coast = 0.05 are data in the file. Not a flat average.
4. **THE CUBE, for real (FMT6, topo 1).** Eight vertex nodes; the gradient is read across the cube's **edges** (each vertex against its 3 neighbours, v⊕1, v⊕2, v⊕4); the alignment predictors live **only on the 12 edges**; the centre combines. The ablation is an all-pairs topology with the same nodes and recipe.

**What ships.** The **commit** lane ships **FULL** = joint training with the JEPA predictors on the cube edges + the GEP combine on the cube topology (one FMT6 file, ≤ 20 KB): imposed, never selected. The **scaffold** lane has no independent second observation (see below), so the cube's central claim cannot be applied to it; its structure is **selected on validation by a rule fixed here**: the arm with the highest validation accuracy among the arms that read the brief (S0, A2, A3, J0, J1, J2, J4, J5, FULL; a tie goes to the first listed). Config ships the single femto of rounds 4–7, unchanged. **Every arm's swarm differs from the shipped swarm in the commit lane only** — the scaffold and config lanes are the shipped ones in every comparison, so C14–C16 and every ablation are statements about the commit lane's 240 decisions; the scaffold lane's own arms are reported separately from the fit report. **Nothing about the shipped structure is chosen after seeing a result.**

**What was SHRUNK, said exactly.** (1) **The scaffold lane has no independent second observation.** A project brief is one hand-written text; the natural descriptions the scaffold femto trains on have no second observation the test briefs could share. So the scaffold arms' 8 vertices read the four text views of the one brief, twice; they get joint training, GEP and the cube topology, but **not** good views, and the scaffold lane ships whichever arm validation prefers (possibly the single femto). The good-views result is therefore a result about the *commit* lane (240 of the 400 decisions), and the page says so. (2) **The commit lane's "unshrunk teacher" reads the same record** (subject + files + body + author) so that C17 compares like with like; it is retrained on the GPU. (3) **The independent observations are the ones a commit really has** — not a second paraphrase or a diff (the diff needs file contents, which the blobless clones do not carry). (4) **8 nodes only**, because the cube has 8 vertices; no recursion (a cube whose vertices are themselves cubes — the rest of Thomas Frumkin's design — is not tested).

**The arms (all fitted on the same data and the same targets, scored through the same build path; `tools/fit-cube.mjs`, `scripts/run-cube.mjs`).** **S0** a single femto reading the subject alone and **S1** a single femto reading every observation in one bag, both at the cube's bytes — *the best single femto at equal bytes*. **A2** the same 8 nodes trained *separately*, each with its own head, answers averaged in the output lane — *the plain vote of the same members*. **A3** the same separately trained nodes, one orthogonal map each by Procrustes, mean in the latent — *round 7's rotation-average, on the new views*. **J0** joint training, plain mean; **J1** + JEPA predictors on all pairs; **J2** + JEPA predictors on the cube edges; **FULL** = J2's weights + GEP on the cube topology; **J4** = J1's weights + GEP on all pairs; **J5** = J0's weights + GEP on all pairs; **B0 / BFULL** = J0 / FULL with the *same-string* views (the bad-views control). Round 7's shipped files (**r7**) are scored on the fresh test too. Each piece's worth is a difference between two arms that differ in that piece only: *good views* = FULL − BFULL; *joint JEPA-style training* = FULL − A3 (and J0 − A2); *the alignment* = J2 − J0; *the cube* = FULL − J4; *the GEP combine* = FULL − J2.

**The sealed bars.** C1–C7: `src/claims.mjs`, **byte-identical to round 1**, run unchanged by `scripts/run.mjs`. C8–C13 (rounds 5–7) compared swarms of text-only members on earlier substrates; those baselines no longer exist on a new substrate, so **they are retired for this round, not passed or failed** — their successors, with the same 12-decision margin, are new (`src/claims-cube.mjs`, gated):

| id | claim | bar |
|---|---|---|
| **C14** | FULL gets ≥ 12 more of the 400 decisions right than the **plain vote of the same members** (A2) | ≥ +12 |
| **C15** | FULL gets ≥ 12 more right than the **best single-femto swarm at equal bytes** (the better of S0 / S1 on the test — the more demanding choice) | ≥ +12 |
| **C16** | FULL gets ≥ 12 more right than **round 7's rotation-average** of the same members (A3) | ≥ +12 |
| **C17** | FULL beats the **unshrunk GPU teachers** answering directly (given the same records) | ≥ +1 |
| **C18** | fairness: FULL ≤ 48,000 B and every baseline has 90–115 % of its bytes | bytes |

C1 is the 85 % bar against a **frontier baseline that reads the same records** (blind, three lane agents, `scripts/frontier-items-r8.mjs`) — a frontier model that saw only the subject would be an unfair denominator for a swarm that reads the files. Misses stay red.

**The test is FRESH, everywhere — nothing from rounds 1–7's tests is reused.** Commit: 240 records (30 per class, round-robin over repos) from **8 public repositories in no earlier round** (vuetifyjs/vuetify, element-plus/element-plus, nrwl/nx, typeorm/typeorm, swc-project/swc, web-infra-dev/rspack, supabase/supabase-js, strapi/strapi), none of whose subjects appears in training. Scaffold: 96 briefs written by the frontier model for this round (`data/raw/scaffold-test-r8.json`), checked against every earlier training and test text. Config: 126 manifests from public npm packages in no earlier round. Train / val / pool for the commit lane are **rebuilt** from the local blobless clones of the rounds 2–6 repositories (70,000 train, 2,000 validation from five held-out repositories, 31,688 teacher-labelled pool); scaffold and config train / val / pool are rounds 3–7's. The frontier baseline and the GPU teachers are run **after the seal**, blind.

**Pre-registered expectation, from validation-only development before this seal** (hard labels, 20,000 training rows, commit lane; no test item exists for any of it): a single femto reading the subject alone scores **57.6 %** on validation, one reading every observation in one bag **66.2 %** — the independent observations are worth ≈ **+8.6 points to a single femto**. The cube trained jointly on those views scores **67.6 %** (shared head on the mean, per-view decode weight 0.5); with the same recipe on *same-string* views it scores **56.2 %** — good views are worth ≈ **+11 points** to the cube. **Equality alignment of latents hurts** (MSE between nodes on the cube edges at weight 0.01 / 0.03 / 0.1: 66.95 / 64.9 / 61.25 %; on all pairs at 0.01 / 0.1: 65.3 / 58.4 %): independent views *should* differ, and forcing them equal throws away what makes them independent — which is why alignment here is a *predictor* (JEPA-style), not an equality; the predictor on the cube edges at weight 0.03 / 0.1 / 0.3 scores 66.95 / 66.55 / 61.85 %, a little under no alignment (67.55 %). **The GEP combine and the cube topology moved validation by ≤ 0.5 point either way** (mean 67.55, GEP on the cube 67.50, GEP all-pairs 67.55). **Expected: good views is the big mover; joint training roughly ties the best single femto that reads everything; the alignment, the GEP combine and the cube topology are worth ≈ 0 to slightly negative; so C15 (+12 over the best single femto), C14 and C16 are expected to FAIL, and whether C1 clears depends on what the commit lane gains against a frontier that also reads the files.** Written down before the run.

**Disclosure of the development done before the seal** (validation only, none on test): the per-view decode weight (0.5; 0, 1 and 2 tried), the alignment form and weight (equality at 0.01–0.1 and a predictor at 0.03–0.3 on cube or all pairs tried), epochs (6 and 12 tried: no difference), latent size fixed at 8 and node sizes fixed by the 48 KB total (C4); β, γ and the coasting threshold were set once (4, 2, 0.05), not tuned. Nothing was tuned afterwards.

**Gates (witness, clean, nothing baselined).** `femto.mjs` (FMT6 added) 409/409, `featurize.mjs` (views 4–8) 71/71, `claims-cube.mjs` 23/23; whole cube 682/682 with the byte-identical earlier kernels. Test suite 140.

**GPU.** Used only for the teachers (roberta-large on the commit lane, now reading records; roberta-large on scaffold; roberta-base on config), after the seal; spend and termination are reported in the result.

---

## ROUND 9 (cycle 9) — load the +1: the OPEN cube

Rounds 1–8 are kept (`rounds/r1/` … `rounds/r8/`); all missed C1 (71.3 %, 74.4 %, 76.1 %, 76.4 %, 78.0 %, 76.3 %, 77.5 %, 76.5 %). Round 8 measured its own cause. **The 16 KB femto does not generalise across repositories:** its commit lane scored 68.5 % on validation and 44.6 % on the fresh monorepo test, a 23-point gap against the teacher's 11. Meanwhile the unshrunk teachers reading the same records cleared the bar (282 against 247). And the cube has always been **closed**. Vertex 7, the hand-off slot that Thomas Frumkin's design gives the central coordinator, was never loaded, so a deferred decision scored zero and a decision the femto did not know could not be passed on. Round 9 fixes that named cause. It changes the **topology** (standing rule: every round changes the substrate) and attempts the **full mechanism**, every piece of it.

**Credit, in full.** Powered by the Konomi architecture, created by Thomas Frumkin: eight vertices and one central coordinator, cubes interlocking across a FACE, and every vertex itself a cube (the hypercube fold). DSI (Distributed Synthetic Intelligence) and GEP by Gary W. Floyd, Lumiea Systems Research Division — ThunderStruck Service LLC. Entropy is the measurement AND the control signal: regulate, do not hardcode. His BES layer is an online rolling-entropy baseline that needs no training. The routing here is the estate's reading of GEP and BES on kilobyte models. It does not use his equations.

**The five changes, every one built and every one ablated:**

1. **VERTEX 7 IS LOADED, ACROSS A FACE.** Vertex 7 is a bigger **sovereign** node that runs on the user's own machine. Candidate **(a)** is ONE roberta-large with two heads (commit type, project scaffold), trained on the rented GPU on the round-9 records. It is exported to ONNX, quantised to int8 and run locally: in the scoring run with onnxruntime-node, in the browser with onnxruntime-web. Its tokenizer is `src/bpe.mjs`, the same file in both places, checked id for id against the Hugging Face tokenizer. Candidate **(b)** is a small open-weight instruct model run locally, asked zero-shot with the frontier baseline's own label definitions. **Which ships is fixed by a rule written here** (`tools/sealed-r9.json`): on the validation items the shipped coordinator hands over (commit and scaffold together), (a), (b), or (both: a's probabilities plus 0.5 on b's label). The most right answers wins, and a tie goes to (a). The femto answers when its entropy is low. The coordinator hands the decision across the face to vertex 7 when the entropy is high, and also whenever the centre gate rejects the femto's answer (that is what deferral was always for). Vertex 7's answer goes through the **same gate**. The config lane is decided by an exact validator, so it is never handed over. Nothing leaves the user's device: the page downloads vertex 7's weights once from its own site when the user asks for it, and runs them locally.
2. **THE +1 IS REGULATED ONLINE, NOT HARDCODED** (`src/coordinator.mjs`, gated). The hand-off threshold is not a constant fitted on validation. Every incoming stream keeps its own rolling baseline of the femto's entropy over its own **unlabeled** records, in time order: one repository's commits, or one user's own records. The baseline is a running mean and spread over about the last W = 64 records, started from a prior (the mean and spread of the femto's entropy over 5,000 unlabeled pool texts, counted as 16 observations). A record is handed over when its entropy sits above its stream's baseline + **k** · spread, read before the record is folded in. **k = 0.25 is fixed here**, by a budget rule applied before the seal on validation only. The rule takes the k of the grid that hands over the most while vertex 7's share of the sheet's decisions stays at most 40 %, which leaves 10 points of headroom under C19 for a fresh test. No test label touches any of it. The comparator for C20 is a **validation-fixed** threshold: per lane, the one constant that hands over the same number of validation items as the regulated rule does.
3. **RECURSION: A VERTEX IS A CUBE** (`src/femto.mjs` FMT7, gated). The files vertex, round 8's strongest single observation, becomes a **sub-cube** of eight independent views of the files a change touched: the words of the paths, the extensions, the top-level directories (in a monorepo, the package), the A/M/D counts, the test-versus-source split, the maintenance files (lock files, package.json, CI, tool configuration, type declarations), the docs and examples share, and the file names. The sub-cube's latent is combined by the same entropy-surface (GEP) rule as the top cube, on the cube topology. It is trained jointly with round 8's recipe one fold deeper: every leaf decodes through the shared head, and JEPA predictors sit on the sub-cube's own 12 edges. **Equal total femto bytes**: C4 stands, and the commit femto keeps round 8's 2,080 buckets × 8 latent units.
4. **MORE GOOD VIEWS** (`src/featurize.mjs` views 9–20, gated). This was the one lever round 8 proved (+30, p < 0.0001). **The DIFF CONTENT** is now an observation. `tools/mine-r9.mjs` fetches the blobs of the files each commit touched (round 8's clones were blobless) and records, for at most three files, the first changed lines (+ added, − removed) and the counts. Lock files, binaries and generated output are skipped, and every Conventional-Commit prefix is stripped from the lines. **The FORGE** is another: the labels of the pull request that landed the commit, and the titles of the issues it closes (`tools/forge-r9.mjs`, GitHub GraphQL). **The label-leak rule, fixed here:** a label whose name, after dropping a namespace and every non-letter, *is* a Conventional-Commit type token (feat, fix, docs, chore, ci, build, perf, …) is removed. Some repositories have a bot copy the title's prefix into a label, and that prefix is the answer. Every other label (bug, documentation, dependencies, …) is kept: it is the forge's own vocabulary, whoever applied it, and the ablation measures what it is worth. The top cube's eight vertices are: subject words, the files sub-cube, the diff, the forge, the body, the author, the subject's characters, the subject's word order.
5. **A FRESH SEALED TEST, everywhere.**
   - **Commit:** 240 records, 30 per class, round-robin over repositories, from **11 public repositories in no earlier round**: conventional-changelog/commitlint, electron/forge, eslint/eslint, excalidraw/excalidraw, hoppscotch/hoppscotch, medusajs/medusa, mswjs/msw, open-telemetry/opentelemetry-js, react-navigation/react-navigation, refinedev/refine, typescript-eslint/typescript-eslint. A 12th candidate (novuhq/novu) was dropped because its mining stalled; no item had been drawn from it. None of the test subjects appears in training.
   - **Every test repository's mined records also form a STREAM in time order** (`data/commit-streams.json`, no labels). The coordinator's baseline runs over it exactly as it would over a user's history.
   - **Scaffold:** 96 briefs written for this round by a frontier model in a separate session (`data/raw/scaffold-test-r9.json`). Half name the language or framework and half do not. They were checked against every earlier training and test text.
   - **Config:** 126 manifests from public npm packages in no earlier round.
   - **Training data:** train / validation / pool for the commit lane are rebuilt with the new observations from the same 38 local clones as round 8. Validation uses the same five held-out repositories. Scaffold and config training data are rounds 3–8's.
   - **Frontier baseline:** run blind **after the seal** on the same records, by three lane agents (the model is stated in the result).
   - **Vertex 7 (the teacher):** trained after the seal.

**What ships.** The commit lane ships **FULL**, imposed and never selected: the FMT7 open cube with the files sub-cube, the diff and forge vertices, joint JEPA-style training (round 8's recipe: H = 8, 8 epochs, per-node decode weight 0.5, predictors 0.03 on the cube edges, GEP β = 4, γ = 2, coast 0.05), distilled from vertex 7 (α = 0.5, T as in every round). The scaffold and config femtos are round 8's, byte for byte: no new observation of a brief or a manifest exists. The open swarm is those femtos plus the coordinator plus vertex 7.

**The arms (`tools/fit-open.mjs`, `scripts/run-open.mjs`). Each differs from the shipped swarm in one piece only:**
- **CLOSED:** the same femtos, vertex 7 unloaded. This is round 1–8's build path, `scripts/run.mjs` unchanged, and gives the femto-only C1.
- **FIXED:** the validation-fixed threshold instead of the online baseline.
- **RANDOM:** the same number of hand-offs per lane on items drawn by a fixed seed instead of by entropy.
- **V7ALL:** every commit and scaffold decision to vertex 7.
- **FLAT:** the files vertex as ONE flat node reading the eight files sub-views in one bag, at the same bytes.
- **NODIFF:** the diff vertex reading the subject's surface instead, at the same bytes.
- **NOFORGE:** the forge vertex reading round 8's shape view instead, at the same bytes.
- **R8:** round 8's cube recipe refitted on round 9's data.
- **S1:** one femto reading every observation in one bag, at the same bytes. It is the C6 single femto, hard against distilled.
- **R8SHIPPED:** round 8's shipped commit femto.

FLAT, NODIFF, NOFORGE, R8 and S1 are each scored closed and open. Paired sign tests are over the commit and scaffold decisions. Vertex 7 reading the new observations or not is measured on its own: a second commit teacher trained on the records with the labels, issue and diff removed.

**THE SEALED BARS.** C1–C7 are `src/claims.mjs`, **byte-identical to round 1**, and their wording does not change. **C1 is judged twice:** on the open cube (vertex 7 loaded: `scripts/run-open.mjs` feeds the open swarm into the same `evaluate`) and on the femtos alone (`scripts/run.mjs`, unchanged), and both are reported side by side. C14–C18 compared arms of a closed cube and are retired for this round, not passed or failed. **C19–C22 are new (`src/claims-open.mjs`, gated):**

| id | claim | bar |
|---|---|---|
| **C19** | compute (GEP): the femtos alone settle ≥ 50 % of all decisions, and vertex 7 is called on ≤ 50 % | both |
| **C20** | the regulated +1: the online BES threshold gets ≥ 12 more decisions right on the fresh test than a validation-fixed threshold | ≥ +12 |
| **C21** | recursion: the files sub-cube gets ≥ 12 more decisions right than one flat files vertex at equal bytes (femtos alone) | ≥ +12 |
| **C22** | the diff view: the cube with the diff observation gets ≥ 12 more decisions right than the cube without it, at equal bytes (femtos alone) | ≥ +12 |

C21 and C22 are judged on the femtos alone, where the piece acts. The open-cube differences are reported beside them. "Equal bytes" means 95 %–105 % of the shipped swarm's. A decision vertex 7 is called on counts as a call whether or not its answer is right or accepted.

**C6, said plainly.** It compares, per lane, the hard-label against the distilled single femto, each read on the held-out test (`tools/c6-r9.mjs`). For commit that is S1, fitted this round both ways (hard labels, and distilled from vertex 7). For scaffold it is round 8's S0 recipe: the shipped distilled file against the same recipe on hard labels, refitted, which reproduces round 8's validation 0.6834 exactly. For config it is the rounds 4–8 monolith: the shipped hard file against the same recipe distilled from round 8's config teacher, refitted.

**C5, said plainly.** C5's wording and its sealed static scan are unchanged: the scan reads `page/template.html` and `page/app.js`, the femto cube's own page code. Vertex 7's loader is `page/vertex7.js`, the page's only network code. When the user presses the button it downloads vertex 7's weights, tokenizer and runtime from the page's own site, once, and runs them on the user's machine. The user's records never leave the device. C5 does not cover that file, and the result says so next to C5.

**The frozen round-8 check (secondary, never the design).** Round 8's 400 decisions, records and frontier answers, byte for byte, are scored by the round-9 swarm closed and open. On the open side the commit lane is routed by the same coordinator, over round 8's test items per repository in file order. It is reported only.

**Pre-registered expectation, from validation-only development before this seal** (hard labels: no teacher, and so no vertex 7, exists before the seal; commit lane, VAL): the femtos were fitted on 20,000 training records with hard labels and read on the 2,000 validation records.
- **The new observations help ONE femto that reads everything in one bag:** 70.5 % with them (S1), 67.2 % without them (round 8's observations only), so they are worth about +3 points.
- **They do not help the cube.** The full open-cube femto scored **66.4 %**. Without the diff vertex it scored **67.5 %**, so the diff vertex was worth about −1 point. Without the forge vertex it scored **67.4 %** (−1). With one flat files vertex instead of the sub-cube it scored **67.0 %** (the sub-cube was worth about −0.6). Round 8's cube recipe refitted on round 9's data scored **67.6 %**.
- **The GEP combine is worth +3 points on validation** (64.3 against 59.9 with the plain mean, under the first sub-cube recipe).
- **Coordinator, on validation with the hard-label femto and k = 0.25:** vertex 7 would be called on 44.9 % of commit decisions and 40.0 % of scaffold decisions (including the gate's refusals), 34.9 % of the sheet.
- **Expected:**
  - **C21 fails** (the sub-cube ties or loses to one flat vertex at equal bytes).
  - **C22 fails** (the diff vertex adds nothing inside the cube on validation).
  - **C19 passes** (the femtos settle about two thirds).
  - **C20 is a measurement with no expectation.** On a fresh test whose entropy is higher than validation's, a threshold fixed on validation hands over MORE decisions than the regulated one, and more hand-offs to a stronger model can only help the count, so the fixed rule may well win C20 by spending more of the compute budget. The regulated rule's claim is that it keeps the budget where it was set. Both call counts are reported.
  - **Whether C1 clears depends on vertex 7:** round 8's unshrunk teachers reading the same records scored 282 against 247, but vertex 7 sees only the decisions handed to it.

Written down before the run.

**Disclosure of the development done before the seal** (validation only, none on test): 
- **The sub-cube's training recipe.** Round 8's recipe one level down (every leaf decoded alone through the shared head, plus predictors on the sub-cube's 12 edges) scored 64.3 %. Without the leaves' solo decode it scored 65.75 %, without the sub-cube's predictors 64.6 %, and without both 66.4 %. So the shipped recipe trains a sub-cube's leaves **through their vertex only** (fixed in `tools/fit-open.mjs`, applied to every arm). The variants stay in the file so the disclosure can be re-run.
- **The combine.** MEAN against GEP was read on the shipped recipe: 63.3 % against 66.4 %. GEP on all pairs scored 66.55 %, so the cube topology was kept, as designed.
- **k.** k was chosen by the budget rule over the grid −1 … 1 in steps of 0.25. The validation shares were 64.6, 58.1, 52.7, 46.7, 40.8, **34.9**, 28.2, 21.2 and 14.2 % of the sheet.
- **Node sizes.** The node sizes were set once by the 2,080-bucket budget and not tuned.
- **Not tuned at all:** W = 64, the prior's 5,000 texts and 16 pseudo-observations, and the vertex-7 choice rule were set once.
- **Data.** Three training repositories (rolldown, unjs/h3, nuxt/cli) kept fewer diffs (30 %, 0 %, 16 % of records) because the forge refused some of their blobs. Every other training repository has a diff on 89–100 % of its records.
- **Nothing was tuned on a test item.**

**Gates (witness, clean, nothing baselined).** `src/featurize.mjs` (views 9–20) 88/88. `src/build.mjs` (the vertex-7 hand-off) 35/35. `src/coordinator.mjs` (new) 24/24. `src/claims-open.mjs` (new) 21/21: the first run left one survivor and a test with a non-finite count was added. `src/femto.mjs` (FMT7 added to FMT1–6): the first run was 498/501. The 3 survivors were redundant guards in the open cube's check (K and H are already pinned by the head and by every leaf); they were removed, and a boundary test for a consistent H = 256 model was added. The second run is reported in the result. `src/bpe.mjs` (new) is sealed here and gated after the GPU run, against the Hugging Face parity fixture the run writes. `src/claims.mjs`, `gate.mjs`, `router.mjs`, `emit.mjs` and `validate.mjs` are byte-identical to their gated earlier copies (`SEAL.json`). Test suite: 170, plus the parity test.

**GPU.** Used only for vertex 7 (and the ablation teacher), after the seal. The spend and the termination are reported in the result.

---

## ROUND 10 (cycle 10) — the training substrate: hundreds of repositories

Rounds 1–9 are kept (`rounds/r1/` … `rounds/r9/`). Round 9 cleared C1 for the first time with vertex 7 loaded (85.6 %, 274 against a bar of 272), and its femtos alone missed (70.9 %). It named its own cause: **the commit models do not generalise across repositories**. On validation the femto scored 67.3 %; on the 11 fresh test repositories it scored 37.1 %. Vertex 7 fell from 77.2 % to 58.8 %.

**Measured before this seal, on round 9's own files:** part of that 30-point gap is the class mix, not the repositories. Round 9's validation was scored on its natural mix (726 fix, 393 feat, 379 chore, 287 docs … 45 ci-build, 46 perf), while the test is 30 per class. Scored the way the test is scored (each class weighted equally), round 9's shipped femto made **42.2 % on validation against 37.1 % on the test**. It never got perf or ci-build right (0 %) and almost never refactor (0–1 %). Those are exactly the classes that each repository has only a few of. Round 10 fixes both halves. It changes the **training substrate** (standing rule: every round changes the substrate), and attempts the full mechanism.

**Credit, in full.** Powered by the Konomi architecture, created by Thomas Frumkin: eight vertices and one central coordinator, cubes interlocking across a FACE, every vertex itself a cube. DSI (Distributed Synthetic Intelligence) and GEP by Gary W. Floyd, Lumiea Systems Research Division — ThunderStruck Service LLC: entropy is the measurement AND the control signal, regulate, do not hardcode. The coordinator is the estate's reading of GEP and BES on kilobyte models; it does not use his equations.

**The changes, every one built and every one ablated:**

1. **HUNDREDS OF REPOSITORIES.** `tools/discover-r10.mjs` searched GitHub across 26 languages and three star bands (pushed after 2026-09-01). A repository qualifies when at least 60 % of its newest 80 non-merge commit subjects carry a Conventional-Commit type the lane maps, at least 40 are non-merges, it has at least 500 commits, and it is not a fork, archived, or in any round 1–9. **1,832 qualified.** `tools/split-r10.mjs` split them **by repository**, by a seeded rule written before any was mined: 16 test, 40 validation, 500 training. `tools/mine-r10.mjs` mines each one from a shallow blobless clone (newest 3,000 commits), fetches only the blobs of the selected commits, computes the diff exactly as round 9, then deletes the clone. `tools/forge-r10.mjs` asks GitHub for each mined commit's pull request: the same rule as round 9 (the PR counts only when its merge commit IS this commit) and the same label-leak rule. **All 500 training repositories were mined, giving 170,216 class-balanced records.** Round 9 had 38 repositories.
2. **BALANCED PER REPOSITORY AND PER CLASS.** Each training repository contributes at most 400 records, so no repository dominates. Inside a repository the 400 are drawn round-robin over the 8 classes, newest first; a class that runs out leaves its turn to the others. Every repository also gives its newest 400 in their natural mix (the NATURAL arm) and up to 60 more unlabeled records (the distillation pool).
3. **VALIDATION THAT PREDICTS THE TEST.** The 40 validation repositories are drawn from the same population by the same seeded draw as the test. Validation is **scored like the test**: 100 records per class, round-robin over the 40 repositories (the test is 30 per class, round-robin over its 16). Every choice made before this seal was made on it. A natural-mix validation set is kept beside it for reporting only.
4. **THE VIEWS THAT TRANSFER, MEASURED ACROSS REPOSITORIES.** Round 9 asked for this. The architecture of the commit femto is chosen on that held-out validation, before the seal, from round 9's four cube designs (FULL: the open cube with the files sub-cube, diff and forge vertices; R8: round 8's cube; FLAT: one flat files vertex; S1: one femto reading everything in one bag), each fitted with hard labels on the round-10 substrate. The rule and the four numbers are below.
5. **VERTEX 7 RETRAINED ON THE SAME SUBSTRATE.** The same roberta-large with two heads, the same recipe (`tools/teacher10.py`), with the commit head trained on the round-10 class-balanced records. It runs as int8 ONNX on the user's machine, exactly as in round 9. Round 9's vertex 7 (38 repositories) is kept and scored on the fresh test too: the V7R9 arm.
6. **A FRESH SEALED TEST, everywhere, with SHIFTED STREAMS for C20.**
   - **Commit:** 240 records, 30 per class, round-robin over **16 repositories** in no earlier round, none of whose subjects appears in any training, pool or validation record of this round or in round 9's data. Two were chosen by rule to give the coordinator streams whose entropy level genuinely shifts (round 9 named this): **the candidate with the largest share of bot-authored commits (Aethersailor/Custom_OpenClash_Rules, 100 % of its newest 80)** and **the candidate with the longest history (openclaw/openclaw, 144,927 commits)**. The other 14 were drawn at random: papis/papis, gql-dart/ferry, quickemu-project/quickemu, Tresjs/tres, FantasticFiasco/mvvm-dialogs, projen/projen, goreleaser/nfpm, abhigyanpatwari/GitNexus, una-ui/una-ui, linshenkx/prompt-optimizer, zhanghai/MaterialFiles, pybind/pybind11, aws-ia/terraform-aws-eks-blueprints, FinMind/FinMind.
   - **Every test repository's mined records form a STREAM in time order** (`data/commit-streams.json`, no labels).
   - **Scaffold:** 96 briefs written for this round by a frontier model in a separate agent (`data/raw/scaffold-test-r10.json`), checked against every earlier training and test text.
   - **Config:** 126 manifests from public npm packages in no earlier round (`tools/fetch-npm-r10.mjs`, 40 new search words).
   - **Frontier baseline:** run blind **after the seal** on the same records, by three lane agents (the model is stated in the result).

**What ships.** The commit lane ships the architecture chosen in step 4, fitted on the round-10 substrate (class-balanced records of every training repository plus the unlabeled pool), distilled from the retrained vertex 7 (α = 0.5, T as in every round), with round 9's recipe unchanged (H = 8, 8 epochs, per-node decode weight 0.5, predictors 0.03 on the cube edges, the sub-cube recipe, GEP β = 4, γ = 2, coast 0.05). The scaffold and config femtos are round 8's, byte for byte. The open swarm is those femtos plus the coordinator plus vertex 7. The coordinator is round 9's (`src/coordinator.mjs`, unchanged): k is re-fixed by round 9's budget rule on the new validation.

**The arms (`tools/fit-r10.mjs`, `scripts/run-r10.mjs`). Each differs from the shipped swarm in one piece only:**
- **CLOSED:** vertex 7 unloaded (round 1–9's build path, `scripts/run.mjs` unchanged): the femto-only C1.
- **R9DATA:** the shipped recipe fitted on **round 9's substrate** (its 38 repositories' training and pool records), distilled from the same retrained vertex 7. **C23.**
- **NAT:** the same repositories, each repository's newest 400 records in their natural class mix. **C26.**
- **FEW38 / MANYEQ:** 38 training repositories drawn by seed (their class-balanced records) against **every** training repository at the **same number of records**, spread evenly. Neither uses the pool. **C25.**
- **REP50 / REP150 / REP300:** 50, 150 and 300 training repositories drawn by seed (nested), class-balanced, no pool: the scaling curve, reported only.
- **The other three architectures** fitted on the round-10 substrate (and NODIFF if FULL ships): the views, re-measured across repositories, reported only.
- **R9SHIPPED:** round 9's shipped commit femto.
- **FIXED / RANDOM / V7ALL:** round 9's routing arms (a validation-fixed threshold; the same number of hand-offs at random; every decision to vertex 7).
- **V7R9:** the open cube with **round 9's vertex 7** instead of the retrained one.

Every femto arm is scored closed and open. Paired sign tests are over the commit and scaffold decisions.

**THE SEALED BARS.** C1–C7 are `src/claims.mjs`, **byte-identical to round 1**, and their wording does not change. **C1 is judged twice:** on the open cube and on the femtos alone, side by side. C19 and C20 are `src/claims-open.mjs`, unchanged; **C20 is re-measured on a test with deliberately shifted streams.** C21 and C22 measured the topology and the views, which round 10 does not change: they are retired for this round (the FLAT and NODIFF differences are still reported). **C23–C26 are new (`src/claims-r10.mjs`, gated):**

| id | claim | bar |
|---|---|---|
| **C23** | the fix: the femtos alone, trained on hundreds of repositories, get ≥ 12 more decisions right on the fresh test than the same recipe trained on round 9's 38 repositories | ≥ +12 |
| **C24** | validation predicts the test: the shipped commit femto's accuracy on held-out repositories scored like the test is within 8 points of its accuracy on the fresh test, either way | ≤ 8 pts |
| **C25** | many repositories: at the same number of training records, every repository gets ≥ 12 more decisions right than 38 repositories | ≥ +12 |
| **C26** | balanced per class: each repository's class-balanced records get ≥ 12 more decisions right than its newest records in their natural mix | ≥ +12 |

C23, C25 and C26 are judged on the femtos alone, where the substrate acts; the open-cube differences are reported beside them. "Equal bytes" means 95 %–105 % (every compared arm has the shipped architecture). C24 reads the shipped commit femto's top-1 accuracy, without the gate.

**C6, said plainly.** Round 9's rule, unchanged: per lane, the single femto on hard labels against the same recipe distilled from the GPU teacher, both read on the held-out test (`tools/c6-r10.mjs`). Commit: S1 on the round-10 substrate, hard against distilled from the retrained vertex 7. Scaffold and config: as round 9.

**C5, said plainly.** As round 9: the sealed static scan reads `page/template.html` and `page/app.js`; vertex 7's loader `page/vertex7.js` is the page's only network code, it downloads vertex 7's weights from the page's own site when the user asks, and the user's records never leave the device.

**The frozen checks (secondary, never the design).** Round 9's and round 8's 400 decisions, records and frontier answers, byte for byte, are scored by the round-10 swarm closed and open (commit lane routed by the same coordinator over each round's test items per repository in file order). They are reported only.

**Pre-registered expectation, from validation-only development before this seal** (hard labels: no round-10 teacher exists before the seal; commit lane; validation scored like the test):
- Four architectures, hard labels, 8 epochs, on the round-10 substrate (500 repositories, 170,216 class-balanced records), scored on the 800 validation records: **FULL 48.9 %, R8 50.0 %, FLAT 48.3 %, S1 50.9 %.** Round 9's shipped femto, scored the same way on its own validation, made 42.2 %.
- **The rule:** the first architecture in the order FULL, R8, FLAT, S1 that is within 1 point of the best ships. **R8 ships** (50.0 against 50.9). The other three are the views arms.
- **k = 0.25** by round 9's budget rule (the largest share of the sheet at or under 40 %: 37.8 %).
- **perf stays the weakest class in every architecture (0–2 % on validation).** Expected to stay the weakest on the test.
- **Expected:** C24 passes (validation now scored like the test); C23 passes; C25 and C26 are open questions; the femtos alone stay below C1's bar, and the open cube carries C1 only if the retrained vertex 7 holds its round-9 level on new repositories.

Written down before the run.

**Disclosure of the development done before the seal** (validation only, none on test):
1. **A dry run of the whole pipeline on partial data** while mining ran: 139 training and 19 validation repositories, 46,458 records, hard labels, validation only. It scored FULL 39.1 %, R8 49.4 %, FLAT 47.5 %, S1 49.9 %. **The 1-point tie rule (cube first) was written after that dry run.** Under a plain best-score rule S1 would ship; under the tie rule R8 ships. No test record was scored at any point before this seal.
2. **Miner fixes during mining** (none reads a label): submodule entries are skipped (one pulled 470,000 objects; the rows mined before that fix were deleted and mined again); blobs over 400 KB are not read; tags are not fetched (one repository's tag name broke the clone); a class lookup no longer reads inherited object keys (a subject typed "constructor" crashed one repository). Every one of the 556 selected repositories was mined (16 test, 40 validation, 500 training).
3. **Pull-request lookups:** GitHub's secondary rate limit throttled the lookups; a failing batch is split and retried. **264 of 125,185 commits (0.2 %) still had no answer** and carry no pull-request fields. Only each commit's first associated pull request is read, and it counts only when its merge commit IS that commit.
4. **Depth:** each repository is read from its newest 3,000 commits.

**Gates (witness, clean, nothing baselined).** `src/claims-r10.mjs` (new) 22/22: the first run was 23/25 (a float-boundary comparison and a redundant type check, restructured: the gap is compared in millionths, and `Number.isFinite` alone decides what a count is). Every other kernel is byte-identical to round 9's gated copy (`SEAL.json`). Test suite: 184 of 185 pass before the run; the one open test is the page fixpoint, because the committed page is round 9's until it is rebuilt from the sealed result.

**GPU.** Used only for vertex 7, after the seal. The spend and the termination are reported in the result.
