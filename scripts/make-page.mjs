// make-page.mjs — builds index.html: the gated kernels (bundled verbatim, only import/export keywords rewritten), the three femto files,
// the 80 sealed builds, the frontier model's recorded answers and the sealed RESULT — one self-contained file, no server.
import fs from 'node:fs';
import { buildSheet } from './sheet.mjs';
const R = (f) => new URL('../' + f, import.meta.url);
const read = (f) => fs.readFileSync(R(f), 'utf8');
const MODS = [['validate', 'src/validate.mjs'], ['featurize', 'src/featurize.mjs'], ['femto', 'src/femto.mjs'], ['gate', 'src/gate.mjs'], ['router', 'src/router.mjs'], ['emit', 'src/emit.mjs'], ['build', 'src/build.mjs'], ['claims', 'src/claims.mjs'], ['fold12', 'vendor/fold12.mjs']];

export function bundle() {
  let out = 'window.FC_M = (function(){ const __m = {};\n';
  for (const [name, file] of MODS) {
    let code = read(file).replace(/\r\n/g, '\n');
    const deps = [];
    code = code.replace(/^import \{([^}]*)\} from '\.\/(\w+)\.mjs';\n/gm, (m, names, mod) => { deps.push(`const {${names.trim()}} = __m.${mod};`); return ''; });
    code = code.replace(/^export default .*\n?/gm, '');
    const exps = [];
    code = code.replace(/^export (const|function) (\w+)/gm, (m, k, n) => { exps.push(n); return k + ' ' + n; });
    out += `__m.${name} = (() => {\n${deps.join('\n')}\n${code}\nreturn {${exps.join(', ')}};\n})();\n`;
  }
  return out + 'return __m; })();\n';
}

