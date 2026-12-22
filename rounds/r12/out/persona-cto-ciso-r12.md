# CTO/CISO persona, round 12

## 1. WHAT I THINK THIS IS
It is a 17 KB classifier that labels git commits (feat, fix, docs…) in a browser tab or Node script. When unsure it declines and hands over to a 358 MB local model. Its own tables show 90.4% of a hosted model's correct answers with the big model, 61.3% without, and several failed bars.

## 2. WHAT I COULD NOT UNDERSTAND
- "refuses any file whose stream is not the canonical one": canonical against what? I expected a signed, published hash of the 17,132-byte file. "pinned by SHA-256" shows 10-character prefixes; vertex 7's hash is "published beside it".
- "REFUSED doubt 26%" beside "femto says fix · doubt 37%": doubt is "the head's estimate that the answer is wrong", yet a refusal has no answer, and only ranking (AUC), not calibration, is reported. I expected one signal, or what 37% means.
- "It proves when it can't answer": I expected refused items to be the ones it would get wrong. It means an integer comparison matches a second implementation; the doubt "would have kept 88 right answers against the seam's 77".
- Older model: "+11 / +12", "−42 … p < 0.0001", "+1 … p = 1". I expected "better". I read: repacked, the old leaf beats the sedenion (268 vs 264); shipped, the new femto is 42 worse alone, tied once vertex 7 helps. What does the new design buy?
- "32.1%", "47.9%", "67.0%", "51.2%", "61.3%": five figures for the femto; I expected one line saying which is its accuracy.
- "AUC 0.801", "Wires that carried a payload: 12 of 12", "scale 32": undefined. "annihilator", "lit share", "shadow": algebra only. I expected "below this score it says no".
- "blowing up (over 60 %)": perf and refactor were refused 73% and 77%, yet C-CAUSE passes. I expected a stated scope.

## 3. CLAIMS I DO NOT BELIEVE OR CANNOT CHECK
- "Nothing leaves this tab.": no page hash or CSP is stated for the GitHub Pages copy I load, and a receipt re-runs "from the records inside it", so my commit records sit in that file.
- "the sealed numbers re-run in your own browser": "Score all 80" "replays vertex 7's and the frontier's recorded answers"; only the femto re-runs.
- "sealed before the run": a commit in the vendor's own repository, no outside timestamp mentioned; the yardstick is "three blind lane agents on Claude Sonnet 5.5", one run, "no confidence interval".
- "Every build is checked by a gate": it accepted 115 commit answers; 38 were wrong, so ACCEPT does not mean correct.
- "90.4%": commits alone are 161 against 184 (87.5%); easy lanes lift the pool.

## 4. WHAT I NEEDED TO DECIDE AND DID NOT FIND
- Threat model; data-flow diagram; browser cache and receipt contents; CSP.
- Supply chain: signed releases, SBOM, onnxruntime-node provenance, training-data licences, who the vendor is ("AI Native Solutions", "Simon Gant", "Kar", "Lia"?), vulnerability contact, SOC 2 / ISO 27001 evidence, version pinning.
- Failure modes: my refusal rate (the sample refused 75%); accuracy on a pasted git log ("carries no forge observations") or non-Conventional repositories; no major bump for breaking changes; a security fix mislabelled "chore" triggers no release.
- CI: Node LTS ("tested on Node 25" only), the --brief format, the --v7 argument; exit 0 even when decisions are held; without vertex 7 "the release bump waits for every commit's type", so releases would stall.
- Baseline: commitlint or a regex; "Against what you use now" names only a hosted model.

## 5. VERDICT
Not yet. Single reason: I cannot verify what I would run on my source diffs (unsigned releases, hash beside its file, no SBOM, no page hash), so "nothing leaves this tab" is a claim, not a control.
