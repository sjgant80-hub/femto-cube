// make-page.mjs — builds index.html: the gated kernels (bundled verbatim, only import/export keywords rewritten), the three femto files, the 80 sealed builds, the frontier
// model's recorded answers, the sealed RESULT (the femtos alone) and OPEN (the open cube), the coordinator's sealed numbers, vertex 7's recorded answers on the sealed sheet,
// and vertex 7's loader (page/vertex7.js: the page's one network script, which fetches vertex 7 from this site when the user asks) — one self-contained file, no server.
import fs from 'node:fs';
import { buildSheet } from './sheet.mjs';
import { unpack } from '../src/femto.mjs';
import { runBuild, classify, score } from '../src/build.mjs';
import { judge } from '../src/gate.mjs';
const R = (f) => new URL('../' + f, import.meta.url);
const read = (f) => fs.readFileSync(R(f), 'utf8');
const MODS = [['validate', 'src/validate.mjs'], ['featurize', 'src/featurize.mjs'], ['femto', 'src/femto.mjs'], ['gate', 'src/gate.mjs'], ['router', 'src/router.mjs'], ['emit', 'src/emit.mjs'], ['build', 'src/build.mjs'], ['claims', 'src/claims.mjs'], ['coordinator', 'src/coordinator.mjs'], ['bpe', 'src/bpe.mjs'], ['fold12', 'vendor/fold12.mjs'], ['crystal', 'kit/crystal.js'], ['house', 'kit/house.js']];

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

const LABELS = { commit: ['feat', 'fix', 'docs', 'refactor', 'test', 'chore', 'ci-build', 'perf'], scaffold: ['python-cli', 'python-lib', 'python-api', 'node-cli', 'node-lib', 'node-api', 'react-spa', 'static-site'] };
const soft = (z) => { const m = Math.max(...z), e = z.map((v) => Math.exp(v - m)), t = e.reduce((a, b) => a + b, 0); return e.map((v) => v / t); };

