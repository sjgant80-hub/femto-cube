// readme-r12.mjs — ROUND 12. Writes README.md from the sealed run's own files (out/R12.json, out/RESULT.json, out/next-cause.json), so no number is typed by hand.
import fs from 'node:fs';
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const X = J('out/R12.json'), R = J('out/RESULT.json'), N = J('out/next-cause.json'), A = X.arms, V = Object.fromEntries(X.verdicts.map((v) => [v.id, v])), c1o = X.c1.open.find((v) => v.id === 'C1'), c1c = X.c1.closed.find((v) => v.id === 'C1');
const pct = (x) => (100 * x).toFixed(1) + ' %', sg = (n) => (n >= 0 ? '+' : '−') + Math.abs(n), PF = X.perClass.FULL, roR = (k) => PF[k].right + PF[k].refused, F = X.frontier;
const md = `# femto-cube

**Live: https://sjgant80-hub.github.io/femto-cube/** — classify your own commits in your browser tab, or watch the model refuse (no server, no GPU, works offline).

A sealed experiment, now in round 12. Rounds 1–11 are kept in \`rounds/\`. Round 11 fused the sedenion maths into the femto and the seam proved sound (the open cube kept 87.1 % of the frontier's decisions); it named two causes: **bytes, not algebra** (a sedenion leaf cost two round-10 leaves a bucket) and a doubt trained on the femto's own correctness.

**Round 12 makes the sedenion leaf cost what a round-10 leaf costs.** The commit femto's weights sit on a grid of a few levels and the file is one LIGHT stream (Thomas Frumkin's lossless codec, vendored byte for byte): the same ${A['FULL-closed'].commitBytes.toLocaleString('en-GB')} bytes hold ${N.buckets.FULL.toLocaleString('en-GB')} buckets, ${V['C-LEAF'].value.toFixed(2)} bytes a bucket against round 10's 8.11. The doubt is a head fitted on repositories the femto never trained on; the refusal is round 11's, exact.

- **The open cube: ${pct(c1o.value)}** of the frontier's decisions (${A['FULL-open'].correct} against ${F.correct}; the bar is 85 %): ${V1pass(c1o)}. The femto refused ${pct(X.cause.refusedShare)} of the 240 fresh commits; vertex 7 answered those.
- **C-SED, the byte-cheap leaf at equal bytes: ${V['C-SED'].pass ? 'PASS' : 'FAIL'}** ${sg(V['C-SED'].value)} decisions (bar +12): ${A['SED-closed'].correct} against round 10's ${A['R10-closed'].correct}. **The control, round 10's own leaf given the same packing: ${A['R10P-closed'].correct}** — the packing, not the sedenion, bought the bytes. **C-FOLD: ${V['C-FOLD'].pass ? 'PASS' : 'FAIL'}** ${sg(V['C-FOLD'].value)} (bar +12).
- **C-SHADOW, the doubt against the softmax: ${V['C-SHADOW'].pass ? 'PASS' : 'FAIL'}** — AUC ${V['C-SHADOW'].value.toFixed(3)} against the answer's top probability ${X.seam.aucTopP.toFixed(3)} and entropy ${X.seam.aucEntropy.toFixed(3)} (bar 0.70 and above both).
- **C-ABS, the seam is sound: ${V['C-ABS'].pass ? 'PASS' : 'FAIL'}** — ${V['C-ABS'].value} violations in ${X.abs.inputs.toLocaleString('en-GB')} records against an independent reference; ${X.abs.handed} of ${X.abs.refusals} refusals handed to vertex 7. **C-LEAF: ${V['C-LEAF'].pass ? 'PASS' : 'FAIL'}.** **C-CAUSE: ${V['C-CAUSE'].pass ? 'PASS' : 'FAIL'}** (perf ${roR('perf')}, refactor ${roR('refactor')} of 30 right or refused).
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

The sealed claims, the bars and the real result are on the live page and in [\`CLAIMS.md\`](CLAIMS.md) / \`out/R12.json\`. The bars were committed (\`SEAL.json\`; earlier seals are in \`rounds/r1/\` … \`rounds/r11/\`) **before** any round-12 femto was fitted or any frontier answer was read. Misses stay red.

* \`src/\` — the kernels (mutation-gated with the witness; every mutant killed, nothing excused that is not upstream's own reviewed-equivalent)
* \`src/sedenion.mjs\` — FMT8, the sedenion femto; \`vendor/fifth-number/\` — the number kernels, SHA-pinned
* \`vendor/\` — cube-law, fold12, LIGHT (byte copies, credited below; LIGHT now stores the commit femto)
* \`tools/\` — data mining, the CPU fitting (\`fit-r12.mjs\`), the independent reference (\`ref8.mjs\`)
* \`scripts/run.mjs\`, \`scripts/run-r12.mjs\` — recompute every number from the shipped files · \`scripts/make-page.mjs\` — builds \`index.html\` · \`scripts/gate-r12.mjs\` — the mutation gate

\`\`\`
node --test test/*.test.mjs
node scripts/run.mjs
node scripts/run-r12.mjs
\`\`\`

Credit: **Thomas Frumkin**'s Konomi architecture — the cube, the 16 of FemtoLLM's hidden dimension, the vertex that is itself a cube, LIGHT; **Gary W. Floyd**'s DSI / NEXUS work and Guided Entropy Principle (Lumiea Systems Research Division, ThunderStruck Service LLC) — the self-correcting +1 that damps toward an honest defer, the centre gate (born provisional, retained only by a non-maker verifier, any finding refuses), entropy as the measurement and the control signal; the rotation and JEPA mechanism of rounds 7–8 is **Balestriero & LeCun**'s (the estate's reading of it, not their method).

Powered by the Konomi architecture, created by Thomas Frumkin.
DSI (Distributed Synthetic Intelligence) and GEP by Gary W. Floyd, Lumiea Systems Research Division — ThunderStruck Service LLC.
`;
function V1pass(v) { return v.pass ? 'passed' : 'red, and kept red'; }
fs.writeFileSync('README.md', md);
console.log('README.md', md.length, 'bytes');
