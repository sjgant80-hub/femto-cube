# Cold reader: staff machine-learning engineer evaluating the claims (round 13)

Given only the live page's complete visible text, every expander open (page-text.txt, about 9,600 words). Verbatim report.

**1. WHAT THE CLAIM IS**
A 17 KB "femto" labels git commits or refuses; refusals go to "vertex 7", a 358 MB roberta-large. Together: 297 of 400 sealed decisions against a Claude Sonnet 5.5 baseline's 326 (91.1%, bar 85%). Round 13 tested the class prior (eight offsets): open-cube C1 passes; of eight new claims three pass, five fail (C-PRIOR +7, bar +15).

**2. WHAT LOST YOU**
The class prior I follow: standard prior-shift correction, −log(K × training share) added to each class score (K undefined; 8 fits). Unclear: the femto's prior is "the mean target", vertex 7's "class share of its training rows"; why "class-balanced per repository" training still gives fix 22%. Seam paragraph garbled ("11)the tolerance"). "ROUND 12 FEMTO": 122 in one table, 77 summed in another.

**3. WHAT YOU DID NOT BELIEVE**
- "Proves when it can't answer" means only that two implementations of one integer rule agree (C-ABS); the tolerance was tuned on validation to match round 10's 51.5% hand-over. Seam 297 against entropy 296 (p=1); doubt-ranked hand-over keeps 85/112, seam 80/112, worst of four; it answers 32 of 112 wrongly.
- Accuracy is vertex 7's: alone, 304 (above 297); the femto alone fails C1 (63.2%); the open cube ties round 10's (297 each); sedenion leaf −8 against round 10's (p=0.26). The +16 over round 12 (p=0.007) is both models' offsets.
- C-READ's "perf 14 and refactor 12 of 30 (0 and 0 before)" is forced-answer: the shipped femto refuses 25 and 23; the class table gives round 12 refactor 6.
- C3's "+25.7 pts" is largely arithmetic: "raw" counts refusals as misses.
- "distillation cost was the class prior… equal within noise," yet C-DISTILL is red; HARD 136, UNPACKED 134, R10P 138 beat the shipped 130.
- Tiles omit reds C-GRID, C-MIX, C-SHADOW, C2 (17 of 80 builds; red in all 13 rounds). On natural mix default "balanced" scores 54.0% overall, 63.7% as trained.
- No bar visibly moved; validation's 6–12-point offset lifts became +2.9 fresh (p=0.38).

**4. WHAT YOU LOOKED FOR AND COULD NOT FIND**
No interval on C1 (margin 19, about 5 on commits); no repository-clustered test (16 repositories, decisions treated independent); no repeated fits. No majority-class, prefix-regex or linear baseline. The frontier's prompt, raw answers, variance. Whether sealed records carried PR labels (a pasted git log has none). Natural-mix open cube and frontier. A retraining command.

**5. VERDICT**
Partly. 297/326 matches the tables; "proves when it can't answer" and the 17 KB framing do not: the seam ties entropy, vertex 7 alone beats the open cube, five of eight new claims fail. Change: headline what is measured, a calibrated 358 MB model behind a cheap prefilter with an exact refusal rule.
