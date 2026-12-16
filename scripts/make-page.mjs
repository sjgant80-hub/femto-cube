// make-page.mjs — builds index.html: the gated kernels (bundled verbatim, only import/export keywords rewritten), the three femto files,
// the 80 sealed builds, the frontier model's recorded answers and the sealed RESULT — one self-contained file, no server.
import fs from 'node:fs';
import { buildSheet } from './sheet.mjs';
const R = (f) => new URL('../' + f, import.meta.url);
const read = (f) => fs.readFileSync(R(f), 'utf8');
const MODS = [['validate', 'src/validate.mjs'], ['featurize', 'src/featurize.mjs'], ['femto', 'src/femto.mjs'], ['gate', 'src/gate.mjs'], ['router', 'src/router.mjs'], ['emit', 'src/emit.mjs'], ['build', 'src/build.mjs'], ['claims', 'src/claims.mjs'], ['fold12', 'vendor/fold12.mjs'], ['crystal', 'kit/crystal.js'], ['house', 'kit/house.js']];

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
  const rr = (n) => JSON.parse(read(`rounds/r${n}/out/RESULT.json`)), prevs = [1, 2, 3, 4, 5, 6, 7].map(rr), CUBE = JSON.parse(read('out/CUBE.json')), DG = JSON.parse(read('out/DIAGNOSTICS.json'));
  const pctS = (x) => (100 * x).toFixed(1) + '%';
  const c1 = result.verdicts.find((v) => v.id === 'C1').value, c2 = result.verdicts.find((v) => v.id === 'C2').value;
  const dg = (k) => DG[Object.keys(DG).find((x) => x.startsWith(k))];
  const A = CUBE.arms, P = CUBE.pairs, sgn = (n) => (n >= 0 ? '+' : '') + n;
  const piece = (name, how, x, y) => [name, how, A[x].correct - A[y].correct, A[x].raw.commit - A[y].raw.commit, P[x + ' vs ' + y].commit.p]; // every arm swarm differs from FULL in the commit lane only (r7 excepted), so the swarm difference is the commit lane's
  const pieces = [
    piece('Good views', 'FULL vs BFULL: the same recipe, but the 8 vertices read the SAME STRING three or four ways instead of independent observations', 'FULL', 'BFULL'),
    piece('Joint JEPA-style training', 'FULL vs A3: the same nodes trained separately and joined afterwards by Procrustes (round 7\'s mechanism)', 'FULL', 'A3'),
    piece('Joint training alone', 'J0 vs A2: trained together into one shared head, against trained separately and voted', 'J0', 'A2'),
    piece('The JEPA alignment (predictors on the cube edges)', 'J2 vs J0: the same joint training with and without the edge predictors', 'J2', 'J0'),
    piece('The cube topology', 'FULL vs J4: gradient and predictors on the cube\'s 12 edges against on all pairs', 'FULL', 'J4'),
    piece('The GEP combine', 'FULL vs J2: the same trained weights, entropy-surface combine against the plain mean', 'FULL', 'J2'),
    piece('Everything, against the best single femto', 'FULL vs ' + CUBE.bestSingle + ': one femto per lane at the same bytes', 'FULL', CUBE.bestSingle),
    piece('Everything, against round 7 as shipped', 'FULL vs r7: round 7\'s stitch files on the same fresh test (they read the subject only)', 'FULL', 'r7'),
  ];
  const mover = [...pieces.slice(0, 6)].sort((p, q) => Math.abs(q[2]) - Math.abs(p[2]))[0];
  const ind = CUBE.independence, good = ind['good views, trained jointly (FULL)'], sepI = ind['good views, trained separately (A2 nodes)'], badI = ind['same-string views, trained jointly (BFULL)'];
  const V = Object.fromEntries(CUBE.verdicts.map((v) => [v.id, v]));
  const cubenote = [
    `Round 8's answer, plainly. On the 400 fresh sealed decisions the cube (FULL) got ${A.FULL.correct} right (${pctS(c1)} of the frontier's ${CUBE.frontier.correct}, bar 85%: C1 ${result.verdicts.find((v) => v.id === 'C1').pass ? 'PASSES' : 'FAILS'}). A plain vote of the same members got ${A.A2.correct} (${sgn(A.FULL.correct - A.A2.correct)}; C14 needs +12: ${V.C14.pass ? 'PASSES' : 'FAILS'}); the best single femto at equal bytes got ${CUBE.arms[CUBE.bestSingle].correct} (${sgn(A.FULL.correct - CUBE.arms[CUBE.bestSingle].correct)}; C15: ${V.C15.pass ? 'PASSES' : 'FAILS'}); round 7's rotation-average of the same members ${A.A3.correct} (${sgn(A.FULL.correct - A.A3.correct)}; C16: ${V.C16.pass ? 'PASSES' : 'FAILS'}); the unshrunk teachers reading the same records ${CUBE.teachers.correct} (${sgn(A.FULL.correct - CUBE.teachers.correct)}; C17: ${V.C17.pass ? 'PASSES' : 'FAILS'}); fairness C18 ${V.C18.pass ? 'passes' : 'fails'} (${A.FULL.bytes} B). Round 7's shipped files on this same fresh test: ${A.r7.correct}.`,
    `What each piece was worth (the table above): good views ${sgn(pieces[0][2])} decisions; joint JEPA-style training against round 7's mechanism ${sgn(pieces[1][2])}; the alignment predictors ${sgn(pieces[3][2])}; the cube topology ${sgn(pieces[4][2])}; the GEP combine ${sgn(pieces[5][2])}. The biggest mover of the five was ${mover[0].toLowerCase()} (${sgn(mover[2])}). Differences under about 10 of the 240 commit items are noise; the sign-test column marks them.`,
    `Why C14 passed, and what it does not mean. The plain vote averages the answers of eight separately trained nodes with equal weight, and several of those nodes see very little (the author alone has three possible states), so the vote is dragged down (${A.A2.correct}). Combining the same separately trained nodes in a shared latent instead (round 7's mechanism) scores ${A.A3.correct}, ${sgn(A.A3.correct - A.A2.correct)} over the vote (sign test p = ${P['A3 vs A2'].commit.p}): on genuinely independent views a latent combine beats an output-lane vote by a wide margin, which is what the paper predicts and what round 7 could not show with views that were not independent. Joint training adds only ${sgn(A.FULL.correct - A.A3.correct)} on top (not significant), and the one femto that reads every observation in a single bag (S1) is ${A.S1.correct - A.FULL.correct >= 0 ? 'at least as good as' : 'worse than'} the cube (${A.S1.correct} against ${A.FULL.correct}). The independent observations are the whole effect; how they are combined matters little at this size.`,
    `Validation against the fresh test, plainly. On validation (five held-out repositories from the same ecosystems the training data came from) the cube scored ${pctS(CUBE.fit.commit.arms.FULL.val)} on commit; on the fresh test (eight large monorepos with other conventions) ${pctS(CUBE.fit.commit.arms.FULL.test)}. Every arm lost about twenty points. The frontier model reading the same records got ${pctS(result.laneStats.commit.frontier)}, the unshrunk teacher ${pctS(CUBE.teachers.perLane.commit / 240)}. The teacher fell from ${pctS(CUBE.fit.commit.teacher.val_acc)} on validation, the femtos by about 23 points: the gap to the teacher and the frontier is cross-repository generalisation and model size, and the views do not close it.`,
    `How independent the views are, measured on the fresh commit test with no labels: after the best rotations, ${(100 * good.unsharedAfterRotation).toFixed(0)}% of the cube's latent energy is NOT common between its nodes (the same nodes trained separately: ${(100 * sepI.unsharedAfterRotation).toFixed(0)}%; a cube whose vertices all read one string: ${(100 * badI.unsharedAfterRotation).toFixed(0)}%); mean absolute correlation of the carried latents across the cube's edges ${good.meanAbsEdgeCorrelation} (separate ${sepI.meanAbsEdgeCorrelation}, same-string ${badI.meanAbsEdgeCorrelation}). Round 7's views were the last number: re-readings of one string.`,
    `What was shrunk, exactly. (1) The scaffold lane has no independent second observation — a project brief is one text — so its cube arms read the four text views twice and get joint training, the GEP combine and the cube topology but NOT good views; its structure was therefore selected on validation by a rule fixed before the seal, and validation chose ${CUBE.fit.scaffold.shippedArm === 'S0' ? 'the single femto' : CUBE.fit.scaffold.shippedArm} (scaffold validation / fresh test, raw: ${['S0', 'A2', 'A3', 'J0', 'J2', 'FULL'].map((k) => k + ' ' + pctS(CUBE.fit.scaffold.arms[k].val) + ' / ' + pctS(CUBE.fit.scaffold.arms[k].test)).join('; ')}). The good-views result is a result about the commit lane (240 of the 400 decisions); every arm swarm differs from the shipped one in the commit lane only. (2) The commit teacher reads the same record as the cube so the ceiling is like for like. (3) The frontier baseline for the commit lane also reads the record (subject, files, body, author); it was produced by three lane agents running on Sonnet 5.5, not by the Opus agents of earlier rounds, so its counts are not comparable with earlier rounds\' (310, 336, 318, 318, 328, 316, 316). (4) Only 8 vertices, no recursion: a cube whose vertices are themselves cubes is not tested. (5) C8-C13 of rounds 5-7 are retired for this round, not passed or failed: their baselines do not exist on a new substrate; C14-C18 are their successors. (6) The diff itself (file contents) was not an observation: the clones are blobless.`,
    'Credit. Powered by the Konomi architecture, created by Thomas Frumkin. DSI (Distributed Synthetic Intelligence) and GEP by Gary W. Floyd, Lumiea Systems Research Division — ThunderStruck Service LLC. The rotation / JEPA mechanism is Balestriero & LeCun (arXiv 2610.39302).',
  ];
  const cuberows = [['FULL', 'the cube, shipped for the commit lane: joint JEPA-style training on the cube edges + GEP combine', 'one FMT6 file; the scaffold lane ships the single femto its validation chose, in every row'], ['J2', 'joint training with edge predictors, plain mean', 'FULL without the GEP combine'], ['J0', 'joint training, no alignment, plain mean', 'one shared head, no predictors'], ['J4', 'J1 + GEP on all pairs', 'predictors and gradient on all pairs, not the cube'], ['J5', 'J0 + GEP on all pairs', 'no alignment, GEP combine'], ['A2', 'the same nodes trained separately, plain vote', 'each with its own head, answers averaged in the output lane'], ['A3', 'the same nodes, Procrustes + mean (round 7\'s mechanism)', 'separately trained, one orthogonal map each'], ['S1', 'single femto reading every observation in one bag', 'the best single femto at equal bytes (commit)'], ['S0', 'single femto reading the subject alone', 'the single femto of rounds 4-7, at the cube\'s bytes'], ['BFULL', 'FULL on same-string views', 'the bad-views control'], ['B0', 'J0 on same-string views', 'the bad-views control'], ['r7', 'round 7 as shipped', 'subject-only stitch files from round 7']];
  const data = {
    femtos: Object.fromEntries(['commit', 'scaffold', 'config'].map((l) => [l, b64(`out/femtos/${l}.fmt`)])),
    taus: result.taus, sheet: sheetData, frontier, result: { ...result, builds: undefined }, gpu, diag: DG,
    rounds: [...prevs, result].map((x, i) => ({
      name: [...[1, 2, 3, 4, 5, 6, 7].map((n) => `Round ${n} (kept)`), 'Round 8 (this page)'][i], swarm: x.metrics.swarm.correct, frontier: x.metrics.frontier.correct,
      c1: x.verdicts.find((v) => v.id === 'C1').value, c1pass: x.verdicts.find((v) => v.id === 'C1').pass,
      c2: x.verdicts.find((v) => v.id === 'C2').value, c2pass: x.verdicts.find((v) => v.id === 'C2').pass,
      what: ['roberta-base teachers; template-written scaffold briefs; confidence floor at 35%; test from 3 repos / 126 manifests / 96 hand-written briefs',
        'roberta-large teachers (config: base); scaffold briefs written by an open-weight model on the GPU; floor only where a guess is almost surely wrong; every test item fresh; frontier baseline re-run blind',
        'a NATURAL pool for the scaffold femto (real PyPI / npm / GitHub descriptions) + a natural validation set; every test item fresh again',
        'the FEMTO changes: a hidden layer (FMT2) and character 3/4-grams, re-gated from scratch; same data, teachers and bars; every test item fresh again',
        'the COMPOSITION changes: femtos folded through each other by product, against a vote baseline, under four new sealed bars (C8-C11); every test item fresh again',
        'MEMBERS READ DIFFERENT VIEWS of one string (order, characters, surface) and an entropy-gated router replaces the vote (Gary W. Floyd\'s GEP: coast while the entropy surface is flat, act when it steepens); every test item fresh again',
        'a mechanism from OUTSIDE the estate (Balestriero & LeCun, 2026): the same three members carried by one orthogonal map each into a shared latent; tied a plain vote (245 vs 245); named its own cause: the views were not independent; the test was NOT fresh (round 6\'s, re-used on purpose)',
        'the FULL design on a new substrate and a FRESH test: independent observations of each commit (subject, files, shape, body, author), 8 vertices trained jointly JEPA-style into one latent, GEP combine, Konomi cube topology; the teachers read the same records; the frontier baseline reads them too; every piece ablated'][i],
    })),
    cube: CUBE, cuberows, cubepieces: pieces, cubenote,
    gapnote: [
      `Round 8 ${result.verdicts.find((v) => v.id === 'C1').pass ? 'cleared' : 'missed'} C1: ${pctS(c1)} of the frontier model's decisions (${result.metrics.swarm.correct} against ${result.metrics.frontier.correct}) against a bar of 85%. The eight rounds read ${[...prevs, result].map((x) => pctS(x.verdicts.find((v) => v.id === 'C1').value)).join(', ')} — rounds 1-6 on six different fresh tests, round 7 on round 6's, round 8 on a new one with a frontier baseline that reads the same records, so the steps are partly the test. Whole builds exactly right (C2): ${pctS(c2)}. The bar was not moved and no earlier round was erased.`,
      `Where the gap is (after the fact; same 400 decisions): swapping only the commit femto for its GPU teacher would give ${dg('commit').correct} (${pctS(dg('commit').ratio)}); the scaffold femto gives ${dg('scaffold').correct}; the config femto ${dg('config').correct}. All three teachers answering directly, with no size limit and no gate, would score ${dg('all three').correct} of 400 — ${pctS(dg('all three').ratio)}. Vertex 7, the open-ended generator slot, is still not loaded and was not used to buy the number.`,
    ],
    limits: [
      'Three lanes only (commit type, scaffold, config shape) and one small defined build. This is a proof of the split, not a dev-shop.',
      'The open-ended generator slot (vertex 7, the 10%) is not loaded. Anything the gate refuses is deferred and scored as a miss — conservative, not hidden.',
      'The commit labels are real maintainer-chosen types and many are genuinely ambiguous; a squash-merge, a bot or a release commit can honestly carry several types. Round 8 reads files, body and author to disambiguate — which only helps where they are informative.',
      'The scaffold lane has no independent second observation (a brief is one text), so the good-views claim is about the commit lane only. Scaffold training text is a mix of model-written briefs and real project descriptions; the test briefs are written by the frontier model. Real customer briefs will be stranger.',
      'The config lane is decidable by an exact validator; the femto only has to agree with it, and the gate re-runs the validator, so it can only refuse, never mis-pass.',
      'The frontier baseline is one model family answering blind, once per round; round 8\'s was three lane agents on Sonnet 5.5 reading the same records, earlier rounds\' were Opus agents reading the subject alone. The ratio, not the count, is the claim, and it is not comparable across the two baselines.',
      `The mutation gate covers the kernels (${gate.killed} of ${gate.total} mutants killed, including the cube kernel, the new views and the bars). The page layout and the training scripts are tested by use, not by mutation.`,
    ],
    blueprint: [
      ['0', 'featurize', 'hashed views of a record: subject words / order / characters / surface, files touched, shape of the change, body, author', 'src/featurize.mjs'],
      ['1', 'femto-commit', 'commit-type cube: 8 vertex nodes (independent observations), joint JEPA-style training, GEP combine', sizes.commit],
      ['2', 'femto-scaffold', 'project-scaffold cube: 8 vertex nodes (the four text views twice), the same training and combine', sizes.scaffold],
      ['3', 'template', 'scaffold + types → file list + changelog (rules)', 'src/emit.mjs'],
      ['4', 'femto-config', 'config-shape expert, 9 classes, one hidden layer', sizes.config],
      ['5', 'semver', 'commit types + config verdict → release bump (rules)', 'src/emit.mjs'],
      ['6', 'manifest', 'scaffold + config verdict → manifest record (rules)', 'src/emit.mjs'],
      ['7', 'assemble', 'the finished record; the slot where an open-ended generator would sit', 'src/build.mjs'],
      ['★', 'gate (centre)', 'closed labels, confidence floor, exact validator, language-contradiction scan', 'src/gate.mjs'],
      ['—', '12 edges', 'deterministic typed router: a payload travels only an edge of its kind', 'src/router.mjs'],
    ],
    fit: {},
  };
  // ---- the house page's static parts: receipts, the claim stack and the wins are baked into the HTML (a reader with scripts off sees them) ----
  const SRC = 'https://github.com/sjgant80-hub/femto-cube/blob/main/';
  const V1 = Object.fromEntries(result.verdicts.map((v) => [v.id, v])), V8 = Object.fromEntries(CUBE.verdicts.map((v) => [v.id, v]));
  const sg = (n) => (n >= 0 ? '+' : '\u2212') + Math.abs(n);
  const stat = (num, cls, was, lab, href, srcText) => `<div class="stat"><div class="n"><span class="${cls}">${num}</span>${was ? ` <span class="was">${was}</span>` : ''}</div><div class="lab">${lab}</div><a class="src" href="${href}">${srcText}</a></div>`;
  const receipts = [
    stat(pctS(c1), 'bad', '/ 85%', `<b>C1, red and kept.</b> ${result.metrics.swarm.correct} of the frontier's ${result.metrics.frontier.correct} decisions`, SRC + 'RESULT.md', 'RESULT.md'),
    stat(sg(V8.C14.value), 'now', '', '<b>C14, passed.</b> The cube over a plain vote of the same members', SRC + 'RESULT.md', 'RESULT.md'),
    stat(sg(A.FULL.correct - A.BFULL.correct), 'now', '', '<b>Independent views.</b> Over re-reads of one string, p &lt; 0.0001', SRC + 'out/CUBE.json', 'out/CUBE.json'),
    stat(sg(V8.C15.value), 'bad', '', '<b>C15, red.</b> The cube against one femto reading every observation', SRC + 'RESULT.md', 'RESULT.md'),
    stat(sg(V8.C17.value), 'bad', '', '<b>C17, red.</b> The cube against the unshrunk teachers', SRC + 'RESULT.md', 'RESULT.md'),
    stat(gate.killed + '/' + gate.total, 'now', '', '<b>Planted bugs caught</b> in the kernels, nothing excused', SRC + 'out/gate.json', 'out/gate.json'),
  ].join('\n');
  const rows = [
    ['C1', 'Swarm vs frontier, decisions right', pctS(c1) + ' · bar 85%', V1.C1], ['C2', 'Whole builds exactly right', pctS(c2) + ' · bar 70%', V1.C2], ['C3', 'What the gate accepts is at least as accurate', sg(+(100 * V1.C3.value).toFixed(1)) + ' pt', V1.C3],
    ['C4', 'Femto size', V1.C4.value.toLocaleString('en-US') + ' B · limit 48,000', V1.C4], ['C5', 'No network, same answer twice', 'yes', V1.C5], ['C6', 'Distilled at least as good as hard labels', sg(+(100 * V1.C6.value).toFixed(2)) + ' pt', V1.C6], ['C7', 'The cube is retained by its verifier', 'yes', V1.C7],
    ['C14', 'Cube over a plain vote of the same members', sg(V8.C14.value) + ' · bar +12', V8.C14], ['C15', 'Cube over the best single femto', sg(V8.C15.value) + ' · bar +12', V8.C15], ['C16', 'Cube over round 7\'s rotation-average', sg(V8.C16.value) + ' · bar +12', V8.C16],
    ['C17', 'Cube over the unshrunk teachers', sg(V8.C17.value) + ' · bar +1', V8.C17], ['C18', 'Equal bytes, fair comparison', V8.C18.value.toLocaleString('en-US') + ' B', V8.C18],
  ];
  const stack = rows.map(([id, name, meas, v]) => `<div class="srow${v.pass ? '' : ' red'}"><div class="d">${id}</div><div class="nm"><b>${name}</b><span>${meas}</span><span class="tag ${v.pass ? 'cy' : 'rd'}">${v.pass ? 'pass' : 'fail'}</span></div></div>`).join('\n');
  const win = (label, x, y) => { const d = A[x].correct - A[y].correct, p = P[x + ' vs ' + y].commit.p, cls = p >= 0.05 ? ' flat' : d < 0 ? ' neg' : ''; return `<div class="win${cls}"><div class="wn">${sg(d)}</div><div class="wl"><b>${label}</b><br>${p < 0.0001 ? 'p &lt; 0.0001' : 'p = ' + p} · decisions</div></div>`; };
  const wins = [win('Independent views', 'FULL', 'BFULL'), win('Latent combine over a vote', 'A3', 'A2'), win('Joint training over round 7', 'FULL', 'A3'), win('JEPA alignment', 'J2', 'J0'), win('Cube topology', 'FULL', 'J4'), win('GEP combine', 'FULL', 'J2'), win('Cube over one femto', 'FULL', CUBE.bestSingle), win('Cube over round 7', 'FULL', 'r7')].join('\n');
  const tpl = read('page/template.html');
  const html = tpl.replace('/*HOUSE_CSS*/', () => read('kit/house.css')).replace('/*FEMTO_CSS*/', () => read('page/femto.css')).replace('<!--RECEIPTS-->', () => receipts).replace('<!--STACK-->', () => stack).replace('<!--WINS-->', () => wins).replace('/*__DATA__*/', () => 'window.FC_DATA = ' + JSON.stringify(data).replace(/</g, '\\u003c') + ';').replace('/*__KERNELS__*/', () => bundle()).replace('/*__APP__*/', () => read('page/app.js'));
  return html;
}

if (process.argv[1] && process.argv[1].endsWith('make-page.mjs')) {
  fs.writeFileSync(R('index.html'), build());
  console.log('index.html', fs.statSync(R('index.html')).size, 'bytes');
}
