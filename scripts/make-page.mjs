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
  const r1 = JSON.parse(read('rounds/r1/out/RESULT.json')), r2 = JSON.parse(read('rounds/r2/out/RESULT.json')), r3 = JSON.parse(read('rounds/r3/out/RESULT.json')), r4 = JSON.parse(read('rounds/r4/out/RESULT.json')), r5 = JSON.parse(read('rounds/r5/out/RESULT.json')), FOLD5 = JSON.parse(read('rounds/r5/out/FOLD.json')), FOLD = JSON.parse(read('out/FOLD.json')), DG = JSON.parse(read('out/DIAGNOSTICS.json'));
  const pctS = (x) => (100 * x).toFixed(1) + '%';
  const c1 = result.verdicts.find((v) => v.id === 'C1').value, c2 = result.verdicts.find((v) => v.id === 'C2').value;
  const dg = (k) => DG[Object.keys(DG).find((x) => x.startsWith(k))];
  const fl = (l, m) => fit[l].flat[m].test, hd = (l) => fit[l].shipped.test;
  const data = {
    femtos: Object.fromEntries(['commit', 'scaffold', 'config'].map((l) => [l, b64(`out/femtos/${l}.fmt`)])),
    taus: result.taus, sheet: sheetData, frontier, result: { ...result, builds: undefined },
    gpu,
    diag: JSON.parse(read('out/DIAGNOSTICS.json')),
    rounds: [r1, r2, r3, r4, r5, result].map((x, i) => ({
      name: ['Round 1 (kept)', 'Round 2 (kept)', 'Round 3 (kept)', 'Round 4 (kept)', 'Round 5 (kept)', 'Round 6 (this page)'][i], swarm: x.metrics.swarm.correct, frontier: x.metrics.frontier.correct,
      c1: x.verdicts.find((v) => v.id === 'C1').value, c1pass: x.verdicts.find((v) => v.id === 'C1').pass,
      c2: x.verdicts.find((v) => v.id === 'C2').value, c2pass: x.verdicts.find((v) => v.id === 'C2').pass,
      what: ['roberta-base teachers; template-written scaffold briefs; confidence floor at 35%; test from 3 repos / 126 manifests / 96 hand-written briefs',
        'roberta-large teachers (config: base); scaffold briefs written by an open-weight model on the GPU; floor only where a guess is almost surely wrong; every test item fresh; frontier baseline re-run blind',
        'a NATURAL pool for the scaffold femto (real PyPI / npm / GitHub descriptions, teacher-labelled within each ecosystem) + a natural validation set; round-2 repos join commit training; every test item fresh again (8 new repos, new packages, 96 new briefs); frontier baseline re-run blind',
        'the FEMTO changes, nothing else on the model side: a hidden layer (FMT2, ReLU units, int8) and character 3/4-grams in the featurizer, each re-gated by mutation from scratch; same data, same teacher recipe, same bars; every test item fresh again (8 new repos, new packages, 96 new briefs); frontier baseline re-run blind',
        'the COMPOSITION changes: femtos folded through each other by product (scaffold = stack x shape, commit = group -> type; a new kernel piece, gated) against a vote baseline and round 4\'s single femtos, under four NEW sealed bars (C8-C11); same data, same teacher recipe, same C1-C7 bars; every test item fresh again (8 new repos, new packages, 96 new briefs); frontier baseline re-run blind',
        'MEMBERS READ DIFFERENT VIEWS of the text (word order, characters only, surface) and an entropy-gated router replaces the vote (the estate\'s reading of Gary W. Floyd\'s Guided Entropy Principle: coast while the entropy surface is flat, act when it steepens); the same fold bars C8-C11; new kernels gated (femto 209/209, featurize 50/50, build 31/31); every test item fresh again; frontier baseline re-run blind'][i],
    })),
    fold: { ...FOLD, composed: { ...FOLD.composed, structure: { commit: 'router over word / order / surface views', scaffold: 'router over word / order / character views', config: 'single femto' } } },
    foldnote: [
      `Round 6's answer, plainly: giving the members different views and routing them by an entropy surface made the swarm WORSE, not better. On the same 400 fresh sealed decisions the routed swarm got ${FOLD.composed.correct} right; a vote of three seeds of the plain words femto at the same bytes got ${FOLD.vote.correct} (${FOLD.composed.correct - FOLD.vote.correct}; the bar was +12, so C8 ${FOLD.verdicts[0].pass ? 'PASSES' : 'FAILS'}); round 4's single femtos got ${FOLD.single.correct} (${FOLD.composed.correct - FOLD.single.correct}; bar +12, C9 ${FOLD.verdicts[1].pass ? 'PASSES' : 'FAILS'}); the unshrunk GPU teachers answering directly got ${FOLD.teachers.correct}, ${FOLD.teachers.correct - FOLD.composed.correct} more than the swarm (C10 ${FOLD.verdicts[2].pass ? 'PASSES' : 'FAILS'}). C11, the fairness condition, ${FOLD.verdicts[3].pass ? 'passes' : 'fails'}: ${FOLD.composed.bytes} B against round 4's ${FOLD.single.bytes} B, and a vote baseline of ${FOLD.vote.bytes} B. Round 5, for comparison: ${FOLD5.composed.correct} against a vote of ${FOLD5.vote.correct}. Super-additivity was not shown in either round, and it was not assumed.`,
      `Lane by lane on the fresh tests (router / vote of three seeds / one full-size femto): commit ${pctS(fit.commit.candidates.find((c) => c.structure.startsWith('router')).test)} / ${pctS(fit.commit.vote.test)} / ${pctS(fit.commit.bestDistill.test)}; scaffold ${pctS(fit.scaffold.candidates.find((c) => c.structure.startsWith('router')).test)} / ${pctS(fit.scaffold.vote.test)} / ${pctS(fit.scaffold.bestDistill.test)}. The router lost to the vote on both lanes, and the vote lost to the one full-size femto on both. Validation said the same before the seal (the router ${pctS(fit.scaffold.candidates.find((c) => c.structure.startsWith('router')).val)} on scaffold and ${pctS(fit.commit.candidates.find((c) => c.structure.startsWith('router')).val)} on commit against ${pctS(fit.scaffold.vote.val)} and ${pctS(fit.commit.vote.val)} for the vote); it was written down as the expectation.`,
      `Why, read from the numbers and not separately tested: the order view alone is weak (32-38% on validation) and an entropy router trusts whichever member sounds most certain — a weak view can sound certain and be wrong; and four-kilobyte members are each worse than one full-size femto, so three different small views did not pay for the capacity they cost. The commit lane is still the swarm's weakness: its teacher reads ${pctS(result.teacher.commit.test_acc)}, the frontier ${pctS(result.laneStats.commit.frontier)}.`,
      `What it does and does not say about the north star. Two rounds of composition — a product of conditional specialists over the same words (round 5) and an entropy-gated router over different views (round 6) — both ended at or below the best single femto at equal bytes. This tested one reading of Gary W. Floyd's entropy-surface idea (act on a steepening gradient, otherwise coast) over tiny members with hand-picked views; it does not show the idea cannot work. Untested: a fold across the three lanes (on this sheet the three lanes' items are independent, so no answer constrains another), a meaning view, and members trained to be diverse rather than views chosen by hand. The unshrunk models are still ${FOLD.teachers.correct - FOLD.composed.correct} decisions higher, and the one thing that has moved the number in six rounds is the size and the training of the single femto.`,
    ],
    gapnote: [
      `Round 6 missed C1 again: ${pctS(c1)} of the frontier model's decisions (${result.metrics.swarm.correct} against ${result.metrics.frontier.correct}) against a bar of 85%. The six rounds read 71.3%, 74.4%, 76.1%, 76.4%, 78.0%, ${pctS(c1)} — on six different fresh tests, so the small steps are partly the test. Whole builds exactly right (C2): ${pctS(c2)}. The bar was not moved and no earlier round was erased.`,
      `Where the gap is now (after the fact; same 400 decisions): swapping only the commit femto for its GPU teacher would give ${dg('commit').correct} (${pctS(dg('commit').ratio)}) — that swap alone clears the bar; the scaffold femto gives ${dg('scaffold').correct}; the config femto ${dg('config').correct} (the femto matches the exact validator, ${pctS(result.laneStats.config.femtoRaw)}, where its teacher does not, ${pctS(result.teacher.config.test_acc)}). All three teachers answering directly, with no size limit and no gate, would score ${dg('all three').correct} of 400 — ${pctS(dg('all three').ratio)}. Vertex 7, the open-ended generator slot, is still not loaded and was not used to buy the number.`,
    ],
    limits: [
      'Three lanes only (commit type, scaffold, config shape) and one small defined build. This is a proof of the split, not a dev-shop.',
      'The open-ended generator slot (vertex 7, the 10%) is not loaded. Anything the gate refuses is deferred and scored as a miss — conservative, not hidden.',
      'The commit lane is the weakest: real maintainer labels are noisy (the same message could honestly carry several types), and it is the only lane where the independent check is just a confidence floor — which, since round 2, is set so low that it refuses nothing there. That lane therefore accepts many wrong answers (see the gate line).',
      'Scaffold training text is a mix of model-written briefs and real project descriptions (README-style, not requests); the test briefs are written by the frontier model. Real customer briefs will be stranger. Expect a drop.',
      'The config lane is decidable by an exact validator; the femto only has to agree with it, and the gate re-runs the validator, so it can only refuse, never mis-pass. That is the design — but it also means this lane shows the gate\'s value more than the femto\'s.',
      'The frontier baseline is one model family, answering blind, once per round. It was not given the femtos\' training data. A different or better-prompted baseline would move the ratio. The count the baseline reaches moves with the fresh items each round (310, 336, 318, 318, 328 of 400) — the ratio, not the count, is the claim.',
      `The mutation gate covers the kernels (${gate.killed} of ${gate.total} mutants killed, including the fold kernel and the fold bars). The page layout and the training scripts are tested by use, not by mutation.`,
    ],
    blueprint: [
      ['0', 'featurize', 'hashed word / character-gram / shape features; one function used at training time and in this tab', 'src/featurize.mjs'],
      ['1', 'femto-commit', 'commit-type expert, 8 classes, one hidden layer', sizes.commit],
      ['2', 'femto-scaffold', 'project-scaffold expert, 8 classes, one hidden layer', sizes.scaffold],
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
