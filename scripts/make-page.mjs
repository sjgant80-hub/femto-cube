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
  const r1 = JSON.parse(read('rounds/r1/out/RESULT.json')), r2 = JSON.parse(read('rounds/r2/out/RESULT.json')), DG = JSON.parse(read('out/DIAGNOSTICS.json'));
  const pctS = (x) => (100 * x).toFixed(1) + '%';
  const data = {
    femtos: Object.fromEntries(['commit', 'scaffold', 'config'].map((l) => [l, b64(`out/femtos/${l}.fmt`)])),
    taus: result.taus, sheet: sheetData, frontier, result: { ...result, builds: undefined },
    gpu,
    diag: JSON.parse(read('out/DIAGNOSTICS.json')),
    rounds: [r1, r2, result].map((x, i) => ({
      name: ['Round 1 (kept)', 'Round 2 (kept)', 'Round 3 (this page)'][i], swarm: x.metrics.swarm.correct, frontier: x.metrics.frontier.correct,
      c1: x.verdicts.find((v) => v.id === 'C1').value, c1pass: x.verdicts.find((v) => v.id === 'C1').pass,
      c2: x.verdicts.find((v) => v.id === 'C2').value, c2pass: x.verdicts.find((v) => v.id === 'C2').pass,
      what: ['roberta-base teachers; template-written scaffold briefs; confidence floor at 35%; test from 3 repos / 126 manifests / 96 hand-written briefs',
        'roberta-large teachers (config: base); scaffold briefs written by an open-weight model on the GPU; floor only where a guess is almost surely wrong; every test item fresh; frontier baseline re-run blind',
        'a NATURAL pool for the scaffold femto (real PyPI / npm / GitHub descriptions, teacher-labelled within each ecosystem) + a natural validation set; round-2 repos join commit training; every test item fresh again (8 new repos, new packages, 96 new briefs); frontier baseline re-run blind'][i],
    })),
    gapnote: [
      `Round 3 missed again: ${pctS(result.verdicts.find((v) => v.id === 'C1').value)} of the frontier model's decisions against a bar of 85%. The bar was not moved and rounds 1 and 2 were not erased. The three rounds read 71.3%, 74.4%, ${pctS(result.verdicts.find((v) => v.id === 'C1').value)}.`,
      `The natural pool did what it was meant to on the scaffold lane — the femto's raw accuracy on fresh briefs rose from 76% (round 2) to ${pctS(result.laneStats.scaffold.femtoRaw)} — but its teacher gets ${pctS(result.teacher.scaffold.test_acc)}, so the femto still loses about a sixth of the briefs its teacher gets right. Wider text helped; it did not close the gap.`,
      `The commit lane fell on this round's fresh repos (femto ${pctS(result.laneStats.commit.femtoRaw)}, frontier ${pctS(result.laneStats.commit.frontier)}, large teacher ${pctS(result.teacher.commit.test_acc)}): maintainers' labels are noisy and a different set of repos moves every number.`,
      `If the three GPU teachers themselves answered (no size limit, no gate) they would score ${DG['all three femtos -> their teachers (what the GPU models would score with no size limit)'].correct} of 400 — ${pctS(DG['all three femtos -> their teachers (what the GPU models would score with no size limit)'].ratio)} — in round 2 it was 86.6%. The bar sits at the ceiling of what the unshrunk models do, and the three-kilobyte versions land 10 points below the teachers every time. More data and better teachers cannot cross that: the femto itself (a hashed bag-of-words table) is the limit.`,
      'What a round 4 would have to change, if there is one: the femto, not its data — a richer 20 KB model (hidden layer or character features; a kernel change that needs its own mutation gate), and/or the commit lane routed to the open-ended generator slot (vertex 7), which this build does not load. Or a different claim, sealed fresh. Not a fourth pool.',
    ],
    limits: [
      'Three lanes only (commit type, scaffold, config shape) and one small defined build. This is a proof of the split, not a dev-shop.',
      'The open-ended generator slot (vertex 7, the 10%) is not loaded. Anything the gate refuses is deferred and scored as a miss — conservative, not hidden.',
      'The commit lane is the weakest: real maintainer labels are noisy (the same message could honestly carry several types), and it is the only lane where the independent check is just a confidence floor — which, since round 2, is set so low that it refuses nothing there. That lane therefore accepts many wrong answers (see the gate line).',
      'Scaffold training text is a mix of model-written briefs and real project descriptions (README-style, not requests); the test briefs are written by the frontier model. Real customer briefs will be stranger. Expect a drop.',
      'The config lane is decidable by an exact validator; the femto only has to agree with it, and the gate re-runs the validator, so it can only refuse, never mis-pass. That is the design — but it also means this lane shows the gate\'s value more than the femto\'s.',
      'The frontier baseline is one model family, answering blind, once per round. It was not given the femtos\' training data. A different or better-prompted baseline would move the ratio. The count the baseline reaches moves with the fresh items each round (310, 336, 318 of 400) — the ratio, not the count, is the claim.',
      `The mutation gate covers the kernels (${gate.killed} of ${gate.total} mutants killed). The page layout and the training scripts are tested by use, not by mutation.`,
    ],
    blueprint: [
      ['0', 'featurize', 'hashed word / shape features; one function used at training time and in this tab', 'src/featurize.mjs'],
      ['1', 'femto-commit', 'commit-type expert, 8 classes', sizes.commit],
      ['2', 'femto-scaffold', 'project-scaffold expert, 8 classes', sizes.scaffold],
      ['3', 'template', 'scaffold + types → file list + changelog (rules)', 'src/emit.mjs'],
      ['4', 'femto-config', 'config-shape expert, 9 classes', sizes.config],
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
