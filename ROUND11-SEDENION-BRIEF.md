# Femto-cube round 11 — the sedenion fusion (an SLM that proves when it cannot answer)

**Repo (update in place, konomify-in-place):** `C:/Users/sjgan/femto-cube` → `sjgant80-hub/femto-cube`. This is **round 11**, substrate = **topology**. Keep every prior round in `rounds/`; `SEAL.json` refuses a kernel edit outside this round's named files. Do NOT build a clean-room sibling.

## THE PRODUCT (what a stranger does on their own data — first screen)
A stranger lands on the live page and, on **their own data**, end to end: they load **their own repository or paste their own commit history**; the kilobyte models on their own machine (CPU, offline) classify each commit **or abstain** — showing `|shadow|²`, the model's own doubt — and the ones they refuse are caught by the local sovereign node (vertex 7); the user gets a **receipt they can re-run** and a **one-file export**. Load → classify-or-abstain → resolve → receipt → export, every control live on real input. **Not a demo.** The headline this product adds over every other small classifier: **it proves when it cannot answer** — it refuses at the level of the maths instead of guessing, and shows you its doubt, and only the refusals go to the bigger node. The engine and the proof below are what make that true; the product is the first screen, the science lives under it.

## THE NAMED CAUSE THIS ROUND FIXES (measured from the repo, not guessed)
Round 10's own `RESULT.md`, verbatim: **"the commit femto cannot represent perf and refactor. On the fresh test it gets perf 0 of 30 and refactor 2 of 30, while vertex 7 gets 15 and 15; those two classes are 58 of the femto's 128 commit misses. It is not the data any more."** Round 10's pre-registered round 11 was an *inputs* change (diff-shape views). This round carries that idea **and** changes the substrate deeper (topology: the state algebra), because the cause has two halves — the femto cannot *represent* those classes, and when it can't it *guesses wrong* instead of saying so.

## THE ENGINE — FULL MECHANISM, AS DESIGNED (attempt all of it; do not pre-shrink)
The commit femto's hidden state stops being a plain real vector and becomes **Thomas Frumkin's 16**: a **16-dimensional sedenion** — the fifth number in the Cayley–Dickson tower (R→C→H→O→**S**), the exact rung where the maths first grows zero-divisors. Thomas specced FemtoLLM's hidden dimension at 16 in the Konomi white paper; the sedenion is 16-D; they are the same 16. On that state the forward pass carries three things the real-vector femto cannot:

