## 1. WHAT I THINK THIS IS
A 17 KB program reads our git history, guesses each commit's type (feature, fix, docs) and drafts a changelog and version bump; it also checks package files and project layouts. When unsure it "refuses" and hands the commit to a 358 MB model on our own machine. The vendor says the pair gets 90.4% as many answers right as a big hosted AI, with nothing leaving our computers.

## 2. WHAT I COULD NOT UNDERSTAND
- "gets 90.4% as many decisions right" reads as accuracy, but it is a ratio to the big AI. Real accuracy: 311 of 400 (77.8%), a percentage only the brochure gives; commits alone 161 of 240 (67%). Expected: "right X% of the time".
- "open cube", "swarm", "arm", "face", "sedenion leaf", "golden fold", "bucket", "AUC", "mutants": used before, or without, a plain definition. Expected: "small model plus big local model".
- "+11 / +12", "−16 / +12", "0 / 0", "2.76 B / 8.11": nothing says these are result over bar; "0 / 0" reads as nothing, and lower is better in some, higher in others. Expected: "missed by one".
- "The femto refuses 52.1%, soundly.": refusing over half the work is shown as a win. The demo opens with "3 of 4 commits refused (75%)" and "INCOMPLETE". Expected: "handles 48% itself".
- "REFUSED doubt 26%" yet an accepted answer shows "doubt 37%": the lower doubt is refused. Expected: one confidence number that decides.
- "161 of 240 commits right against the frontier's 184 (87.5%), under 85% on that lane alone": 87.5% is not under 85%. Expected: one consistent figure.
- "Round 12 rented no GPU: None." and "out/R11.json" on a round-12 page read as errors.

## 3. WHAT THE PAGE CLAIMS THAT I DO NOT BELIEVE OR CANNOT CHECK
- "It proves when it can't answer." But "It does not mean the refusals are the best chosen": picking by the doubt keeps 88 right answers, the seam 77; entropy ties the seam. The 115 commits it answers are wrong 38 times, all "gate ACCEPT".
- "A 17 KB model": what I would run is 358 MB, and "vertex 7 on every commit … scores 323", above the combined 311. The page says the femto buys "privacy", but vertex 7 is local too.
- "the sealed numbers re-run in your own browser": "Score all 80" "replays vertex 7's and the frontier's recorded answers". The 344 yardstick is the vendor's own recording, with "no confidence interval".
- "Nothing leaves this tab": plausible, unchecked; "Releases are not signed", no software bill of materials.
- "at 90.4% of a frontier model" omits "27 of 80" whole builds exactly right (red in all twelve rounds); round 12 beats round 10 by one decision of 400.

## 4. WHAT I NEEDED TO DECIDE AND DID NOT FIND
- Price: none stated anywhere; SLA and warranty are only "agreed per deployment"; liability is not mentioned.
- Savings: my current spend, volume, payback, cost of a wrong answer. "Per-call bill" is never quantified; "Spend $0.00" is the vendor's cost, not my saving.
- References: no customer, no private or commercial repository, no independent test; only 16 public open-source repos.
- My repository: it scores itself only "if it uses Conventional-Commit prefixes", when I would not need it. No accuracy for repos like ours.
- Alternatives: no comparison with a commit-message linter or a cheap hosted model.
- Contract: five parties are named (AI Native Solutions, Kar, Simon Gant, Frumkin, Floyd). Who do I sign with, who owns the IP, what licences cover its 500 training repos?
- Start: a week-by-week plan exists, but no pilot scope, hours or success threshold; who or what is "Lia"?

## 5. VERDICT
**Not yet.** Single reason: no business case. No price, no baseline of my spend, no result on a repo like mine, and the page's own numbers put commit types wrong one time in three.
