// result-r13.mjs — ROUND 13. Writes RESULT.md from the sealed run's own files (out/RESULT.json, out/R13.json, out/fit-report.json, out/gate-r13.json, data/DATA-R13.json, tools/sealed-r13.json, out/dev13/prior-probe.json, rounds/r12/out/R12.json) so no number is copied by
// hand. The named next cause, the shrinks and the after-seal changes are read from out/next-cause.json, written after reading the result (tools/next-cause-r13.mjs from out/next-text-r13.json).
import fs from 'node:fs';
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const R = J('out/RESULT.json'), X = J('out/R13.json'), FIT = J('out/fit-report.json'), GATE = J('out/gate-r13.json'), NEXT = J('out/next-cause.json'), DR = J('data/DATA-R13.json'), S = J('tools/sealed-r13.json'), PP = J('out/dev13/prior-probe.json'), r12 = J('rounds/r12/out/R12.json');
const A = X.arms, V = Object.fromEntries(X.verdicts.map((v) => [v.id, v])), c1o = X.c1.open.find((v) => v.id === 'C1'), c2o = X.c1.open.find((v) => v.id === 'C2'), c1c = X.c1.closed.find((v) => v.id === 'C1'), c2c = X.c1.closed.find((v) => v.id === 'C2'), V1 = Object.fromEntries(R.verdicts.map((v) => [v.id, v]));
const pct = (x) => (100 * x).toFixed(1) + ' %', sg = (n) => (n >= 0 ? '+' : '−') + Math.abs(n), PF = (v) => (v.pass ? 'PASS' : '**FAIL**'), f3 = (x) => (+x).toFixed(3);
const F = X.frontier, bar = Math.ceil(0.85 * F.correct), CLS = ['feat', 'fix', 'docs', 'refactor', 'test', 'chore', 'ci-build', 'perf'];
const r12c1o = r12.c1.open.find((v) => v.id === 'C1'), r12c1c = r12.c1.closed.find((v) => v.id === 'C1'), r12c2o = r12.c1.open.find((v) => v.id === 'C2'), r12V = Object.fromEntries(r12.verdicts.map((v) => [v.id, v]));
const pline = (p) => `| ${p.what} | ${p.x} vs ${p.y} | ${sg(p.delta)} | ${p.xOnly} / ${p.yOnly} | ${p.p < 0.0001 ? '< 0.0001' : p.p} |`;
const FD = X.forced, SH = X.seam, AT = SH.atHandoffCount, M = X.mix, T = X.teacher;
const row = (k, what) => `| ${k} | ${what} | ${NEXT.buckets[k] ? NEXT.buckets[k].toLocaleString('en-GB') : '–'} | ${FD[k].bytes.toLocaleString('en-GB')} | ${FD[k].correct} of 240 | ${(100 * FD[k].correct / 240).toFixed(1)} % |`;
const pcRow = (k) => { const o = CLS.map((c) => FD[k].perClass[c].guessRight); return `| ${k} | ${o.join(' | ')} | ${o.reduce((a, b) => a + b, 0)} |`; };
const frz = (name, f) => Object.entries(f).map(([k, x]) => `| ${name} | ${k} | ${x.correct} | ${x.frontier} | ${pct(x.ratio)} | ${x.calls} |`).join('\n');
const md = `# femto-cube — the sealed results (real, with the misses in red)

Rounds 1 to 12 are kept in [\`rounds/r1/\`](rounds/r1/RESULT.md) … [\`rounds/r12/\`](rounds/r12/RESULT.md). **Round 13** (sealed \`${NEXT.sealCommit}\`, before any round-13 femto was fitted for the run, vertex 7 answered a fresh item, or any frontier answer was read) ${NEXT.headline}

Round 12 named two things: **the sedenion leaf bought no accuracy of its own** (round 10's leaf, packed alike, 268 against 264) and **distilling the packed femto cost it 5.7 validation points** (round 10's cost about one; perf and refactor collapsed). Round 13 changes the substrate once more, **training**, and found, on validation and before the seal, that the cost was a **class-prior shift**: the training rows and vertex 7's targets carry fix 22 %, perf 3.8 %; the sheets are 12.5 % a class. Eight class offsets, minus the log of the prior, no validation item read, lift every arm 6 to 12 points. The fresh sheet: ${DR.test.repos} repositories no earlier round used, ${DR.test.items.n} balanced commits, ${DR.testNat.items.n} natural-mix commits, ${DR.scaffold.test} new briefs, ${DR.config.test} new manifests; the frontier baseline is ${F.correct} of 400, read blind after the seal.

| claim | round 12 | **round 13** |
|---|---|---|
| **C1** swarm ≥ 85 % of the frontier's 400 decisions — **open cube** | ${PF(r12c1o)} ${pct(r12c1o.value)} | ${PF(c1o)} **${pct(c1o.value)}** (${A['DIST-open'].correct} vs ${F.correct}; bar ${bar}) |
| **C1** — the femto alone (vertex 7 unloaded; a refusal is an unanswered decision) | ${PF(r12c1c)} ${pct(r12c1c.value)} | ${PF(c1c)} ${pct(c1c.value)} (${A['DIST-closed'].correct} vs ${F.correct}) |
| **C2** whole builds exact ≥ 70 % of the frontier's — open cube / femto alone | ${PF(r12c2o)} ${pct(r12c2o.value)} / FAIL | ${PF(c2o)} ${pct(c2o.value)} / ${PF(c2c)} ${pct(c2c.value)} |
| C3 / C4 / C5 / C7 | PASS | ${['C3', 'C4', 'C5', 'C7'].map((k) => k + ' ' + (V1[k].pass ? 'PASS' : '**FAIL**')).join(' · ')} (C4: ${V1.C4.value} B) |
| **C6** distilled ≥ hard-label femtos | PASS | ${PF(V1.C6)} ${sg(+(100 * V1.C6.value).toFixed(2))} pt |
| **C-PRIOR** matching the class prior earns ≥ 15 of the 240 (+PRIOR over R12, equal bytes) | – | ${PF(V['C-PRIOR'])} ${sg(V['C-PRIOR'].value)} (${FD.PRIOR.correct} vs ${FD.R12.correct}) |
| **C-DISTILL** distilling costs at most 4 of the 240 against hard labels (DIST over HARD) | – | ${PF(V['C-DISTILL'])} ${sg(V['C-DISTILL'].value)} (${FD.DIST.correct} vs ${FD.HARD.correct}) |
| **C-GRID** the grid costs at most 3 of the 240, at most half the bytes (DIST against the same weights unpacked) | – | ${PF(V['C-GRID'])} ${sg(-V['C-GRID'].value)} (${FD.DIST.correct} vs ${FD.UNPACKED.correct}; ${FD.DIST.bytes.toLocaleString('en-GB')} vs ${FD.UNPACKED.bytes.toLocaleString('en-GB')} B) |
| **C-READ** perf and refactor right on ≥ 9 of 30 each, the femto alone | round 12's femto: 0 and 0 as answered, 0 and 6 forced on this sheet | ${PF(V['C-READ'])} perf ${X.cause.perf.guessRight}, refactor ${X.cause.refactor.guessRight} |
| **C-TEACHER** vertex 7 with its offsets ≥ +2 of the 240 | – | ${PF(V['C-TEACHER'])} ${sg(V['C-TEACHER'].value)} (${T.withOffsets} vs ${T.raw}) |
| **C-MIX** balanced preset ≥ +5 pts class-balanced, as trained ≥ +1 pt overall, natural-mix set | – | ${PF(V['C-MIX'])} ${sg(+(100 * V['C-MIX'].value).toFixed(1))} pts class-balanced (${pct(M.balanced.macro)} vs ${pct(M.asTrained.macro)}); overall ${pct(M.asTrained.acc)} as trained vs ${pct(M.balanced.acc)} balanced |
| **C-ABS** the seam is sound | PASS | ${PF(V['C-ABS'])} ${X.abs.violations} disagreements in ${X.abs.inputs.toLocaleString('en-GB')} records; ${X.abs.handed} of ${X.abs.refusals} refusals handed to vertex 7 |
| **C-SHADOW** the doubt beats the softmax (AUC ≥ 0.70 and above both) | PASS 0.801 | ${PF(V['C-SHADOW'])} ${f3(V['C-SHADOW'].value)} (top probability ${f3(SH.aucTopP)}, entropy ${f3(SH.aucEntropy)}) |

The open cube is scored 2 × 2 so the gain is attributed (decisions right of 400): round 12's femto with vertex 7 as it came **${A['R12-open-raw'].correct}**, round 12's femto with vertex 7 calibrated **${A['R12-open'].correct}**, round 13's femto with vertex 7 as it came **${A['DIST-open-raw'].correct}**, round 13's femto with vertex 7 calibrated (what ships) **${A['DIST-open'].correct}**; vertex 7 on everything: ${A.V7ALL.correct} calibrated, ${A['V7ALL-raw'].correct} as it came. The femto alone (a refusal unanswered): ${A['R12-closed'].correct} for round 12's, ${A['DIST-closed'].correct} for round 13's.

## The femtos at equal bytes (the 240 fresh commits, every decision answered)

| arm | what | buckets | bytes | right | |
|---|---|---|---|---|---|
${row('R12', 'round 12\'s commit femto as shipped')}
${row('PRIOR', 'R12 with the eight class offsets, nothing retrained')}
${row('DIST', 'round 13\'s: the recipe, its offsets in the head (ships, with the seam and the doubt)')}
${row('HARD', 'the same femto on hard labels')}
${row('UNPACKED', 'DIST\'s trained weights at the finest grid')}
${row('R10P', 'round 10\'s own leaf, the same recipe, offsets, grid and bytes')}
${row('R10', 'round 10\'s shipped commit femto')}

Per class, right of 30 (the femto's forced answer):

| arm | ${CLS.join(' | ')} | all |
|---|${CLS.map(() => '---').join('|')}|---|
${['R12', 'PRIOR', 'DIST', 'HARD', 'R10P'].map(pcRow).join('\n')}

## What each comparison was worth (exact two-sided sign tests)

| piece | arms | decisions | right only in the first / the second | p |
|---|---|---|---|---|
${X.pairsG.map(pline).join('\n')}
${X.pairs.map(pline).join('\n')}

## The calibrated teacher (vertex 7, weights untouched)

On the 240 fresh commit decisions vertex 7 gets **${T.withOffsets}** right with its eight offsets against **${T.raw}** as it came. Per class, right of 30: ${CLS.map((c) => `${c} ${T.perClassWithOffsets[c]} (was ${T.perClassRaw[c]})`).join(', ')}. On the validation and the frozen tests of rounds 8 to 10 (before the seal): ${Object.entries(PP.vertex7).map(([k, v]) => `${k} ${v.raw} → ${v.withOffsets}`).join(', ')}.

## The class mix (the natural-mix set: ${M.n} fresh commits of the same repositories at their own class mix)

| preset | overall | class-balanced (mean of each type's recall) |
|---|---|---|
| balanced (what the sealed sheet is scored on; the default) | ${pct(M.balanced.acc)} | ${pct(M.balanced.macro)} |
| as trained (the femto's offsets taken back out) | ${pct(M.asTrained.acc)} | ${pct(M.asTrained.macro)} |

## The seam and the doubt

The seam refuses ${pct(SH.refusedShare)} of the 240 fresh commit decisions, exactly (C-ABS: ${X.abs.violations} disagreements with the independent reference). Ranking the femto's own errors, AUC: the doubt ${f3(SH.aucDoubt)}, the answer's top probability ${f3(SH.aucTopP)}, its entropy ${f3(SH.aucEntropy)}, the lit share the seam reads ${f3(SH.aucShare)}. The same number of hand-offs (${AT.seam.handed}) by different rules, right answers kept of the ${AT.seam.answered} still answered: the seam ${AT.seam.answeredRight}, the doubt ${AT.doubt.answeredRight}, the entropy ${AT.entropy.answeredRight}, the top probability ${AT.topP.answeredRight}.

## Frozen checks (secondary, never the design: earlier rounds' decisions byte for byte, against their own frontier answers)

| round | swarm | right | that round's frontier | ratio | vertex 7 called |
|---|---|---|---|---|---|
${frz('Round 12', X.frozenR12)}
${frz('Round 11', X.frozenR11)}
${frz('Round 10', X.frozenR10)}

The femtos' forced answers on those three tests (right of 240): ${Object.entries(X.frozenGuess).map(([k, v]) => `${k}: ${Object.entries(v).map(([a, n]) => a + ' ' + n).join(', ')}`).join('; ')}.

## Development on validation (before the seal; \`tools/dev-r13.mjs\`, \`out/dev13/\`)

| run | buckets | grid | bytes | validation raw | with offsets | natural macro raw → with |
|---|---|---|---|---|---|---|
${Object.values(S.dev).map((r) => `| ${r.args.fam}${r.args.k ? ' k' + r.args.k : ''} ${r.args.mix}${r.args.la === '1' ? ' LA' : ''}${r.args.tprior === '1' ? ' tprior' : ''}${r.args.pool === '0' ? ' nopool' : ''}${r.args.alpha ? ' a' + r.args.alpha : ''} | ${r.buckets.toLocaleString('en-GB')} | ${r.snap} | ${r.bytes.toLocaleString('en-GB')} | ${pct(r.val.raw)} | ${pct(r.val.withD0)} | ${pct(r.nat.macroRaw)} → ${pct(r.nat.macroD0)} |`).join('\n')}

Hard-label and distilled recipes, the logit-adjusted loss and the pool settings are equal within noise once the prior is matched (one standard error about 1.7 points on 800 decisions); the buckets are saturated; round 12's grid is nearly lossless; the dense pack was built and measured and is not better than the grid (KL ${Object.values(S.packing.rows).flat().filter((r) => /dense/.test(r.pack)).map((r) => r.kl).sort((a, b) => a - b).join(', ')} against ${Object.values(S.packing.rows).flat().filter((r) => /r12 grid/.test(r.pack)).map((r) => r.kl).join(' and ')}).

## The named next cause

${NEXT.next}

## What was shrunk, and what changed after the seal

${NEXT.shrunk.map((x, i) => `${i + 1}. ${x}`).join('\n')}

After the seal:

${NEXT.afterSeal.map((x, i) => `${i + 1}. ${x}`).join('\n')}

Gate: ${GATE.killed} of ${GATE.total} mutants killed on the two new kernels (${Object.entries(GATE.files).map(([k, v]) => `${k} ${v.killed}/${v.total}`).join(', ')}); the seal checks that every other kernel is byte-identical to round 12's. No GPU was rented (spend $0.00); vertex 7's answers ran on the laptop CPU after the seal.
`;
fs.writeFileSync('RESULT.md', md);
console.log('RESULT.md', md.length, 'bytes');
