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
  const r1 = JSON.parse(read('rounds/r1/out/RESULT.json')), r2 = JSON.parse(read('rounds/r2/out/RESULT.json')), r3 = JSON.parse(read('rounds/r3/out/RESULT.json')), DG = JSON.parse(read('out/DIAGNOSTICS.json'));
  const pctS = (x) => (100 * x).toFixed(1) + '%';
  const c1 = result.verdicts.find((v) => v.id === 'C1').value, c2 = result.verdicts.find((v) => v.id === 'C2').value;
  const dg = (k) => DG[Object.keys(DG).find((x) => x.startsWith(k))];
  const fl = (l, m) => fit[l].flat[m].test, hd = (l) => fit[l].shipped.test;
  const data = {
    femtos: Object.fromEntries(['commit', 'scaffold', 'config'].map((l) => [l, b64(`out/femtos/${l}.fmt`)])),
    taus: result.taus, sheet: sheetData, frontier, result: { ...result, builds: undefined },
    gpu,
    diag: JSON.parse(read('out/DIAGNOSTICS.json')),
    rounds: [r1, r2, r3, result].map((x, i) => ({
      name: ['Round 1 (kept)', 'Round 2 (kept)', 'Round 3 (kept)', 'Round 4 (this page)'][i], swarm: x.metrics.swarm.correct, frontier: x.metrics.frontier.correct,
      c1: x.verdicts.find((v) => v.id === 'C1').value, c1pass: x.verdicts.find((v) => v.id === 'C1').pass,
      c2: x.verdicts.find((v) => v.id === 'C2').value, c2pass: x.verdicts.find((v) => v.id === 'C2').pass,
      what: ['roberta-base teachers; template-written scaffold briefs; confidence floor at 35%; test from 3 repos / 126 manifests / 96 hand-written briefs',
        'roberta-large teachers (config: base); scaffold briefs written by an open-weight model on the GPU; floor only where a guess is almost surely wrong; every test item fresh; frontier baseline re-run blind',
        'a NATURAL pool for the scaffold femto (real PyPI / npm / GitHub descriptions, teacher-labelled within each ecosystem) + a natural validation set; round-2 repos join commit training; every test item fresh again (8 new repos, new packages, 96 new briefs); frontier baseline re-run blind',
        'the FEMTO changes, nothing else on the model side: a hidden layer (FMT2, ReLU units, int8) and character 3/4-grams in the featurizer, each re-gated by mutation from scratch; same data, same teacher recipe, same bars; every test item fresh again (8 new repos, new packages, 96 new briefs); frontier baseline re-run blind'][i],
    })),
    gapnote: [
      `Round 4 missed again: ${pctS(c1)} of the frontier model's decisions (${result.metrics.swarm.correct} against ${result.metrics.frontier.correct}) against a bar of 85%. The bar was not moved and no earlier round was erased. The four rounds read 71.3%, 74.4%, 76.1%, ${pctS(c1)}. Whole builds exactly right (C2) rose from 4.5% to ${pctS(c2)} of the frontier's — still far under 70%.`,
      `What the femto-level change did, measured like-for-like on this round's own fresh test (same data, same recipes, same featurizer, each pick made on validation only): the hidden-layer femto against the flat femto format of rounds 1-3 (here given the same character features) scored ${pctS(hd('scaffold'))} against ${pctS(fl('scaffold', 'bestDistill'))} on the scaffold lane, ${pctS(hd('commit'))} against ${pctS(fl('commit', 'bestDistill'))} on the commit lane, and ${pctS(hd('config'))} against ${pctS(fl('config', 'bestHard'))} on the config lane. Before the seal, on validation alone, character grams added about 1.6 points to the scaffold femto and the hidden layer a point more; a 4-bit variant (twice the buckets for the same bytes) was worse and was dropped. The change was real on the scaffold lane and almost nothing on the commit lane.`,
      `Where the gap is now (after the fact; same 400 decisions): swapping only the commit femto for its GPU teacher would give ${dg('commit').correct} (${pctS(dg('commit').ratio)}) — that one swap alone would clear the bar; swapping the scaffold femto gives ${dg('scaffold').correct}; swapping the config femto would make it worse (${dg('config').correct}), because the femto matches the exact validator (100%) where its teacher does not (${pctS(result.teacher.config.test_acc)}). All three teachers answering directly, with no size limit and no gate, would score ${dg('all three').correct} of 400 — ${pctS(dg('all three').ratio)} (round 2: 86.6%, round 3: 86.8%). The bar sits at the ceiling of the unshrunk models.`,
      `So the honest final for this build: a genuine femto-level fix — a hidden layer and character features, both mutation-gated with nothing baselined — made the scaffold femto about 8 points better and moved C2 from 4.5% to ${pctS(c2)}, but C1 stays red. The commit lane is what is left: the femto reads ${pctS(result.laneStats.commit.femtoRaw)} of maintainers' commit types, its teacher ${pctS(result.teacher.commit.test_acc)}, the frontier model ${pctS(result.laneStats.commit.frontier)}; the labels themselves are noisy. The open-ended generator slot (vertex 7) is still not loaded and was not used to buy the number.`,
    ],
    limits: [
      'Three lanes only (commit type, scaffold, config shape) and one small defined build. This is a proof of the split, not a dev-shop.',
      'The open-ended generator slot (vertex 7, the 10%) is not loaded. Anything the gate refuses is deferred and scored as a miss — conservative, not hidden.',
      'The commit lane is the weakest: real maintainer labels are noisy (the same message could honestly carry several types), and it is the only lane where the independent check is just a confidence floor — which, since round 2, is set so low that it refuses nothing there. That lane therefore accepts many wrong answers (see the gate line).',
      'Scaffold training text is a mix of model-written briefs and real project descriptions (README-style, not requests); the test briefs are written by the frontier model. Real customer briefs will be stranger. Expect a drop.',
      'The config lane is decidable by an exact validator; the femto only has to agree with it, and the gate re-runs the validator, so it can only refuse, never mis-pass. That is the design — but it also means this lane shows the gate\'s value more than the femto\'s.',
      'The frontier baseline is one model family, answering blind, once per round. It was not given the femtos\' training data. A different or better-prompted baseline would move the ratio. The count the baseline reaches moves with the fresh items each round (310, 336, 318, 318 of 400) — the ratio, not the count, is the claim.',
      `The mutation gate covers the kernels (${gate.killed} of ${gate.total} mutants killed). The page layout and the training scripts are tested by use, not by mutation.`,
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