1. **A decidable abstain seam.** When the state hits a zero-divisor annihilator (`a·x = 0` within tolerance), the femto **refuses** — it emits no class, it defers across the face to vertex 7 (the central coordinator). This is an "I cannot answer this" proven at the level of the number, not asked for by a prompt. It is this round's **+1** (the GEP self-correction term): it damps toward honest-defer and refuses both freeze (never abstain) and blow-up (always abstain). Reuse `fifth-number/src/seam.mjs` + `src/zerodiv.mjs` (gated green there: 0 mismatches over 20,000 vectors, exact rational projector P²=P).
2. **A lit/shadow split.** Every forward pass yields `|lit|²` (the confidence it answers with) and `|shadow|²` (the doubt it holds back) — the two spines in one pass. `|shadow|²` must rank the femto's own errors. Reuse `fifth-number/src/value.mjs` (`toValue(P,x)=(|lit|²,|shadow|²)`, gated).
3. **The fold — vertex-is-a-cube.** Compose the 8 vertices by letting each vertex be itself a cube (the hypercube recursion the design has always named and round 9 explicitly shrank: "a cube whose vertices are themselves cubes… is not tested"), with the composed states packed by the **golden cut-and-project** so they never collide (reuse `fifth-number/src/quasi.mjs`, golden sampler, Bragg 1.000, 88× tighter than random). Cubes still interlock across a FACE (round 9's mechanism, kept).
4. **Diff-shape views for perf/refactor** (round 10's own registered inputs idea, carried): lines moved vs added, identifiers renamed, benchmark/hot-path files touched — feeding the sedenion state so it can separate a behaviour-preserving or speed change from feat/fix.

The sedenion state, lit/shadow, abstain and the golden packing are **pure CPU** (sovereign: the femtos fit and run on the laptop CPU; GPU only retrains vertex 7's teacher, as in every round; nothing private leaves the device).

## ATTRIBUTION (every piece measured by an arm that differs in that piece only)
Arms, all fitted on the same data/targets through the same build path: **R10** (round 10's shipped R8 femto, the baseline) · **+SED** (16-D sedenion state, no abstain) · **+ABS** (sedenion + the abstain seam) · **+FOLD** (sedenion + abstain + vertex-is-a-cube golden fold) · **+VIEWS** (… + diff-shape views) = **FULL**. Worth of each piece = a difference of two arms: sedenion state = +SED − R10; the abstain = +ABS − +SED; the fold = +FOLD − +ABS; the views = FULL − +FOLD. **FULL ships, imposed, never selected** (as round 9 imposed FULL). Scaffold and config femtos are round 10's, byte for byte (no new observation of a brief or manifest exists — say so).

## THE SEALED BARS (seal in SEAL.json before the run, on fresh seeds the build never saw)
Keep **C1–C7 byte-identical to round 1** (`src/claims.mjs`); C1 judged twice (open cube and femtos-alone). C4 (48,000 bytes total) binds the sedenion femto too — the 16-D state must earn its bytes. New claims (`src/claims-r11.mjs`, witness-gated, nothing baselined without a written reason):
- **C-SED** — the fusion femtos-alone get **≥12 more** of the 400 fresh decisions right than round 10's shipped femto at equal bytes (95–105%).
- **C-ABS (soundness)** — on every fresh input where the state hits the annihilator (`a·x=0` within tol) the femto abstains, and every abstain is handed to vertex 7, never scored as a wrong guess: **0 soundness violations over ≥20,000 inputs**.
- **C-CAUSE** — the named cause: on the fresh test the commit femtos get perf and refactor **right-or-soundly-abstained ≥ 20/30 each** (round 10: perf 0/30 scored wrong, refactor 2/30), with the open cube then resolving the abstains.
- **C-SHADOW** — `|shadow|²` ranks the femto's own errors: wrong decisions carry higher shadow than right ones, **AUC ≥ 0.70** on the fresh test. The doubt channel is real.
- **C-FOLD** — the vertex-is-a-cube golden fold beats round 10's flat cube (R8) at equal bytes by **≥12** on the fresh test, or it is **reported red and named as the next cause** (a miss stays red; no fake green).
- **C1 end-to-end** — the open cube (femtos + abstain + vertex 7) clears round 10's C1 bar on the fresh test.

**The fresh test is PRIMARY.** The frozen round-10 and round-9 decisions (byte for byte) are scored by the round-11 swarm **only as a secondary check, never the design**. A clean pass on a design drawn after seeing frozen numbers would need fresh-item replication before it counts; a red needs no caveat.

## ESTATE ORGANS REUSED (use-the-whole-estate; reuse before build)
- **fifth-number** (gated kernels, vendored byte-for-byte + SHA-pinned): `src/cd.mjs` (Cayley–Dickson tower), `src/seam.mjs` + `src/zerodiv.mjs` (the abstain projector), `src/value.mjs` (lit/shadow), `src/quasi.mjs` (golden cut-and-project packing). Do not reinvent the sedenion maths — it is live and gated.
- **femto-cube's own** cube topology, FACE interlock, coordinator/vertex-7 hand-off, the GEP-regulated online threshold (`src/coordinator.mjs`), the witness gate, the build/page path.
- **witness v0.6 / claudedidy** (the Muzzle) — the mutation gate; every new kernel mutation-gated, nothing excused without a written reason in `src/witness.baseline.json`.
- **house-standard** (`C:/Users/sjgan/house-standard`) — the page.
- **vertex 7** — the local sovereign node that catches the abstains (int8 ONNX, runs on the user's machine; nothing leaves the device).

## THE PAGE (house standard, in place)
Built on the **house standard** (`scripts/make-page.mjs` → single-file `index.html`, hero, receipt cards, the glass, **the product UI as the first screen**, explainers/blueprint/brochure/white-paper in expanders below — never a wall of prose). The page embeds the gated `src/*.mjs` byte-for-byte so the gated logic IS the live logic. Enable Pages; the live `https://sjgant80-hub.github.io/femto-cube/` URL at the top of the README.

State true results at full confidence: real numbers, honest reds, cited-vs-run stated plainly. **No hedging, no nanny caveats, no pricing, no demo framing.** The private geometry vocabulary (κ/φ/the cosmology) is a lens to think with and **stays off the public page** — the page says "16-dimensional state" and "proves when it can't answer", never the cosmology.

**Both the Konomi credit and the Gary W. Floyd / DSI / GEP credit appear verbatim and unconditionally — in the page footer and in the about / blueprint section:**
"Powered by the Konomi architecture, created by Thomas Frumkin."
"DSI (Distributed Synthetic Intelligence) and GEP by Gary W. Floyd, Lumiea Systems Research Division — ThunderStruck Service LLC."

## WHAT MAY BE SHRUNK (disclose exactly, on the page's limits, if it happens)
If any piece is cut, say precisely what and why (e.g. sedenion tolerance, the fold depth, the diff-view set, the GPU for vertex 7). Scaffold/config lanes keep round 10's femtos (no new observation exists). Nothing about the shipped structure is chosen after seeing a test number.

## RUN ORDER (the builder does this, gated)
1. `node claudedidy/preflight.mjs --plan --update femto-cube --estate-checked --round 11 --substrate topology --change "the commit femto's 16-D hidden state becomes a sedenion with a decidable abstain seam + lit/shadow, cubes compose by the vertex-is-a-cube golden fold" --fixes "the commit femto cannot represent perf and refactor (perf 0/30, refactor 2/30): the sedenion state gives a richer representation and the abstain converts its confident perf/refactor misses into sound defers to vertex 7"` → must be GO.
2. Build the full mechanism + arms; seal `SEAL.json` on fresh seeds before the run; witness-gate every kernel clean; run on CPU (vertex 7 teacher on GPU after the seal, terminate the pod, report spend).
3. Build the page on the house standard; enable Pages; verify with `node claudedidy/preflight.mjs --page https://sjgant80-hub.github.io/femto-cube/` (must PASS) and a headless **Chrome** walk (no Edge).
4. Debrief: `node claudedidy/preflight.mjs --debrief --update femto-cube --round 11 --substrate topology --change "…" --fixes "…" --gate-ran --gate-clean --user-facing --live-url https://sjgant80-hub.github.io/femto-cube/ --shrunk "…"|--nothing-shrunk --cause-fixed|--cause-open "…" --memory --done` (and `--red "<id>|<named cause>|<next round's fix>" --organs …` if a bar stays red).
5. Report: C-SED / C-ABS / C-CAUSE / C-SHADOW / C-FOLD / C1 verdicts with evidence, the live URL, `preflight --page` result, GPU spend + pod terminated, and the named next cause if anything is red. Commit as Simon Gant.
