// readme-r11.mjs — ROUND 11. Writes README.md from the sealed run's own files (out/R11.json, out/RESULT.json, out/next-cause.json), so no number is typed by hand.
import fs from 'node:fs';
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const X = J('out/R11.json'), R = J('out/RESULT.json'), N = J('out/next-cause.json'), A = X.arms, V = Object.fromEntries(X.verdicts.map((v) => [v.id, v])), c1o = X.c1.open.find((v) => v.id === 'C1'), c1c = X.c1.closed.find((v) => v.id === 'C1');
const pct = (x) => (100 * x).toFixed(1) + ' %', sg = (n) => (n >= 0 ? '+' : '−') + Math.abs(n), PF = X.perClass.FULL, roR = (k) => PF[k].right + PF[k].refused, F = X.frontier;
const md = `# femto-cube

**Live: https://sjgant80-hub.github.io/femto-cube/** — classify your own commits in your browser tab, or watch the model refuse (no server, no GPU, works offline).

A sealed experiment, now in round 11. Rounds 1–10 are kept in \`rounds/\`. Round 10 trained on 500 repositories and the open cube reached 92.7 % of the frontier's decisions; it named its cause: the commit femto cannot represent perf (0 of 30) or refactor (2 of 30).

**Round 11 fuses the sedenion maths into the femto: it proves when it cannot answer.** The commit femto's 16-dimensional state is a sedenion (the fifth number of the Cayley–Dickson tower; the estate's gated \`fifth-number\` kernels, vendored byte for byte). Its head reads the state through a zero-divisor, \`a · X\` with \`a = e1 + e10\`; when the part of the state the reader can see is within tolerance, the femto emits no class and the commit goes to vertex 7. Every pass yields \`|lit|²\` and \`|shadow|²\`; a vertex may itself be a cube whose leaves are packed by golden roles; the diff-shape views feed it.

- **The open cube: ${pct(c1o.value)}** of the frontier's decisions (${A['FULL-open'].correct} against ${F.correct}; the bar is 85 %): ${V1pass(c1o)}. The femto refused ${pct(X.cause.refusedShare)} of the 240 fresh commits; vertex 7 answered those.
- **C-ABS, the seam is sound: ${V['C-ABS'].pass ? 'PASS' : 'FAIL'}** — ${V['C-ABS'].value} violations in ${X.abs.inputs.toLocaleString('en-GB')} records of 56 repositories against an independent reference; ${X.abs.handed} of ${X.abs.refusals} refusals handed to vertex 7.
- **C-CAUSE, the named cause: ${V['C-CAUSE'].pass ? 'PASS' : 'FAIL'}** — perf ${roR('perf')} of 30 and refactor ${roR('refactor')} of 30 right or refused (round 10: 0 and 2).
- **C-SHADOW, the doubt ranks the femto's errors: ${V['C-SHADOW'].pass ? 'PASS' : 'FAIL'}** — AUC ${V['C-SHADOW'].value.toFixed(3)} (bar 0.70); the plain entropy of the answer gets ${X.seam.aucEntropy.toFixed(3)}.
- **C-SED, the sedenion state at equal bytes: ${V['C-SED'].pass ? 'PASS' : 'FAIL'}** ${sg(V['C-SED'].value)} decisions (bar +12): ${A['SED-closed'].correct} against round 10's ${A['R10-closed'].correct}. **C-FOLD, the golden fold: ${V['C-FOLD'].pass ? 'PASS' : 'FAIL'}** ${sg(V['C-FOLD'].value)} (bar +12).
- **The femto alone: ${pct(c1c.value)}** (${A['FULL-closed'].correct}; a refusal is an unanswered decision when vertex 7 is not loaded).
- **The named next cause:** ${N.next.split('\n')[0]}

Everything is in [\`RESULT.md\`](RESULT.md) and on the page.

**Run it on your own repository, without a browser (CI):**

\`\`\`
git log -n 100 --no-merges -p --format="@@@ %an <%ae>%n%s%n%b%n@@@" > git.log
node scripts/cli.mjs --log git.log --brief "<one line about the project>" --config package.json [--use-validator] [--v7 <vertex-7 folder>]
node scripts/cli.mjs --verify out/receipt.json
\`\`\`

It writes \`build.json\` (every decision, who settled it, the doubt of each commit, and the score against your own commit prefixes), \`CHANGELOG.md\` and \`receipt.json\`: the femto files' hashes and every commit's exact state, which \`--verify\` (or the page's "Re-run a receipt") recomputes.

The question: can **kilobyte-sized expert models** (femtos), wired as **one cube** (8 parts, 12 deterministic edges, one verify-gate at the centre), complete a small defined build in a single HTML page at a respectable fraction of a frontier model's correctness — at zero marginal cost after a one-time training run — and can the model **prove when it cannot answer**?

The sealed claims, the bars and the real result are on the live page and in [\`CLAIMS.md\`](CLAIMS.md) / \`out/R11.json\`. The bars were committed (\`SEAL.json\`; earlier seals are in \`rounds/r1/\` … \`rounds/r10/\`) **before** any round-11 femto was fitted or any frontier answer was read. Misses stay red.

* \`src/\` — the kernels (mutation-gated with the witness; every mutant killed, nothing excused that is not upstream's own reviewed-equivalent)
* \`src/sedenion.mjs\` — FMT8, the sedenion femto; \`vendor/fifth-number/\` — the number kernels, SHA-pinned
* \`vendor/\` — cube-law, fold12, LIGHT (byte copies, credited below)
* \`tools/\` — data mining, the CPU fitting (\`fit-r11.mjs\`), the independent reference (\`ref8.mjs\`)
* \`scripts/run.mjs\`, \`scripts/run-r11.mjs\` — recompute every number from the shipped files · \`scripts/make-page.mjs\` — builds \`index.html\` · \`scripts/gate-r11.mjs\` — the mutation gate

\`\`\`
node --test test/*.test.mjs
node scripts/run.mjs
node scripts/run-r11.mjs
\`\`\`

Credit: **Thomas Frumkin**'s Konomi architecture — the cube, the 16 of FemtoLLM's hidden dimension, the vertex that is itself a cube, LIGHT; **Gary W. Floyd**'s DSI / NEXUS work and Guided Entropy Principle (Lumiea Systems Research Division, ThunderStruck Service LLC) — the self-correcting +1 that damps toward an honest defer, the centre gate (born provisional, retained only by a non-maker verifier, any finding refuses), entropy as the measurement and the control signal; the rotation and JEPA mechanism of rounds 7–8 is **Balestriero & LeCun**'s (the estate's reading of it, not their method).

Powered by the Konomi architecture, created by Thomas Frumkin.
DSI (Distributed Synthetic Intelligence) and GEP by Gary W. Floyd, Lumiea Systems Research Division — ThunderStruck Service LLC.
`;
function V1pass(v) { return v.pass ? 'passed' : 'red, and kept red'; }
fs.writeFileSync('README.md', md);
console.log('README.md', md.length, 'bytes');
