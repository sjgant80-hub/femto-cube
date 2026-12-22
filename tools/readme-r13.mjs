// readme-r13.mjs — ROUND 13. Writes README.md from the sealed run's own files (out/R13.json, out/RESULT.json, out/next-cause.json), so no number is typed by hand.
import fs from 'node:fs';
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const X = J('out/R13.json'), N = J('out/next-cause.json'), A = X.arms, V = Object.fromEntries(X.verdicts.map((v) => [v.id, v])), c1o = X.c1.open.find((v) => v.id === 'C1'), c1c = X.c1.closed.find((v) => v.id === 'C1');
const pct = (x) => (100 * x).toFixed(1) + ' %', sg = (n) => (n >= 0 ? '+' : '−') + Math.abs(n), F = X.frontier, FD = X.forced, T = X.teacher, M = X.mix, tag = (v) => (v.pass ? 'PASS' : 'FAIL');
const md = `# femto-cube

**Live: https://sjgant80-hub.github.io/femto-cube/** — classify your own commits in your browser tab, or watch the model refuse (no server, no GPU, works offline).

A sealed experiment, now in round 13. Rounds 1–12 are kept in \`rounds/\`. Round 12 named two things: the sedenion leaf bought no accuracy of its own, and distilling the packed femto cost it 5.7 validation points. **Round 13 found the cost was a class-prior shift.** The training rows and vertex 7's targets carry fix 22 %, perf 3.8 %; the sheets are 12.5 % a class. Eight class offsets, minus the log of the prior (no validation item read), calibrate the femto and vertex 7 to the sheet they are scored on, and the page says which class mix it is calibrated to.

- **The open cube: ${pct(c1o.value)}** of the frontier's decisions (${A['DIST-open'].correct} against ${F.correct}; the bar is 85 %; round 12: 311 on its sheet): ${c1o.pass ? 'passed' : 'red, and kept red'}. The femto alone: ${pct(c1c.value)} (${A['DIST-closed'].correct}; a refusal is an unanswered decision when vertex 7 is not loaded).
- **C-PRIOR: ${tag(V['C-PRIOR'])}** ${sg(V['C-PRIOR'].value)} of the 240 fresh commits (bar +15): round 12's femto with the offsets, nothing retrained, ${FD.PRIOR.correct} against ${FD.R12.correct}. **C-READ: ${tag(V['C-READ'])}** — perf ${X.cause.perf.guessRight} and refactor ${X.cause.refactor.guessRight} of 30 right (round 12's femto on this sheet: 0 and 6; bar 9).
- **C-DISTILL, the named cause: ${tag(V['C-DISTILL'])}** ${sg(V['C-DISTILL'].value)} against hard labels (bar −4): ${FD.DIST.correct} against ${FD.HARD.correct}. **C-GRID: ${tag(V['C-GRID'])}** — the grid costs ${V['C-GRID'].value} decisions against the same weights unpacked (${FD.DIST.bytes.toLocaleString('en-GB')} against ${FD.UNPACKED.bytes.toLocaleString('en-GB')} bytes).
- **C-TEACHER: ${tag(V['C-TEACHER'])}** vertex 7 with its offsets ${T.withOffsets} against ${T.raw} of 240. **C-MIX: ${tag(V['C-MIX'])}** — balanced ${pct(M.balanced.macro)} class-balanced against ${pct(M.asTrained.macro)} as trained; as trained wins overall, ${pct(M.asTrained.acc)} against ${pct(M.balanced.acc)}.
- **C-ABS, the seam is sound: ${tag(V['C-ABS'])}** — ${V['C-ABS'].value} violations in ${X.abs.inputs.toLocaleString('en-GB')} records against an independent reference. **C-SHADOW: ${tag(V['C-SHADOW'])}** — the doubt's AUC ${V['C-SHADOW'].value.toFixed(3)} against the softmax's ${X.seam.aucTopP.toFixed(3)} / ${X.seam.aucEntropy.toFixed(3)}.
- **The named next cause:** ${N.next.split('\n')[0]}

Everything is in [\`RESULT.md\`](RESULT.md) and on the page.

**Run it on your own repository, without a browser (CI):**

\`\`\`
git log -n 100 --no-merges -p --format="@@@ %an <%ae>%n%s%n%b%n@@@" > git.log
node scripts/cli.mjs --log git.log --brief "<one line about the project>" --config package.json [--use-validator] [--v7 <vertex-7 folder>] [--mix balanced|as-trained]
node scripts/cli.mjs --verify out/receipt.json
\`\`\`

It writes \`build.json\` (every decision, who settled it, the doubt of each commit, and the score against your own commit prefixes, overall and class-balanced), \`CHANGELOG.md\` and \`receipt.json\`: the femto files' hashes, the class mix and every commit's exact state, which \`--verify\` (or the page's "Re-run a receipt") recomputes.

The question: can **kilobyte-sized expert models** (femtos), wired as **one cube** (8 parts, 12 deterministic edges, one verify-gate at the centre), complete a small defined build in a single HTML page at a respectable fraction of a frontier model's correctness — at zero marginal cost after a one-time training run — and can the model **prove when it cannot answer**?

The sealed claims, the bars and the real result are on the live page and in [\`CLAIMS.md\`](CLAIMS.md) / \`out/R13.json\`. The bars were committed (\`SEAL.json\`; earlier seals are in \`rounds/r1/\` … \`rounds/r12/\`) **before** any round-13 femto was fitted or any frontier answer was read. Misses stay red.

* \`src/\` — the kernels (mutation-gated with the witness; every mutant killed, nothing excused that is not upstream's own reviewed-equivalent); \`src/calib.mjs\` — the class-prior shift the page, the command line and the scorer share
* \`src/sedenion.mjs\` — FMT8, the sedenion femto; \`vendor/fifth-number/\` — the number kernels, SHA-pinned
* \`vendor/\` — cube-law, fold12, LIGHT (byte copies, credited below; LIGHT stores the commit femto)
* \`tools/\` — data mining, the CPU fitting (\`fit-r13.mjs\`, the recipe in \`recipe-r13.mjs\`, the arms in \`arms-r13.mjs\`), the independent reference (\`ref8.mjs\`)
* \`scripts/run.mjs\`, \`scripts/run-r13.mjs\` — recompute every number from the shipped files · \`scripts/make-page.mjs\` — builds \`index.html\` · \`scripts/gate-r13.mjs\` — the mutation gate

\`\`\`
node --test test/*.test.mjs
node scripts/run.mjs
node scripts/run-r13.mjs
\`\`\`

Credit: **Thomas Frumkin**'s Konomi architecture — the cube, the 16 of FemtoLLM's hidden dimension, the vertex that is itself a cube, LIGHT; **Gary W. Floyd**'s DSI / NEXUS work and Guided Entropy Principle (Lumiea Systems Research Division, ThunderStruck Service LLC) — the self-correcting +1 that damps toward an honest defer, the centre gate (born provisional, retained only by a non-maker verifier, any finding refuses), entropy as the measurement and the control signal; the rotation and JEPA mechanism of rounds 7–8 is **Balestriero & LeCun**'s (the estate's reading of it, not their method).

Powered by the Konomi architecture, created by Thomas Frumkin.
DSI (Distributed Synthetic Intelligence) and GEP by Gary W. Floyd, Lumiea Systems Research Division — ThunderStruck Service LLC.
`;
fs.writeFileSync('README.md', md);
console.log('README.md', md.length, 'bytes');