export function build() {
  const result = JSON.parse(read('out/RESULT.json'));
  const frontier = JSON.parse(read('out/frontier.json'));
  const b64 = (f) => fs.readFileSync(R(f)).toString('base64');
  const sizes = Object.fromEntries(['commit', 'scaffold', 'config'].map((l) => [l, fs.statSync(R(`out/femtos/${l}.fmt`)).size]));
  const fit = JSON.parse(read('out/fit-report.json'));
  const gpu = fs.existsSync(R('out/gpu.json')) ? JSON.parse(read('out/gpu.json')) : null;
  const gate = result.gate || { killed: 0, total: 0 };
  const sheetData = buildSheet();
  const r1 = JSON.parse(read('rounds/r1/out/RESULT.json')), r2 = JSON.parse(read('rounds/r2/out/RESULT.json')), r3 = JSON.parse(read('rounds/r3/out/RESULT.json')), r4 = JSON.parse(read('rounds/r4/out/RESULT.json')), r5 = JSON.parse(read('rounds/r5/out/RESULT.json')), r6 = JSON.parse(read('rounds/r6/out/RESULT.json')), FOLD5 = JSON.parse(read('rounds/r5/out/FOLD.json')), FOLD6 = JSON.parse(read('rounds/r6/out/FOLD.json')), FOLD = JSON.parse(read('out/FOLD.json')), ST = JSON.parse(read('out/STITCH.json')), PW = JSON.parse(read('out/PAIRWISE.json')), DG = JSON.parse(read('out/DIAGNOSTICS.json'));
  const pctS = (x) => (100 * x).toFixed(1) + '%';
  const c1 = result.verdicts.find((v) => v.id === 'C1').value, c2 = result.verdicts.find((v) => v.id === 'C2').value;
  const dg = (k) => DG[Object.keys(DG).find((x) => x.startsWith(k))];
  const fl = (l, m) => fit[l].flat[m].test, hd = (l) => fit[l].shipped.test;
  const data = {
    femtos: Object.fromEntries(['commit', 'scaffold', 'config'].map((l) => [l, b64(`out/femtos/${l}.fmt`)])),
    taus: result.taus, sheet: sheetData, frontier, result: { ...result, builds: undefined },
    gpu,
    diag: JSON.parse(read('out/DIAGNOSTICS.json')),
    rounds: [r1, r2, r3, r4, r5, r6, result].map((x, i) => ({
      name: ['Round 1 (kept)', 'Round 2 (kept)', 'Round 3 (kept)', 'Round 4 (kept)', 'Round 5 (kept)', 'Round 6 (kept)', 'Round 7 (this page)'][i], swarm: x.metrics.swarm.correct, frontier: x.metrics.frontier.correct,
      c1: x.verdicts.find((v) => v.id === 'C1').value, c1pass: x.verdicts.find((v) => v.id === 'C1').pass,
      c2: x.verdicts.find((v) => v.id === 'C2').value, c2pass: x.verdicts.find((v) => v.id === 'C2').pass,
      what: ['roberta-base teachers; template-written scaffold briefs; confidence floor at 35%; test from 3 repos / 126 manifests / 96 hand-written briefs',
        'roberta-large teachers (config: base); scaffold briefs written by an open-weight model on the GPU; floor only where a guess is almost surely wrong; every test item fresh; frontier baseline re-run blind',
        'a NATURAL pool for the scaffold femto (real PyPI / npm / GitHub descriptions, teacher-labelled within each ecosystem) + a natural validation set; round-2 repos join commit training; every test item fresh again (8 new repos, new packages, 96 new briefs); frontier baseline re-run blind',
        'the FEMTO changes, nothing else on the model side: a hidden layer (FMT2, ReLU units, int8) and character 3/4-grams in the featurizer, each re-gated by mutation from scratch; same data, same teacher recipe, same bars; every test item fresh again (8 new repos, new packages, 96 new briefs); frontier baseline re-run blind',
        'the COMPOSITION changes: femtos folded through each other by product (scaffold = stack x shape, commit = group -> type; a new kernel piece, gated) against a vote baseline and round 4\'s single femtos, under four NEW sealed bars (C8-C11); same data, same teacher recipe, same C1-C7 bars; every test item fresh again (8 new repos, new packages, 96 new briefs); frontier baseline re-run blind',
        'MEMBERS READ DIFFERENT VIEWS of the text (word order, characters only, surface) and an entropy-gated router replaces the vote (the estate\'s reading of Gary W. Floyd\'s Guided Entropy Principle: coast while the entropy surface is flat, act when it steepens); the same fold bars C8-C11; new kernels gated (femto 209/209, featurize 50/50, build 31/31); every test item fresh again; frontier baseline re-run blind',
        'COMBINE IN A SHARED LATENT, not in the output lane — a mechanism from outside the estate (Balestriero & LeCun, 2026): the SAME three members as round 6, each carried by one learned orthogonal map into a shared latent, averaged there and decoded by one shared head (a new kernel piece, FMT5, gated 295/295); two new sealed bars C12-C13; the test is NOT fresh — round 6\'s test, teacher logits and blind frontier answers re-used byte for byte, so only the combine differs'][i],
    })),
    fold: { ...FOLD, composed: { ...FOLD.composed, structure: { commit: 'stitch of word / order / surface views in a shared latent', scaffold: 'stitch of word / order / character views in a shared latent', config: 'single femto' } } },
    stitch: { ...ST, rows: { stitch: { ...ST.stitch, structure: 'rotation-stitch: learned orthogonal maps, shared latent, shared head (shipped)' }, voteViews: { ...ST.voteViews, structure: 'the SAME members, answers averaged in the output lane (commit-lane vote)' }, identity: { ...ST.identity, structure: 'the SAME members, shared latent, identity map instead of the rotation' }, seeds: { ...ST.seeds, structure: 'diagnostic: stitch of three same-view SEEDS (round 6\'s vote members)' }, router6: { ...ST.router6, structure: 'round 6: entropy-gated router over the same three members' } }, pairwise: PW },
    foldnote: [
      `Round 7's answer on the fold bars, plainly: the shared-latent stitch did not beat the fold bars either. On the same 400 sealed decisions it got ${FOLD.composed.correct} right; a vote of three seeds of the plain words femto at about the same bytes got ${FOLD.vote.correct} (${FOLD.composed.correct - FOLD.vote.correct}; the bar was +12, so C8 ${FOLD.verdicts[0].pass ? 'PASSES' : 'FAILS'}); round 4's single femtos got ${FOLD.single.correct} (${FOLD.composed.correct - FOLD.single.correct}; bar +12, C9 ${FOLD.verdicts[1].pass ? 'PASSES' : 'FAILS'}); the unshrunk GPU teachers answering directly got ${FOLD.teachers.correct}, ${FOLD.teachers.correct - FOLD.composed.correct} more than the swarm (C10 ${FOLD.verdicts[2].pass ? 'PASSES' : 'FAILS'}). C11, the fairness condition, ${FOLD.verdicts[3].pass ? 'passes' : 'fails'}: ${FOLD.composed.bytes} B against round 4's ${FOLD.single.bytes} B, and a vote baseline of ${FOLD.vote.bytes} B.`,
      `The three composition rounds on these bars: round 5 (a product of conditional specialists) ${FOLD5.composed.correct} against a vote of ${FOLD5.vote.correct}; round 6 (an entropy router over different views) ${FOLD6.composed.correct} against a vote of ${FOLD6.vote.correct}; round 7 (a stitch in a shared latent) ${FOLD.composed.correct} against a vote of ${FOLD.vote.correct}. That is ${FOLD5.composed.correct - FOLD5.vote.correct >= 0 ? '+' : ''}${FOLD5.composed.correct - FOLD5.vote.correct}, ${FOLD6.composed.correct - FOLD6.vote.correct}, ${FOLD.composed.correct - FOLD.vote.correct} against a bar of +12 (each round on its own test; round 7 on round 6's). Super-additivity was not shown in any of them, and was not assumed.`,
      `What it does and does not say. The estate's own ideas for composing femtos (rounds 5 and 6) and a mechanism from outside it (round 7) have now each been tried on tiny members at equal bytes, and each ended at or below the best single femto. None of that shows composition cannot work: the members here are four-kilobyte models whose views are all functions of one string. It does show that the one thing that has moved the number across seven rounds is the size and training of a single femto, not how several are arranged.`,
    ],
    stitchnote: [
      `Round 7 asked whether the femtos fail to compose because they are combined in the wrong space. The test: the same three members as round 6 (each reading its own view of the text), one learned orthogonal map per member carrying its hidden latent into a shared latent, the mean there, one shared head to decode — against averaging the same members' answers in the output lane. Result on the 400 sealed decisions: the stitch ${ST.stitch.correct}, the commit-lane vote of the same members ${ST.voteViews.correct}. ${ST.stitch.correct === ST.voteViews.correct ? 'A tie.' : (ST.stitch.correct > ST.voteViews.correct ? 'The stitch is ahead' : 'The vote is ahead') + ' by ' + Math.abs(ST.stitch.correct - ST.voteViews.correct) + '.'} The bar (C12) was +12, so C12 ${ST.verdicts[0].pass ? 'PASSES' : 'FAILS'}. The rotation-stitch did ${ST.stitch.correct > ST.voteViews.correct ? '' : 'NOT '}beat the commit-lane vote.`,
      `What the rotation does do: with the identity map in its place (everything else the same) the same shared-latent combine scores ${ST.identity.correct}, so the learned rotation is worth +${ST.stitch.correct - ST.identity.correct} decisions (bar +12, C13 ${ST.verdicts[1].pass ? 'PASSES' : 'FAILS'}). After the fact, on the commit lane's raw answers, the stitch is right where the identity-map version is wrong ${PW.commit.vs.identity.stitchOnly} times and the reverse ${PW.commit.vs.identity.armOnly} times (exact sign test p = ${PW.commit.vs.identity.p}); against the commit-lane vote of the same members it is ${PW.commit.vs.voteViews.stitchOnly} against ${PW.commit.vs.voteViews.armOnly} (p = ${PW.commit.vs.voteViews.p}): no difference. So the rotation is a real, small effect on top of a combine that is no better than a vote.`,
      `Do separately trained members align up to a rotation, as the paper says? Measured before the seal on the training texts, as the share of the three members' latent energy that is NOT shared after the best rotations (0 = identical, 1 = unrelated): three members reading three DIFFERENT views, ${(100 * ST.fit.commit.arms.shipped.disagreement.rotation).toFixed(0)}% on commit and ${(100 * ST.fit.scaffold.arms.shipped.disagreement.rotation).toFixed(0)}% on scaffold with the rotations (${(100 * ST.fit.commit.arms.shipped.disagreement.identity).toFixed(0)}% / ${(100 * ST.fit.scaffold.arms.shipped.disagreement.identity).toFixed(0)}% without); three seeds of the SAME view, ${(100 * ST.fit.commit.arms.seeds.disagreement.rotation).toFixed(0)}% / ${(100 * ST.fit.scaffold.arms.seeds.disagreement.rotation).toFixed(0)}% with the rotations (${(100 * ST.fit.commit.arms.seeds.disagreement.identity).toFixed(0)}% / ${(100 * ST.fit.scaffold.arms.seeds.disagreement.identity).toFixed(0)}% without). The seeds do converge to nearly one representation up to a rotation, on commit; combining them in the shared latent scored ${ST.seeds.correct}, no better than the vote of those same seeds (${FOLD.vote.correct}). Aligned latents are not the same as complementary ones: members that already agree have little new to add.`,
      `What this test could not do, plainly. (1) The views are not 'good views' in the paper's sense: they are four deterministic readings of one string, not two independent observations (a commit's diff, a second paraphrase of a brief, would be). The round tests the combine under the best views the sealed, offline, kilobyte design allows; it cannot say anything about the paper's claim for truly independent views. (2) The test is not fresh: round 6's items, teacher logits and blind frontier answers were re-used on purpose, so that C1 is comparable with round 6 (the same 316) and only the combine differs; the design was drawn after round 6's numbers on these items were known. A miss needs no caveat; a pass would have needed replication. (3) Four latent numbers per member is a very small space to rotate in. (4) This is the estate's small reading of Balestriero and LeCun's result, on three kilobyte models. It does not reproduce their experiments and a miss here says nothing against their theorem.`,
    ],
    gapnote: [
      `Round 7 missed C1 again: ${pctS(c1)} of the frontier model's decisions (${result.metrics.swarm.correct} against ${result.metrics.frontier.correct}) against a bar of 85%. The seven rounds read 71.3%, 74.4%, 76.1%, 76.4%, 78.0%, ${pctS(r6.verdicts.find((v) => v.id === 'C1').value)}, ${pctS(c1)} — rounds 1-6 on six different fresh tests, round 7 on round 6's test again, so the small steps are partly the test. Round 4's single femtos would have scored ${FOLD.single.correct} of 400 on this very test, ${pctS(FOLD.single.correct / result.metrics.frontier.correct)} of the frontier's: closer to the bar than the stitch or the round-6 router on the same test, and still under it. Whole builds exactly right (C2): ${pctS(c2)}. The bar was not moved and no earlier round was erased.`,
      `Where the gap is now (after the fact; same 400 decisions): swapping only the commit femto for its GPU teacher would give ${dg('commit').correct} (${pctS(dg('commit').ratio)}) — that swap alone clears the bar; the scaffold femto gives ${dg('scaffold').correct}; the config femto ${dg('config').correct} (the femto matches the exact validator, ${pctS(result.laneStats.config.femtoRaw)}, where its teacher does not, ${pctS(result.teacher.config.test_acc)}). All three teachers answering directly, with no size limit and no gate, would score ${dg('all three').correct} of 400 — ${pctS(dg('all three').ratio)}. Vertex 7, the open-ended generator slot, is still not loaded and was not used to buy the number.`,
    ],
    limits: [
      'Three lanes only (commit type, scaffold, config shape) and one small defined build. This is a proof of the split, not a dev-shop.',
      'The open-ended generator slot (vertex 7, the 10%) is not loaded. Anything the gate refuses is deferred and scored as a miss — conservative, not hidden.',
      'The commit lane is the weakest: real maintainer labels are noisy (the same message could honestly carry several types), and it is the only lane where the independent check is just a confidence floor — which, since round 2, is set so low that it refuses nothing there. That lane therefore accepts many wrong answers (see the gate line).',
      'Scaffold training text is a mix of model-written briefs and real project descriptions (README-style, not requests); the test briefs are written by the frontier model. Real customer briefs will be stranger. Expect a drop.',
      'The config lane is decidable by an exact validator; the femto only has to agree with it, and the gate re-runs the validator, so it can only refuse, never mis-pass. That is the design — but it also means this lane shows the gate\'s value more than the femto\'s.',
      'The frontier baseline is one model family, answering blind, once per round. It was not given the femtos\' training data. A different or better-prompted baseline would move the ratio. The count the baseline reaches moves with the fresh items each round (310, 336, 318, 318, 328, 316, 316 of 400) — the ratio, not the count, is the claim.',
      `The mutation gate covers the kernels (${gate.killed} of ${gate.total} mutants killed, including the fold kernel, the router, the stitch and the fold and stitch bars). The page layout and the training scripts are tested by use, not by mutation.`,
    ],
    blueprint: [
      ['0', 'featurize', 'hashed word / character-gram / shape features; one function used at training time and in this tab', 'src/featurize.mjs'],
      ['1', 'femto-commit', 'commit-type expert, 8 classes: three hidden-layer members (words / order / surface) stitched in a shared latent', sizes.commit],
      ['2', 'femto-scaffold', 'project-scaffold expert, 8 classes: three hidden-layer members (words / order / characters) stitched in a shared latent', sizes.scaffold],
      ['3', 'template', 'scaffold + types → file list + changelog (rules)', 'src/emit.mjs'],
      ['4', 'femto-config', 'config-shape expert, 9 classes, one hidden layer', sizes.config],
      ['5', 'semver', 'commit types + config verdict → release bump (rules)', 'src/emit.mjs'],
      ['6', 'manifest', 'scaffold + config verdict → manifest record (rules)', 'src/emit.mjs'],
      ['7', 'assemble', 'the finished record; the slot where an open-ended generator would sit', 'src/build.mjs'],
      ['★', 'gate (centre)', 'closed labels, confidence floor, exact validator, language-contradiction scan', 'src/gate.mjs'],
      ['—', '12 edges', 'deterministic typed router: a payload travels only an edge of its kind', 'src/router.mjs'],
    ],
    fit: Object.fromEntries(Object.entries(fit).map(([k, v]) => [k, v.shipped])),
  };
  const tpl = read('page/template.html');
  const html = tpl.replace('/*__DATA__*/', () => 'window.FC_DATA = ' + JSON.stringify(data).replace(/</g, '\\u003c') + ';').replace('/*__KERNELS__*/', () => bundle()).replace('/*__APP__*/', () => read('page/app.js'));
  return html;
}

if (process.argv[1] && process.argv[1].endsWith('make-page.mjs')) {
  fs.writeFileSync(R('index.html'), build());
  console.log('index.html', fs.statSync(R('index.html')).size, 'bytes');
}