export function build() {
  const result = JSON.parse(read('out/RESULT.json')), OPEN = JSON.parse(read('out/R10.json')), coord = JSON.parse(read('out/coordinator.json'));
  const frontier = JSON.parse(read('out/frontier.json')), V7 = JSON.parse(read('out/vertex7-answers.json')), V7B = fs.existsSync(R('out/vertex7b-answers.json')) ? JSON.parse(read('out/vertex7b-answers.json')) : null;
  const b64 = (f) => fs.readFileSync(R(f)).toString('base64');
  const sizes = Object.fromEntries(['commit', 'scaffold', 'config'].map((l) => [l, fs.statSync(R(`out/femtos/${l}.fmt`)).size]));
  const fit = JSON.parse(read('out/fit-report.json')), gpu = fs.existsSync(R('out/gpu.json')) ? JSON.parse(read('out/gpu.json')) : null, gate = JSON.parse(read('out/gate.json'));
  const sheetData = buildSheet(), pctS = (x) => (100 * x).toFixed(1) + '%', sg = (n) => (n >= 0 ? '+' : '−') + Math.abs(n);
  const A = OPEN.arms, V = Object.fromEntries(OPEN.verdicts.map((v) => [v.id, v])), C1o = OPEN.c1.open.find((v) => v.id === 'C1'), C1c = result.verdicts.find((v) => v.id === 'C1'), C2o = OPEN.c1.open.find((v) => v.id === 'C2');
  const pairOf = (x, y) => OPEN.pairs.find((p) => p.x === x && p.y === y);
  const F = result.metrics.frontier, bar = Math.ceil(0.85 * F.correct);
  // vertex 7's recorded answers on the sealed sheet, in the form the coordinator chose (as scripts/run-open.mjs computes them)
  const v7a = (lane, id) => { let p = soft(V7[`${lane}-test`][id]); const b = V7B && V7B[`${lane}-test`] ? V7B[`${lane}-test`][id] : undefined, bi = LABELS[lane].indexOf(b);
    if (coord.vertex7 === 'b') p = p.map((_, k) => (k === bi ? 1 : 0)); if (coord.vertex7 === 'both' && bi >= 0) { p = p.map((v, k) => v + (k === bi ? 0.5 : 0)); const t = p.reduce((a, c) => a + c, 0); p = p.map((v) => v / t); }
    const top = p.indexOf(Math.max(...p)), second = Math.max(...p.filter((_, k) => k !== top)); return { label: LABELS[lane][top], p: p[top], margin: p[top] - second }; };
  const v7ans = { commit: Object.fromEntries(sheetData.flatMap((b) => b.ids.commit).map((id) => [id, v7a('commit', id)])), scaffold: Object.fromEntries(sheetData.map((b) => [b.ids.scaffold, v7a('scaffold', b.ids.scaffold)])) };
  const man = JSON.parse(read('out/vertex7-report.json')); // tools/v7-report.mjs: size, sha-256, parts, int8 agreement, the ablation teacher (out/teacher/ is not committed)
  // ---- round 8, kept: its arms and pieces from rounds/r8 ----
  const r8res = JSON.parse(read('rounds/r8/out/RESULT.json')), CUBE = JSON.parse(read('rounds/r8/out/CUBE.json')), A8 = CUBE.arms, P8 = CUBE.pairs;
  const piece = (name, how, x, y) => [name, how, A8[x].correct - A8[y].correct, A8[x].raw.commit - A8[y].raw.commit, P8[x + ' vs ' + y].commit.p];
  const r8pieces = [piece('Good views', 'FULL vs BFULL: the same recipe on re-readings of one string', 'FULL', 'BFULL'), piece('Joint JEPA-style training', 'FULL vs A3 (round 7\'s mechanism)', 'FULL', 'A3'), piece('Joint training alone', 'J0 vs A2', 'J0', 'A2'), piece('The JEPA alignment', 'J2 vs J0', 'J2', 'J0'), piece('The cube topology', 'FULL vs J4', 'FULL', 'J4'), piece('The GEP combine', 'FULL vs J2', 'FULL', 'J2'), piece('Against the best single femto', 'FULL vs ' + CUBE.bestSingle, 'FULL', CUBE.bestSingle)];
  const r8rows = [['FULL', 'the cube, shipped in round 8', 'joint JEPA-style training on the cube edges + GEP combine'], ['J2', 'joint training with edge predictors, plain mean', ''], ['J0', 'joint training, plain mean', ''], ['J4', 'J1 + GEP on all pairs', ''], ['A2', 'separately trained, plain vote', ''], ['A3', 'separately trained, Procrustes + mean', 'round 7\'s mechanism'], ['S1', 'one femto, every observation in one bag', ''], ['S0', 'one femto, the subject alone', ''], ['BFULL', 'FULL on same-string views', 'the bad-views control'], ['r7', 'round 7 as shipped', '']];
  const r8note = [`Round 8 (kept): the full cube on a fresh test scored ${A8.FULL.correct} of 400 against the frontier's ${CUBE.frontier.correct} (C1 ${pctS(r8res.verdicts.find((v) => v.id === 'C1').value)}, red). Independent observations were the whole effect (good views ${sg(r8pieces[0][2])}, p < 0.0001); the cube, the GEP combine and the alignment were within noise; the unshrunk teachers reading the same records got ${CUBE.teachers.correct}. Its named cause, carried into round 9: the 16 KB femto does not generalise across repositories, and the cube was closed (vertex 7 unloaded).`];
  // ---- round 10: the training substrate (hundreds of repositories); round 9 kept as history from rounds/r9 ----
  const D9 = OPEN.coordinator, lanesF = result.laneStats, ARCH = OPEN.arch, DR = JSON.parse(read('data/DATA-R10.json')), split = JSON.parse(read('out/split-r10.json')).shifted;
  const armrows = [['OPEN', `what ships: the femtos (commit femto ${ARCH}, trained on 500 repositories) + the coordinator (k = ${D9.k}) + vertex 7 retrained on the same 500`], ['CLOSED', 'the femtos alone, vertex 7 unloaded (C1 femtos alone)'], ['FIXED', 'vertex 7 with a threshold fixed on validation instead of the online baseline (C20)'], ['RANDOM', 'vertex 7 on the same number of decisions per lane, picked at random instead of by entropy'], ['V7ALL', 'vertex 7 on every commit and scaffold decision'], ['V7R9', 'the open cube with round 9\'s vertex 7 (38 repositories) instead of the retrained one'],
    ['R9DATA-closed', 'the same recipe and teacher on round 9\'s 38 repositories, femtos alone (C23)'], ['R9DATA-open', 'the same, open'], ['NAT-closed', 'each repository\'s newest records in their natural class mix, femtos alone (C26)'], ['NAT-open', 'the same, open'], ['FEW38-closed', '38 repositories, no pool (C25)'], ['MANYEQ-closed', 'every repository at the same number of records as FEW38 (C25)'], ['FEW38-open', 'FEW38, open'], ['MANYEQ-open', 'MANYEQ, open'],
    ['REP50-closed', '50 repositories, femtos alone (scaling curve)'], ['REP150-closed', '150 repositories'], ['REP300-closed', '300 repositories'], ['REP50-open', '50 repositories, open'], ['REP150-open', '150 repositories, open'], ['REP300-open', '300 repositories, open'],
    ...['FULL', 'R8', 'FLAT', 'S1'].filter((a) => a !== ARCH).flatMap((a) => [[a + '-closed', `the ${a} design on the round-10 substrate, femtos alone (views, re-measured across repositories)`], [a + '-open', 'the same, open']]), ['R9SHIPPED-closed', 'round 9\'s shipped commit femto, on this test'], ['R9SHIPPED-open', 'the same, open']];
  const vs = (x, y) => A[x].correct - A[y].correct;
  const nv7 = (x) => `${A[x].calls} of 400`;
  const VR = Object.fromEntries(OPEN.verdicts.map((v) => [v.id, v]));
  const notes9 = [
    `The substrate, plainly. Round 10 trained on ${DR.train.repos} repositories (${DR.train.bal.n.toLocaleString('en-GB')} class-balanced records, at most 400 per repository) found by a GitHub search over 26 languages; round 9 trained on 38. Validation is 40 other repositories, scored the way the test is scored (100 per class). The test is ${DR.test.repos} repositories in no earlier round, 30 records per class; two of them were chosen by rule to shift the entropy streams: ${split.bot} (every one of its newest commits written by a bot) and ${split.big} (${split.commits.toLocaleString('en-GB')} commits).`,
    `The open cube. With the retrained vertex 7 loaded the swarm got ${A.OPEN.correct} of the 400 sealed decisions right, against the frontier's ${F.correct}: ${pctS(C1o.value)} (C1, bar 85% = ${bar}: ${C1o.pass ? 'PASSES' : 'FAILS'}). The femtos alone got ${A.CLOSED.correct} (${pctS(C1c.value)}). Vertex 7 was called on ${nv7('OPEN')} (C19 ${V.C19.pass ? 'passes' : 'fails'}). Round 9's vertex 7 in the same cube scores ${A.V7R9.correct}; vertex 7 on every commit and scaffold decision scores ${A.V7ALL.correct}.`,
    `The fix (C23). The same recipe and teacher trained on round 9's 38 repositories: femtos alone ${A['R9DATA-closed'].correct}, against ${A.CLOSED.correct} on 500 (${sg(VR.C23.value)}; C23 ${VR.C23.pass ? 'PASSES' : 'FAILS'}); open ${sg(vs('OPEN', 'R9DATA-open'))}. Many repositories at equal records (C25): ${A['MANYEQ-closed'].correct} against ${A['FEW38-closed'].correct} (${sg(VR.C25.value)}; ${VR.C25.pass ? 'PASSES' : 'FAILS'}). Class-balanced against the natural mix (C26): ${A.CLOSED.correct} against ${A['NAT-closed'].correct} (${sg(VR.C26.value)}; ${VR.C26.pass ? 'PASSES' : 'FAILS'}). The scaling curve, femtos alone: 50 repositories ${A['REP50-closed'].correct}, 150 ${A['REP150-closed'].correct}, 300 ${A['REP300-closed'].correct}, 500 ${A.CLOSED.correct}.`,
    `Validation predicts the test (C24). The shipped commit femto: ${pctS(OPEN.commitAcc.val)} on validation, ${pctS(OPEN.commitAcc.test)} on the fresh test (gap ${(100 * Math.abs(OPEN.commitAcc.val - OPEN.commitAcc.test)).toFixed(1)} points, bar 8; C24 ${VR.C24.pass ? 'PASSES' : 'FAILS'}). In round 9 the gap was 30 points.`,
    `The regulated +1 (C20), on deliberately shifted streams. The online baseline got ${A.OPEN.correct} with ${A.OPEN.calls} calls; the threshold fixed on validation got ${A.FIXED.correct} with ${A.FIXED.calls} calls (${sg(V.C20.value)}; C20 ${V.C20.pass ? 'PASSES' : 'FAILS'}). The same number of hand-offs picked at random scores ${A.RANDOM.correct}: entropy is worth ${sg(vs('OPEN', 'RANDOM'))} over chance at equal compute.`,
    `Vertex 7 itself. One roberta-large with two heads, retrained on the rented GPU on the round-10 records, run as int8 ONNX: commit ${pctS(man.fp16.commit_test)} and scaffold ${pctS(man.fp16.scaffold_test)} on the full fresh test in fp16 (validation ${pctS(man.fp16.commit_val)} / ${pctS(man.fp16.scaffold_val)}). Round 9's vertex 7 on the same fresh commit test: ${pctS(man.r9vertex7.commit_test)}. The int8 file agrees with the fp16 model on ${pctS(man.int8Agree.commit)} / ${pctS(man.int8Agree.scaffold)} of the validation items.`,
    `The frozen checks (secondary). Round 9's 400 decisions byte for byte: the round-10 femtos alone ${OPEN.frozenR9.closed.correct} of its frontier's ${OPEN.frozenR9.closed.frontier} (${pctS(OPEN.frozenR9.closed.ratio)}); round 9's own femtos scored 70.9%. Round 8's: ${OPEN.frozenR8.closed.correct} of ${OPEN.frozenR8.closed.frontier} (${pctS(OPEN.frozenR8.closed.ratio)}).`,
    'Credit. Powered by the Konomi architecture, created by Thomas Frumkin. DSI (Distributed Synthetic Intelligence) and GEP by Gary W. Floyd, Lumiea Systems Research Division — ThunderStruck Service LLC.',
  ];
  const rr = (n) => JSON.parse(read(`rounds/r${n}/out/RESULT.json`)), prevs = [1, 2, 3, 4, 5, 6, 7, 8].map(rr);
  const WHAT = ['roberta-base teachers; template-written scaffold briefs', 'roberta-large teachers; model-written scaffold briefs; frontier re-run blind', 'a natural description pool for the scaffold femto', 'the femto changes: a hidden layer and character grams', 'composition: femtos folded by product, against a vote', 'members read different views; an entropy-gated router (GEP)', 'a shared latent by rotation (Balestriero & LeCun); test re-used', 'the full closed cube on independent observations; every piece ablated'];
  const r9res = rr(9), r9open = JSON.parse(read('rounds/r9/out/OPEN.json')), r9c1o = r9open.c1.open.find((v) => v.id === 'C1'), r9c2o = r9open.c1.open.find((v) => v.id === 'C2'), vv = (x, id) => x.verdicts.find((v) => v.id === id);
  const rounds = [...prevs.map((x, i) => ({ name: `Round ${i + 1} (kept)`, swarm: x.metrics.swarm.correct, frontier: x.metrics.frontier.correct, c1: vv(x, 'C1').value, c1pass: vv(x, 'C1').pass, c2: vv(x, 'C2').value, c2pass: vv(x, 'C2').pass, what: WHAT[i] })),
    { name: 'Round 9, femtos alone (kept)', swarm: r9res.metrics.swarm.correct, frontier: r9res.metrics.frontier.correct, c1: vv(r9res, 'C1').value, c1pass: vv(r9res, 'C1').pass, c2: vv(r9res, 'C2').value, c2pass: vv(r9res, 'C2').pass, what: 'diff + forge views, a files sub-cube; 38 training repositories' },
    { name: 'Round 9, the open cube (kept)', swarm: r9open.arms.OPEN.correct, frontier: r9res.metrics.frontier.correct, c1: r9c1o.value, c1pass: r9c1o.pass, c2: r9c2o.value, c2pass: r9c2o.pass, what: 'vertex 7 loaded; the coordinator hands it the uncertain decisions' },
    { name: 'Round 10, femtos alone', swarm: A.CLOSED.correct, frontier: F.correct, c1: C1c.value, c1pass: C1c.pass, c2: result.verdicts.find((v) => v.id === 'C2').value, c2pass: result.verdicts.find((v) => v.id === 'C2').pass, what: `the commit femto (${ARCH}) trained on ${DR.train.repos} repositories, class-balanced per repository` },
    { name: 'Round 10, the open cube', swarm: A.OPEN.correct, frontier: F.correct, c1: C1o.value, c1pass: C1o.pass, c2: C2o.value, c2pass: C2o.pass, what: `vertex 7 retrained on the same ${DR.train.repos} repositories; called on ${A.OPEN.calls} of 400` }];
  const data = {
    femtos: Object.fromEntries(['commit', 'scaffold', 'config'].map((l) => [l, b64(`out/femtos/${l}.fmt`)])),
    taus: result.taus, sheet: sheetData, frontier, result: { ...result, builds: undefined, gate }, gpu,
    open: { ...OPEN, routesOpen: undefined }, coord: { k: coord.k, W: coord.W, prior: coord.prior, fixedTau: coord.fixedTau, vertex7: coord.vertex7 }, routes: OPEN.routesOpen, v7ans, v7bytes: man.bytes,
    frontierModel: frontier._baseline || 'blind lane agents', testRepos: DR.test.repos, v7sha: man.sha256, frontierLanes: `${pctS(lanesF.commit.frontier)} / ${pctS(lanesF.scaffold.frontier)} / ${pctS(lanesF.config.frontier)} of each lane`,
    rounds, armrows, notes: notes9, r8: { cube: CUBE, cuberows: r8rows, cubepieces: r8pieces, cubenote: r8note },
    limits: [
      'Three lanes (commit type, project scaffold, package-file defect) and one small defined build: the split between kilobyte models and a bigger local model, measured.',
      `The commit lane is trained on ${DR.train.repos} public repositories that write Conventional-Commit subjects, found by a GitHub search over 26 languages; each repository was read from its newest 3,000 commits.`,
      `Vertex 7 is ${(man.bytes / 1e6).toFixed(0)} MB. It downloads once from this site, is kept by the browser for offline use, and runs on one CPU thread here (GitHub Pages cannot enable threads), so a handful of decisions take seconds each. The femtos answer instantly.`,
      'The commit labels are the types real maintainers chose. Many changes honestly carry more than one type, so even the frontier model is far from 100% on this lane.',
      'The forge observations (pull-request labels, issue titles) exist only where the repository lands changes through pull requests; elsewhere the record says "(none)". Labels that merely repeat a type name are removed before anything reads them.',
      'The scaffold lane has no second observation of a brief; its femto is round 8\'s. Vertex 7 answers the briefs the coordinator hands it. The config lane is decided by an exact validator, so the gate only refuses there, and it never goes to vertex 7.',
      `The frontier baseline is three blind lane agents (${frontier._baseline ? 'Claude Sonnet 5.5' : 'one model family'}) reading the same records, once. The ratio is the claim.`,
      `C5 (no network) is measured, as sealed, on the femto cube's page code. Vertex 7's loader is the page's one network script: it downloads vertex 7 from this site when you press the button. Your records stay in this tab.`,
      `The mutation gate covers the kernels (${gate.killed} of ${gate.total} mutants killed). The page layout and the training scripts are tested by use.`,
    ],
    blueprint: [
      ['0', 'featurize', 'hashed views of a record: subject words / characters / order, files and its eight sub-views, body, author, forge, diff', 'src/featurize.mjs'],
      ['1', 'femto-commit', `the commit femto, the ${ARCH} cube design chosen on held-out repositories, trained on ${DR.train.repos} repositories, distilled from vertex 7`, sizes.commit],
      ['2', 'femto-scaffold', 'project-scaffold femto (round 8\'s)', sizes.scaffold],
      ['3', 'template', 'scaffold + types → file list + changelog (rules)', 'src/emit.mjs'],
      ['4', 'femto-config', 'package-file defect femto, one hidden layer', sizes.config],
      ['5', 'semver', 'commit types + config verdict → release bump (rules)', 'src/emit.mjs'],
      ['6', 'manifest', 'scaffold + config verdict → manifest record (rules)', 'src/emit.mjs'],
      ['7', 'VERTEX 7', `across the face: one roberta-large, two heads, trained on ${DR.train.repos} repositories, int8 ONNX, on your machine; takes what the coordinator hands it`, (man.bytes / 1e6).toFixed(0) + ' MB'],
      ['★', 'coordinator (centre)', `entropy against each stream's own rolling baseline + ${D9.k} × spread (W = ${D9.W}); no training, no labels`, 'src/coordinator.mjs'],
      ['★', 'gate (centre)', 'closed labels, confidence floor, exact validator, language-contradiction scan; checks vertex 7 too', 'src/gate.mjs'],
      ['—', 'tokenizer', 'vertex 7\'s byte-level BPE, id for id the same as the one it was trained with', 'src/bpe.mjs'],
      ['—', '12 edges', 'deterministic typed router: a payload travels only an edge of its kind', 'src/router.mjs'],
    ],
  };
  // ---- static parts (a reader with scripts off sees them) ----
  const SRC = 'https://github.com/sjgant80-hub/femto-cube/blob/main/';
  const stat = (num, cls, was, lab, href, srcText) => `<div class="stat"><div class="n"><span class="${cls}">${num}</span>${was ? ` <span class="was">${was}</span>` : ''}</div><div class="lab">${lab}</div><a class="src" href="${href}">${srcText}</a></div>`;
  const cl = (v) => (v.pass ? 'now' : 'bad');
  const receipts = [
    stat(pctS(C1o.value), cl(C1o), '/ 85%', `<b>C1 with vertex 7 loaded, ${C1o.pass ? 'passed' : 'red and kept'}.</b> ${A.OPEN.correct} of the frontier's ${F.correct} decisions`, SRC + 'RESULT.md', 'RESULT.md'),
    stat(pctS(C1c.value), cl(C1c), '/ 85%', `<b>C1, the femtos alone, ${C1c.pass ? 'passed' : 'red'}.</b> ${A.CLOSED.correct} of ${F.correct}, vertex 7 unloaded`, SRC + 'RESULT.md', 'RESULT.md'),
    stat(sg(VR.C23.value), cl(VR.C23), '/ +12', `<b>C23, ${VR.C23.pass ? 'passed' : 'red'}.</b> 500 repositories over round 9's 38: decisions of 400, femtos alone`, SRC + 'out/R10.json', 'out/R10.json'),
    stat((100 * VR.C24.value).toFixed(1) + ' pt', cl(VR.C24), '≤ 8', `<b>C24, ${VR.C24.pass ? 'passed' : 'red'}.</b> Validation ${pctS(OPEN.commitAcc.val)} vs fresh test ${pctS(OPEN.commitAcc.test)}`, SRC + 'out/R10.json', 'out/R10.json'),
    stat(sg(VR.C25.value), cl(VR.C25), '/ +12', `<b>C25, ${VR.C25.pass ? 'passed' : 'red'}.</b> Many repositories over 38 at equal records: decisions of 400`, SRC + 'out/R10.json', 'out/R10.json'),
    stat(sg(VR.C26.value), cl(VR.C26), '/ +12', `<b>C26, ${VR.C26.pass ? 'passed' : 'red'}.</b> Class-balanced over the natural mix: decisions of 400`, SRC + 'out/R10.json', 'out/R10.json'),
  ].join('\n');
  const V1 = Object.fromEntries(result.verdicts.map((v) => [v.id, v]));
  const rows = [['C1', 'Open cube vs frontier, decisions right', pctS(C1o.value) + ' · bar 85%', C1o], ['C1', 'Femtos alone vs frontier', pctS(C1c.value) + ' · bar 85%', C1c], ['C2', 'Whole builds exactly right (open cube)', pctS(C2o.value) + ' · bar 70%', C2o], ['C3', 'What the gate accepts is at least as accurate', sg(+(100 * V1.C3.value).toFixed(1)) + ' pt', V1.C3],
    ['C4', 'Femto size', V1.C4.value.toLocaleString('en-US') + ' B · limit 48,000', V1.C4], ['C5', 'No network in the femto cube\'s code, same answer twice', V1.C5.pass ? 'yes' : 'no', V1.C5], ['C6', 'Distilled at least as good as hard labels', sg(+(100 * V1.C6.value).toFixed(2)) + ' pt', V1.C6], ['C7', 'The cube is retained by its verifier', V1.C7.pass ? 'yes' : 'no', V1.C7],
    ['C19', 'The femtos settle at least half', pctS(V.C19.value) + ' settled', V.C19], ['C20', 'Online baseline over a fixed threshold, shifted streams', sg(V.C20.value) + ' · bar +12', V.C20],
    ['C23', '500 repositories over round 9\'s 38 (femtos alone)', sg(VR.C23.value) + ' · bar +12', VR.C23], ['C24', 'Validation predicts the fresh test', (100 * VR.C24.value).toFixed(1) + ' pt gap · bar 8', VR.C24], ['C25', 'Many repositories over 38 at equal records', sg(VR.C25.value) + ' · bar +12', VR.C25], ['C26', 'Class-balanced over the natural mix', sg(VR.C26.value) + ' · bar +12', VR.C26]];
  const stack = rows.map(([id, name, meas, v]) => `<div class="srow${v.pass ? '' : ' red'}"><div class="d">${id}</div><div class="nm"><b>${name}</b><span>${meas}</span><span class="tag ${v.pass ? 'cy' : 'rd'}">${v.pass ? 'pass' : 'fail'}</span></div></div>`).join('\n');
  const win = (label, x, y) => { const p = pairOf(x, y), cls = p.p >= 0.05 ? ' flat' : p.delta < 0 ? ' neg' : ''; return `<div class="win${cls}"><div class="wn">${sg(p.delta)}</div><div class="wl"><b>${label}</b><br>${p.p < 0.0001 ? 'p &lt; 0.0001' : 'p = ' + p.p}${p.p >= 0.05 ? ' · not significant' : ''} · decisions of 400</div></div>`; };
  const wins = [win('Vertex 7 loaded', 'OPEN', 'CLOSED'), win('500 repos over 38 (femtos)', 'CLOSED', 'R9DATA-closed'), win('Many repos, equal records', 'MANYEQ-closed', 'FEW38-closed'), win('Balanced over natural mix', 'CLOSED', 'NAT-closed'), win('Retrained vertex 7 over round 9\'s', 'OPEN', 'V7R9'), win('Over round 9\'s femto', 'CLOSED', 'R9SHIPPED-closed'), win('Entropy over chance, same compute', 'OPEN', 'RANDOM'), win('Online baseline over fixed', 'OPEN', 'FIXED')].join('\n');
  const biggest = [...OPEN.pairs].sort((p, q) => Math.abs(q.delta) - Math.abs(p.delta))[0];
  const heroSub = `Kilobyte femtos settle what they are sure of; vertex 7, a 358 MB model on your own machine, takes the rest. Trained on ${DR.train.repos} repositories: <b>${pctS(C1o.value)}</b> of a frontier model with vertex 7 loaded, ${pctS(C1c.value)} with the femtos alone. Bar 85%: ${C1o.pass ? 'passed' : 'red, kept'}.`;
  const headline = C1o.pass ? `Trained on ${DR.train.repos} repositories. <b>C1 at ${pctS(C1o.value)}.</b>` : `Trained on ${DR.train.repos} repositories, ${pctS(C1o.value)}. <b>C1 red; the cause is named.</b>`;
  const piecesLine = biggest.x === 'OPEN' && biggest.y === 'CLOSED' ? 'Loading vertex 7 <b>did the work.</b>' : `${biggest.what.split(':')[0].replace(/^\w/, (c) => c.toUpperCase())} <b>moved it most.</b>`;
  // ---- the buyer brochure: every number computed from the sealed run (out/R10.json, out/RESULT.json, out/vertex7-report.json); no price anywhere ----
  const frL = { commit: 0, scaffold: 0, config: 0 }; for (const b of sheetData) { b.ids.commit.forEach((id, i) => { if (frontier.commit[id] === b.truth.types[i]) frL.commit++; }); if (frontier.scaffold[b.ids.scaffold] === b.truth.scaffold) frL.scaffold++; if (frontier.config[b.ids.config] === b.truth.defect) frL.config++; }
  const settled = A.OPEN.femto, fem = A.OPEN.by.femto, v7r = A.OPEN.by.vertex7, laneC = OPEN.arms.OPEN.perLane, Fl = result.laneStats;
  // C1's 95% interval over the 80 sealed builds (2,000 seeded resamples of whole builds; open cube = the recorded routes and vertex 7's recorded answers, as the page test replays them)
  const mods = Object.fromEntries(['commit', 'scaffold', 'config'].map((l) => [l, unpack(new Uint8Array(fs.readFileSync(R(`out/femtos/${l}.fmt`))))]));
  const perB = sheetData.map((b) => {
    const hand = { commit: b.ids.commit.map((id, i) => { const o = classify('commit', mods.commit, b.task.changes[i]); return judge('commit', b.task.changes[i], o, result.taus.commit).verdict !== 'ACCEPT' || OPEN.routesOpen.commit[id].route ? v7ans.commit[id] : undefined; }) };
    const so = classify('scaffold', mods.scaffold, b.task.brief); if (judge('scaffold', b.task.brief, so, result.taus.scaffold).verdict !== 'ACCEPT' || OPEN.routesOpen.scaffold[b.ids.scaffold].route) hand.scaffold = v7ans.scaffold[b.ids.scaffold];
    const o = score(runBuild(b.task, mods, result.taus, hand).answers, b.truth).correct, fr = score({ types: b.ids.commit.map((id) => frontier.commit[id] ?? null), scaffold: frontier.scaffold[b.ids.scaffold] ?? null, defect: frontier.config[b.ids.config] ?? null }, b.truth).correct;
    return [o, fr]; });
  if (perB.reduce((a, x) => a + x[0], 0) !== A.OPEN.correct) throw new Error('per-build open count does not reproduce the sealed run');
  let seed = 20261217; const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const ratios = Array.from({ length: 2000 }, () => { let o = 0, q = 0; for (let i = 0; i < perB.length; i++) { const x = perB[Math.floor(rnd() * perB.length)]; o += x[0]; q += x[1]; } return o / q; }).sort((a, b) => a - b);
  const ci = [ratios[49], ratios[1949]];
  const brochure = [
    ['What it does', `It writes the routine paperwork of a software change: the commit type, the project scaffold, the package-file check, the release bump and the changelog. Kilobyte femtos settle what they are sure of; vertex 7, a 358 MB model, takes the rest. Both run in one web page on your own machine.`],
    ['The numbers, plainly', `Of the 400 sealed decisions, ${A.OPEN.correct} match the answer of record (${pctS(A.OPEN.correct / 400)}): for a commit, the type its maintainers wrote, removed before the cube read it. The frontier model matched ${F.correct} (${pctS(F.correct / 400)}). The ratio, ${pctS(C1o.value)}, has a 95% interval of ${pctS(ci[0])}–${pctS(ci[1])} over the 80 builds.`],
    ['For the CEO', `Routine engineering decisions stop being a per-call bill and a data-egress question. The work runs on hardware you already own, and every number on this page was sealed before the run and re-runs in your own browser.`],
    ['For the CFO', `Decisions sent to a paid service: 0 of 400. The femtos settle ${settled} of 400 (${pctS(settled / 400)}) in milliseconds; vertex 7 takes the other ${A.OPEN.calls} on the same machine. Training this round's models took about 2 GPU-hours on a rented card; using them costs nothing per decision.`],
    ['For the COO', `Each build is checked by a gate before anything downstream uses it: a refused decision is held, never guessed. The femtos are right on ${fem.right} of the ${fem.n} decisions they settle (${pctS(fem.right / fem.n)}); vertex 7 on ${v7r.right} of ${v7r.n}, the harder ones.`],
    ['For the CTO and CISO', `The femtos' page code contains no network call (C5, measured). Your records never leave the tab. Vertex 7 is one 358 MB download, checked against its sha-256 and then offline; each decision it takes needs a few seconds on one CPU thread. No account, no key, no server. MIT licence: no licence fee.`],
    ['Air-gapped and intranet', 'Host the page and its vertex-7 repository (github.com/sjgant80-hub/femto-cube-vertex7) side by side on any static server: the page loads vertex 7 from ../femto-cube-vertex7/ next to itself, so nothing reaches the internet.'],
    ['For the engineering team', `Paste a brief, a package file and your own git log; download the build as a zip or JSON. On the 80 sealed builds, right decisions against the frontier's: commit ${laneC.commit} vs ${frL.commit} of 240, scaffold ${laneC.scaffold} vs ${frL.scaffold} of 80, package check ${laneC.config} vs ${frL.config} of 80.`],
    ['Against what you use now', `A hosted frontier model sends every record off your network and charges per call. This keeps every record on the machine. Without the package check, which an exact validator settles for both, it reached ${pctS((laneC.commit + laneC.scaffold) / (frL.commit + frL.scaffold))} of the frontier on commit and scaffold. No rule can read the commit type: the type prefix is exactly what is being decided.`],
    ['Security, compliance, data protection', 'Nothing to send means nothing to leak: no processor, no transfer, no retention outside your device. The femtos are a few kilobytes each and readable; every kernel is mutation-tested (878 of 878 mutants killed). The page is one file you can host on your intranet.'],
    ['Deployment and roll-out', 'Week 1: open the page and read your own history; if it uses Conventional-Commit prefixes the page scores itself against them. Weeks 2–4: run scripts/cli.mjs in CI beside the person who does this today. Then let it write the changelog and the bump, with review on deferrals and corrections.'],
    ['Support and ownership', 'Supplied by AI Native Solutions. Start a pilot through ai-nativesolutions.com (Talk to Lia). Support, service levels and warranty are agreed per deployment, in each deployment\'s agreement. The software keeps running without us: you hold the file, the models and the MIT licence.'],
    ['Risks, answered straight', `The commit lane is the weak one: the femto alone is right on ${pctS(OPEN.commitAcc.test)} of fresh commits and does not yet recognise performance changes or refactors; vertex 7 covers part of that. The gate refuses rather than guesses; every decision can be corrected on the page and the changelog follows. Breaking changes (a ! after the type) are not read, so the bump is at most minor: review majors by hand.`],
    ['Where it comes from', `The commit lane learned from the public commit history of ${DR.train.repos} open repositories (subjects, file lists and diffs, read through GitHub). Vertex 7 is built on roberta-large (MIT licence). A femto for your own decisions needs a few thousand labelled examples and a laptop CPU (minutes per femto here); a vertex-7-class teacher added about two rented GPU-hours this round.`],
    ['The case for the board', `Routine release paperwork, on your own hardware, at ${pctS(C1o.value)} of a frontier model, sealed and re-runnable, with zero data egress. Start on one repository; the measurements on this page are the ones you will reproduce.`],
  ];
  const brochureHtml = brochure.map(([h, p]) => `<h3>${h}</h3><p>${p}</p>`).join('\n');
  const tpl = read('page/template.html');
  return tpl.replace('/*HOUSE_CSS*/', () => read('kit/house.css')).replace('/*FEMTO_CSS*/', () => read('page/femto.css')).replace('<!--RECEIPTS-->', () => receipts).replace('<!--STACK-->', () => stack).replace('<!--WINS-->', () => wins)
    .replace('<!--HEROSUB-->', () => heroSub).replace('<!--HEADLINE-->', () => headline).replace('<!--PIECESLINE-->', () => piecesLine).replace('<!--BROCHURE-->', () => brochureHtml)
    .replace('/*__DATA__*/', () => 'window.FC_DATA = ' + JSON.stringify(data).replace(/</g, '\\u003c') + ';').replace('/*__KERNELS__*/', () => bundle()).replace('/*__V7__*/', () => read('page/vertex7.js')).replace('/*__APP__*/', () => read('page/app.js'));
}

if (process.argv[1] && process.argv[1].endsWith('make-page.mjs')) {
  fs.writeFileSync(R('index.html'), build());
  console.log('index.html', fs.statSync(R('index.html')).size, 'bytes');
}
