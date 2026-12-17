// make-page.mjs — builds index.html: the gated kernels (bundled verbatim, only import/export keywords rewritten), the three femto files, the 80 sealed builds, the frontier
// model's recorded answers, the sealed RESULT (the femtos alone) and OPEN (the open cube), the coordinator's sealed numbers, vertex 7's recorded answers on the sealed sheet,
// and vertex 7's loader (page/vertex7.js: the page's one network script, which fetches vertex 7 from this site when the user asks) — one self-contained file, no server.
import fs from 'node:fs';
import { buildSheet } from './sheet.mjs';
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
  const result = JSON.parse(read('out/RESULT.json')), OPEN = JSON.parse(read('out/OPEN.json')), coord = JSON.parse(read('out/coordinator.json'));
  const frontier = JSON.parse(read('out/frontier.json')), V7 = JSON.parse(read('out/vertex7-answers.json')), V7B = fs.existsSync(R('out/vertex7b-answers.json')) ? JSON.parse(read('out/vertex7b-answers.json')) : null;
  const b64 = (f) => fs.readFileSync(R(f)).toString('base64');
  const sizes = Object.fromEntries(['commit', 'scaffold', 'config'].map((l) => [l, fs.statSync(R(`out/femtos/${l}.fmt`)).size]));
  const fit = JSON.parse(read('out/fit-report.json')), gpu = fs.existsSync(R('out/gpu.json')) ? JSON.parse(read('out/gpu.json')) : null, gate = result.gate || { killed: 0, total: 0 };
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
  // ---- round 9 ----
  const D9 = OPEN.coordinator, lanesF = result.laneStats;
  const armrows = [['OPEN', `what ships: the femtos + the coordinator (online BES baseline, k = ${D9.k}) + vertex 7`], ['CLOSED', 'the femtos alone, vertex 7 unloaded: rounds 1-8\'s build path (C1 femtos alone)'], ['FIXED', 'vertex 7 with a threshold fixed on validation instead of the online baseline (C20)'], ['RANDOM', 'vertex 7 on the same number of decisions per lane, picked at random instead of by entropy'], ['V7ALL', 'vertex 7 on every commit and scaffold decision'],
    ['FLAT-closed', 'one flat files vertex instead of the sub-cube, femtos alone (C21)'], ['FLAT-open', 'the same, open'], ['NODIFF-closed', 'the diff vertex reads the subject\'s surface instead, femtos alone (C22)'], ['NODIFF-open', 'the same, open'], ['NOFORGE-closed', 'the forge vertex reads round 8\'s shape view instead, femtos alone'], ['NOFORGE-open', 'the same, open'],
    ['R8-closed', 'round 8\'s cube recipe refitted on round 9\'s data, femtos alone'], ['R8-open', 'the same, open'], ['S1-closed', 'one femto reading every observation in one bag, at the same bytes'], ['S1-open', 'the same, open'], ['R8SHIPPED-closed', 'round 8\'s shipped commit femto, on this test']];
  const vs = (x, y) => A[x].correct - A[y].correct;
  const nv7 = (x) => `${A[x].calls} of 400`;
  const notes9 = [
    `The open cube, plainly. With vertex 7 loaded the swarm got ${A.OPEN.correct} of the 400 sealed decisions right, against the frontier's ${F.correct}: ${pctS(C1o.value)} (C1, bar 85% = ${bar}: ${C1o.pass ? 'PASSES' : 'FAILS'}). The femtos alone got ${A.CLOSED.correct} (${pctS(C1c.value)}). Vertex 7 was called on ${nv7('OPEN')}; the femtos settled the other ${A.OPEN.femto} (C19 ${V.C19.pass ? 'passes' : 'fails'}). Of the decisions vertex 7 took, ${A.OPEN.by.vertex7.right} of ${A.OPEN.by.vertex7.n} came back right; of those the femtos kept, ${A.OPEN.by.femto.right} of ${A.OPEN.by.femto.n}. Vertex 7 on every commit and scaffold decision scores ${A.V7ALL.correct}.`,
    `The regulated +1 (C20). The online baseline (each repository's own rolling entropy) got ${A.OPEN.correct} with ${A.OPEN.calls} calls; the threshold fixed on validation got ${A.FIXED.correct} with ${A.FIXED.calls} calls (${sg(V.C20.value)}; C20 ${V.C20.pass ? 'PASSES' : 'FAILS'}). The same number of hand-offs as the open cube, picked at random, scores ${A.RANDOM.correct}: entropy is worth ${sg(vs('OPEN', 'RANDOM'))} over chance at equal compute.`,
    `Recursion (C21): the files sub-cube against one flat files vertex at equal bytes, femtos alone, ${A.CLOSED.correct} against ${A['FLAT-closed'].correct} (${sg(V.C21.value)}; ${V.C21.pass ? 'PASSES' : 'FAILS'}); open, ${sg(vs('OPEN', 'FLAT-open'))}. The diff view (C22): with and without the diff observation, femtos alone, ${sg(V.C22.value)} (${V.C22.pass ? 'PASSES' : 'FAILS'}); open, ${sg(vs('OPEN', 'NODIFF-open'))}. The forge view (labels and issues): femtos alone ${sg(vs('CLOSED', 'NOFORGE-closed'))}, open ${sg(vs('OPEN', 'NOFORGE-open'))}. Everything new in the femto at once, against round 8's recipe on the same data: ${sg(vs('CLOSED', 'R8-closed'))}; against one femto reading every observation in one bag: ${sg(vs('CLOSED', 'S1-closed'))}.`,
    `Vertex 7 itself. One roberta-large with two heads, trained on the rented GPU and run as int8 ONNX: commit ${pctS(fit.commit.teacher.test_acc)} and scaffold ${pctS(fit.scaffold.teacher.test_acc)} on the full fresh test sets in fp16 on the GPU (validation ${pctS(fit.commit.teacher.val_acc)} / ${pctS(fit.scaffold.teacher.val_acc)}). The same recipe trained without the labels, issue and diff segments: commit ${pctS(man.nodiff.test_acc)} (validation ${pctS(man.nodiff.val_acc)}). The int8 file agrees with the fp16 model on ${pctS(man.int8Agree.commit)} / ${pctS(man.int8Agree.scaffold)} of the validation items. Which form shipped was fixed by the sealed rule on validation: ${coord.vertex7 === 'a' ? '(a), the int8 roberta-large' : coord.vertex7 === 'b' ? '(b), the local instruct model' : 'both'} (right on the sampled handed-over validation items: a ${coord.validation.right.a}, b ${coord.validation.right.b}, both ${coord.validation.right.both}).`,
    `The frozen round-8 check (secondary): round 8's 400 decisions byte for byte, its frontier's ${OPEN.frozenR8.closed.frontier}. The round-9 femtos alone ${OPEN.frozenR8.closed.correct} (${pctS(OPEN.frozenR8.closed.ratio)}); open on the commit lane ${Object.values(OPEN.frozenR8)[1].correct} (${pctS(Object.values(OPEN.frozenR8)[1].ratio)}). Round 8's own swarm scored 247.`,
    'Credit. Powered by the Konomi architecture, created by Thomas Frumkin. DSI (Distributed Synthetic Intelligence) and GEP by Gary W. Floyd, Lumiea Systems Research Division — ThunderStruck Service LLC.',
  ];
  const rr = (n) => JSON.parse(read(`rounds/r${n}/out/RESULT.json`)), prevs = [1, 2, 3, 4, 5, 6, 7, 8].map(rr);
  const WHAT = ['roberta-base teachers; template-written scaffold briefs', 'roberta-large teachers; model-written scaffold briefs; frontier re-run blind', 'a natural description pool for the scaffold femto', 'the femto changes: a hidden layer and character grams', 'composition: femtos folded by product, against a vote', 'members read different views; an entropy-gated router (GEP)', 'a shared latent by rotation (Balestriero & LeCun); test re-used', 'the full closed cube on independent observations; every piece ablated'];
  const rounds = [...prevs.map((x, i) => ({ name: `Round ${i + 1} (kept)`, swarm: x.metrics.swarm.correct, frontier: x.metrics.frontier.correct, c1: x.verdicts.find((v) => v.id === 'C1').value, c1pass: x.verdicts.find((v) => v.id === 'C1').pass, c2: x.verdicts.find((v) => v.id === 'C2').value, c2pass: x.verdicts.find((v) => v.id === 'C2').pass, what: WHAT[i] })),
    { name: 'Round 9, femtos alone', swarm: A.CLOSED.correct, frontier: F.correct, c1: C1c.value, c1pass: C1c.pass, c2: result.verdicts.find((v) => v.id === 'C2').value, c2pass: result.verdicts.find((v) => v.id === 'C2').pass, what: 'the open cube\'s femtos with vertex 7 unloaded: diff + forge views, a files sub-cube' },
    { name: 'Round 9, the open cube', swarm: A.OPEN.correct, frontier: F.correct, c1: C1o.value, c1pass: C1o.pass, c2: C2o.value, c2pass: C2o.pass, what: `vertex 7 loaded; the coordinator hands it ${A.OPEN.calls} of 400 by each stream's own entropy baseline` }];
  const data = {
    femtos: Object.fromEntries(['commit', 'scaffold', 'config'].map((l) => [l, b64(`out/femtos/${l}.fmt`)])),
    taus: result.taus, sheet: sheetData, frontier, result: { ...result, builds: undefined }, gpu,
    open: { ...OPEN, routesOpen: undefined }, coord: { k: coord.k, W: coord.W, prior: coord.prior, fixedTau: coord.fixedTau, vertex7: coord.vertex7 }, routes: OPEN.routesOpen, v7ans, v7bytes: man.bytes,
    frontierModel: frontier._baseline || 'blind lane agents', frontierLanes: `${pctS(lanesF.commit.frontier)} / ${pctS(lanesF.scaffold.frontier)} / ${pctS(lanesF.config.frontier)} of each lane`,
    rounds, armrows, notes9, r8: { cube: CUBE, cuberows: r8rows, cubepieces: r8pieces, cubenote: r8note },
    limits: [
      'Three lanes (commit type, project scaffold, package-file defect) and one small defined build. A proof of the split between kilobyte models and a bigger local model, not a dev shop.',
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
      ['1', 'femto-commit', 'the open cube\'s commit femto: 8 vertices, the files vertex a cube of 8, GEP combine at both levels', sizes.commit],
      ['2', 'femto-scaffold', 'project-scaffold femto (round 8\'s)', sizes.scaffold],
      ['3', 'template', 'scaffold + types → file list + changelog (rules)', 'src/emit.mjs'],
      ['4', 'femto-config', 'package-file defect femto, one hidden layer', sizes.config],
      ['5', 'semver', 'commit types + config verdict → release bump (rules)', 'src/emit.mjs'],
      ['6', 'manifest', 'scaffold + config verdict → manifest record (rules)', 'src/emit.mjs'],
      ['7', 'VERTEX 7', 'across the face: one roberta-large, two heads, int8 ONNX, on your machine; takes what the coordinator hands it', (man.bytes / 1e6).toFixed(0) + ' MB'],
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
    stat(pctS(C1c.value), cl(C1c), '/ 85%', `<b>C1, the femtos alone.</b> ${A.CLOSED.correct} of ${F.correct}, vertex 7 unloaded`, SRC + 'RESULT.md', 'RESULT.md'),
    stat(pctS(V.C19.value), cl(V.C19), '≥ 50%', `<b>C19, ${V.C19.pass ? 'passed' : 'red'}.</b> Decisions the femtos settled alone; vertex 7 took ${A.OPEN.calls}`, SRC + 'out/OPEN.json', 'out/OPEN.json'),
    stat(sg(V.C20.value), cl(V.C20), '/ +12', `<b>C20, ${V.C20.pass ? 'passed' : 'red'}.</b> Online baseline over a validation-fixed threshold`, SRC + 'out/OPEN.json', 'out/OPEN.json'),
    stat(sg(V.C21.value), cl(V.C21), '/ +12', `<b>C21, ${V.C21.pass ? 'passed' : 'red'}.</b> The files sub-cube over one flat vertex`, SRC + 'out/OPEN.json', 'out/OPEN.json'),
    stat(sg(V.C22.value), cl(V.C22), '/ +12', `<b>C22, ${V.C22.pass ? 'passed' : 'red'}.</b> The diff observation`, SRC + 'out/OPEN.json', 'out/OPEN.json'),
  ].join('\n');
  const V1 = Object.fromEntries(result.verdicts.map((v) => [v.id, v]));
  const rows = [['C1', 'Open cube vs frontier, decisions right', pctS(C1o.value) + ' · bar 85%', C1o], ['C1', 'Femtos alone vs frontier', pctS(C1c.value) + ' · bar 85%', C1c], ['C2', 'Whole builds exactly right (open cube)', pctS(C2o.value) + ' · bar 70%', C2o], ['C3', 'What the gate accepts is at least as accurate', sg(+(100 * V1.C3.value).toFixed(1)) + ' pt', V1.C3],
    ['C4', 'Femto size', V1.C4.value.toLocaleString('en-US') + ' B · limit 48,000', V1.C4], ['C5', 'No network in the femto cube\'s code, same answer twice', V1.C5.pass ? 'yes' : 'no', V1.C5], ['C6', 'Distilled at least as good as hard labels', sg(+(100 * V1.C6.value).toFixed(2)) + ' pt', V1.C6], ['C7', 'The cube is retained by its verifier', V1.C7.pass ? 'yes' : 'no', V1.C7],
    ['C19', 'The femtos settle at least half', pctS(V.C19.value) + ' settled', V.C19], ['C20', 'Online baseline over a fixed threshold', sg(V.C20.value) + ' · bar +12', V.C20], ['C21', 'Files sub-cube over one flat vertex', sg(V.C21.value) + ' · bar +12', V.C21], ['C22', 'The diff observation', sg(V.C22.value) + ' · bar +12', V.C22]];
  const stack = rows.map(([id, name, meas, v]) => `<div class="srow${v.pass ? '' : ' red'}"><div class="d">${id}</div><div class="nm"><b>${name}</b><span>${meas}</span><span class="tag ${v.pass ? 'cy' : 'rd'}">${v.pass ? 'pass' : 'fail'}</span></div></div>`).join('\n');
  const win = (label, x, y) => { const p = pairOf(x, y), cls = p.p >= 0.05 ? ' flat' : p.delta < 0 ? ' neg' : ''; return `<div class="win${cls}"><div class="wn">${sg(p.delta)}</div><div class="wl"><b>${label}</b><br>${p.p < 0.0001 ? 'p &lt; 0.0001' : 'p = ' + p.p} · decisions</div></div>`; };
  const wins = [win('Vertex 7 loaded', 'OPEN', 'CLOSED'), win('Entropy over chance, same compute', 'OPEN', 'RANDOM'), win('Online baseline over fixed', 'OPEN', 'FIXED'), win('Files sub-cube (femtos)', 'CLOSED', 'FLAT-closed'), win('The diff (femtos)', 'CLOSED', 'NODIFF-closed'), win('The forge (femtos)', 'CLOSED', 'NOFORGE-closed'), win('New femto over round 8\'s recipe', 'CLOSED', 'R8-closed'), win('Cube over one femto, one bag', 'CLOSED', 'S1-closed')].join('\n');
  const biggest = [...OPEN.pairs].sort((p, q) => Math.abs(q.delta) - Math.abs(p.delta))[0];
  const heroSub = `Kilobyte femtos settle what they are sure of. The coordinator hands the rest across a face to vertex 7, a bigger model on your machine. Round 9: <b>${pctS(C1o.value)}</b> of a frontier model with vertex 7 loaded, ${pctS(C1c.value)} with the femtos alone. Bar 85%: ${C1o.pass ? 'passed' : 'red, kept'}.`;
  const headline = C1o.pass ? `Vertex 7 loaded. <b>C1 cleared at ${pctS(C1o.value)}.</b>` : `Vertex 7 loaded, ${pctS(C1o.value)}. <b>C1 still red; the cause is named.</b>`;
  const piecesLine = biggest.x === 'OPEN' && biggest.y === 'CLOSED' ? 'Loading vertex 7 <b>did the work.</b>' : `${biggest.what.split(':')[0].replace(/^\w/, (c) => c.toUpperCase())} <b>moved it most.</b>`;
  const tpl = read('page/template.html');
  return tpl.replace('/*HOUSE_CSS*/', () => read('kit/house.css')).replace('/*FEMTO_CSS*/', () => read('page/femto.css')).replace('<!--RECEIPTS-->', () => receipts).replace('<!--STACK-->', () => stack).replace('<!--WINS-->', () => wins)
    .replace('<!--HEROSUB-->', () => heroSub).replace('<!--HEADLINE-->', () => headline).replace('<!--PIECESLINE-->', () => piecesLine)
    .replace('/*__DATA__*/', () => 'window.FC_DATA = ' + JSON.stringify(data).replace(/</g, '\\u003c') + ';').replace('/*__KERNELS__*/', () => bundle()).replace('/*__V7__*/', () => read('page/vertex7.js')).replace('/*__APP__*/', () => read('page/app.js'));
}

if (process.argv[1] && process.argv[1].endsWith('make-page.mjs')) {
  fs.writeFileSync(R('index.html'), build());
  console.log('index.html', fs.statSync(R('index.html')).size, 'bytes');
}
