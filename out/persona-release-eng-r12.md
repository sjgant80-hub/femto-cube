## 1. WHAT I THINK THIS IS
It reads my git log, guesses each commit's Conventional-Commit type, and writes a changelog and semver bump. A 17 KB model answers the commits it is sure of and "refuses" the rest, which go to a 358 MB local model, "vertex 7". It runs in a browser tab or a Node script; most of the page is a lab notebook of twelve experiment rounds.

## 2. WHAT I COULD NOT UNDERSTAND
- "90.4% as many decisions right as a frontier model" is a ratio, not accuracy. Expected: "X% of my commits labelled correctly". I divided "161 of 240" myself: 67%.
- "open cube", "decision", "face", "swarm", "arm", "lane": defined only in the bottom glossary.
- "6,210 buckets", "2.76 B / 8.11", "Grid", "Scale", "equal bytes": why care about bytes per bucket? Expected: "17 KB".
- "R10P the control: round 10's own leaf, packed": I never saw round 10. Expected: "the old model at the same size".
- Reds: "C-SED, red. +11 / +12" beat round 10 (264 vs 253) yet is red, and the control scored 268. "C-FOLD, red … −16 / +12" scored worse. Does red mean worse, or a missed pre-set target? "C2 … 67.5% FAIL": a "build" is not a release.
- "AUC 0.801 · softmax 0.757", "C-ABS, sound … 0 / 0": undefined. Is "doubt 78%" a probability or a rank?
- "lit share", "shadow", "a · X", "−6e0 +37e1…": nothing says why my commit was refused. Expected: a plain reason.

## 3. THINGS THAT LOOKED WRONG OR CONTRADICTORY
- "(87.5%), under 85% on that lane alone": 87.5 is above 85.
- "refuses, exactly, when it cannot answer": the tolerance is "the same budget, a different selector", and 38 of 115 answers are wrong. A quota, not a proof.
- "hands only those decisions": the blueprint adds "what the scaffold coordinator hands it"; "vertex 7 called 161" against "125 refused".
- "the doubt … 88 of 115" beats "the seam (… what ships) 77 of 115"; "REFUSED doubt 26%" sits beside "femto says fix · doubt 37% → gate ACCEPT".
- "buys speed, privacy and an offline fallback": vertex 7 is local and offline too; "Vertex 7 on everything vs the open cube +12".
- Shipped despite "the golden fold … −16 p = 0.007"; open cube vs round 10: "+1 … p = 1".
- "C-CAUSE passes as sealed, by refusal": perf and refactor are "0 and 0 right alone".
- One femto, three accuracies: "32.1%", "51.2%", "67.0%".
- Demo refuses 3 of 4 commits, all obvious (feat, refactor, perf).
- Glitches: "Round 12 rented no GPU: None."; "issue: (no" cut mid-word.

## 4. WHAT I NEEDED TO USE IT TODAY AND DID NOT FIND
- One command for a plain log: are `--brief "…"` and `--config` required? No flag list, "(--v7 )" shows no argument, no since-last-tag range.
- Sample CHANGELOG.md and build.json schema. The git format has no commit hash, so entries cannot link to commits and "change 1" maps to nothing.
- Semver: "minor when any change is a feat, patch for a fix or perf, none otherwise". No major, BREAKING CHANGE, scopes, revert or style; package.json only.
- Refused commits: "the release bump waits for every commit's type". At ~52% refused and vertex 7 optional, CI rarely gets a bump. Exit 0 "when it wrote the files": nothing fails on deferred commits; no override file for human answers, no tolerance setting.
- Bump accuracy on real tagged releases. Open cube: feat 20/30, fix 23/30, perf 14, refactor 13.
- Whether 67% used PR labels that "a pasted git log" lacks; where "your own prefix score" appears; what "correct it" saves.
- Install ("git clone" only, "Releases are not signed", "tested on Node 25", 358 MB cache), CI speed, 30-repo batch, minting my own types.

## 5. VERDICT
Not yet. One reason: I cannot trust its semver bump: the rule has no major, and no accuracy on real releases is shown.
