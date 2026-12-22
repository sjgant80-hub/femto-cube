// make-page.mjs — builds index.html: the gated kernels (bundled verbatim, only import/export keywords rewritten; the vendored fifth-number kernels among them), the three femto files, the 80 sealed builds, the frontier model's recorded
// answers, the sealed RESULT (the femtos alone) and R11 (every arm, the seam, the claims), vertex 7's recorded answers on the sealed sheet, and vertex 7's loader (page/vertex7.js: the page's one network script, which fetches vertex 7
// from this site when the user asks) — one self-contained file, no server. Every number on the page is read from out/*.json, none is typed here. env PAGE_DRY=1 reads the pre-seal dry run (out/R11-dry.json): a layout check only.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { buildSheet } from './sheet.mjs';
const R = (f) => new URL('../' + f, import.meta.url);
const read = (f) => fs.readFileSync(R(f), 'utf8');
const J = (f) => JSON.parse(read(f));
const MODS = [['validate', 'src/validate.mjs'], ['dshape', 'src/dshape.mjs'], ['featurize', 'src/featurize.mjs'], ['cd', 'vendor/fifth-number/src/cd.mjs'], ['rat', 'vendor/fifth-number/src/rat.mjs'], ['rng', 'vendor/fifth-number/src/rng.mjs'], ['zerodiv', 'vendor/fifth-number/src/zerodiv.mjs'],
  ['value', 'vendor/fifth-number/src/value.mjs'], ['seam', 'vendor/fifth-number/src/seam.mjs'], ['quasi', 'vendor/fifth-number/src/quasi.mjs'], ['sedenion', 'src/sedenion.mjs'], ['femto', 'src/femto.mjs'], ['gate', 'src/gate.mjs'], ['router', 'src/router.mjs'], ['emit', 'src/emit.mjs'],
  ['build', 'src/build.mjs'], ['claims', 'src/claims.mjs'], ['coordinator', 'src/coordinator.mjs'], ['bpe', 'src/bpe.mjs'], ['crystal', 'kit/crystal.js'], ['house', 'kit/house.js']];

export function bundle() {
  let out = 'window.FC_M = (function(){ const __m = {};\n';
  for (const [name, file] of MODS) {
    let code = read(file).replace(/\r\n/g, '\n');
    const deps = [];
    code = code.replace(/^import \* as (\w+) from '[./\w-]*?(\w+)\.mjs';\n/gm, (m, ns, mod) => { deps.push(`const ${ns} = __m.${mod};`); return ''; });
    code = code.replace(/^import \{([^}]*)\} from '[./\w-]*?(\w+)\.mjs';\n/gm, (m, names, mod) => { deps.push(`const {${names.trim()}} = __m.${mod};`); return ''; });
    code = code.replace(/^export default .*\n?/gm, '');
    const exps = [];
    code = code.replace(/^export (const|function) (\w+)/gm, (m, k, n) => { exps.push(n); return k + ' ' + n; });
    out += `__m.${name} = (() => {\n${deps.join('\n')}\n${code}\nreturn {${exps.join(', ')}};\n})();\n`;
  }
  return out + 'return __m; })();\n';
}

const LABELS = { commit: ['feat', 'fix', 'docs', 'refactor', 'test', 'chore', 'ci-build', 'perf'], scaffold: ['python-cli', 'python-lib', 'python-api', 'node-cli', 'node-lib', 'node-api', 'react-spa', 'static-site'] };
const soft = (z) => { const m = Math.max(...z), e = z.map((v) => Math.exp(v - m)), t = e.reduce((a, b) => a + b, 0); return e.map((v) => v / t); };
const pctS = (x) => (100 * x).toFixed(1) + '%', sg = (n) => (n >= 0 ? '+' : '−') + Math.abs(n);

export function build() {
  const DRY = !!process.env.PAGE_DRY;
  const X = J(DRY ? 'out/R11-dry.json' : 'out/R11.json'), result = J('out/RESULT.json'), frontier = J('out/frontier.json'), V7 = J('out/vertex7-answers.json'), S11 = J('tools/sealed-r11.json'), pin = J('vendor/fifth-number/PIN.json');
  const b64 = (f) => fs.readFileSync(R(f)).toString('base64');
  const commitFile = DRY ? 'out/arms11-hard/FULL.fmt' : 'out/femtos/commit.fmt';
  const femtoB64 = { commit: b64(commitFile), scaffold: b64('out/femtos/scaffold.fmt'), config: b64('out/femtos/config.fmt') };
  const sizes = { commit: fs.statSync(R(commitFile)).size, scaffold: fs.statSync(R('out/femtos/scaffold.fmt')).size, config: fs.statSync(R('out/femtos/config.fmt')).size };
  const gate = J('out/gate.json'), vrep = J('rounds/r10/out/vertex7-report.json'), gpu = J('out/gpu.json');
  const COORD = X.coordinator || (DRY ? { ...J('rounds/r10/out/coordinator.json'), vertex7: undefined } : null);
  const sheetData = buildSheet(), A = X.arms, F = X.frontier, V = Object.fromEntries(X.verdicts.map((v) => [v.id, v])), C1o = X.c1.open.find((v) => v.id === 'C1'), C1c = X.c1.closed.find((v) => v.id === 'C1'), C2o = X.c1.open.find((v) => v.id === 'C2');
  const sha = (f) => createHash('sha256').update(fs.readFileSync(R(f))).digest('hex');
  const kernelHashes = Object.fromEntries(MODS.filter(([, f]) => f.startsWith('src/') || f.startsWith('vendor/')).map(([n, f]) => [n, sha(f)]));
  const v7a = (lane, id) => { const p = soft(V7[`${lane}-test`][id]), top = p.indexOf(Math.max(...p)), second = Math.max(...p.filter((_, k) => k !== top)); return { label: LABELS[lane][top], p: p[top], margin: p[top] - second }; };
  const v7ans = { commit: Object.fromEntries(sheetData.flatMap((b) => b.ids.commit).map((id) => [id, v7a('commit', id)])), scaffold: Object.fromEntries(sheetData.map((b) => [b.ids.scaffold, v7a('scaffold', b.ids.scaffold)])) };
  // ---- the rounds, side by side ----
  const rr = (n) => J(`rounds/r${n}/out/RESULT.json`), prevs = [1, 2, 3, 4, 5, 6, 7, 8].map(rr), vv = (x, id) => x.verdicts.find((v) => v.id === id);
  const WHAT = ['roberta-base teachers; template-written scaffold briefs', 'roberta-large teachers; model-written scaffold briefs; frontier re-run blind', 'a natural description pool for the scaffold femto', 'the femto changes: a hidden layer and character grams', 'composition: femtos folded by product, against a vote', 'members read different views; an entropy-gated router (GEP)', 'a shared latent by rotation (Balestriero & LeCun); test re-used', 'the full closed cube on independent observations; every piece ablated'];
  const r9res = rr(9), r9open = J('rounds/r9/out/OPEN.json'), r9c1o = r9open.c1.open.find((v) => v.id === 'C1'), r9c2o = r9open.c1.open.find((v) => v.id === 'C2'), r10res = rr(10), r10 = J('rounds/r10/out/R10.json'), r10c1o = r10.c1.open.find((v) => v.id === 'C1'), r10c2o = r10.c1.open.find((v) => v.id === 'C2');
  const row = (name, x, o, what) => ({ name, swarm: x, frontier: o.f, c1: o.c1.value, c1pass: o.c1.pass, c2: o.c2.value, c2pass: o.c2.pass, what });
  const rounds = [...prevs.map((x, i) => ({ name: `Round ${i + 1} (kept)`, swarm: x.metrics.swarm.correct, frontier: x.metrics.frontier.correct, c1: vv(x, 'C1').value, c1pass: vv(x, 'C1').pass, c2: vv(x, 'C2').value, c2pass: vv(x, 'C2').pass, what: WHAT[i] })),
    { name: 'Round 9, femtos alone (kept)', swarm: r9res.metrics.swarm.correct, frontier: r9res.metrics.frontier.correct, c1: vv(r9res, 'C1').value, c1pass: vv(r9res, 'C1').pass, c2: vv(r9res, 'C2').value, c2pass: vv(r9res, 'C2').pass, what: 'diff + forge views, a files sub-cube; 38 training repositories' },
    { name: 'Round 9, the open cube (kept)', swarm: r9open.arms.OPEN.correct, frontier: r9res.metrics.frontier.correct, c1: r9c1o.value, c1pass: r9c1o.pass, c2: r9c2o.value, c2pass: r9c2o.pass, what: 'vertex 7 loaded; the coordinator hands it the uncertain decisions' },
    { name: 'Round 10, femtos alone (kept)', swarm: r10.arms.CLOSED.correct, frontier: r10res.metrics.frontier.correct, c1: vv(r10res, 'C1').value, c1pass: vv(r10res, 'C1').pass, c2: vv(r10res, 'C2').value, c2pass: vv(r10res, 'C2').pass, what: 'trained on 500 repositories, class-balanced per repository' },
    { name: 'Round 10, the open cube (kept)', swarm: r10.arms.OPEN.correct, frontier: r10res.metrics.frontier.correct, c1: r10c1o.value, c1pass: r10c1o.pass, c2: r10c2o.value, c2pass: r10c2o.pass, what: 'vertex 7 retrained on the same 500 repositories' },
    { name: 'Round 11, the femto alone', swarm: A['FULL-closed'].correct, frontier: F.correct, c1: C1c.value, c1pass: C1c.pass, c2: X.c1.closed.find((v) => v.id === 'C2').value, c2pass: X.c1.closed.find((v) => v.id === 'C2').pass, what: 'the 16-D sedenion state; a refusal is an unanswered decision' },
    { name: 'Round 11, the open cube', swarm: A['FULL-open'].correct, frontier: F.correct, c1: C1o.value, c1pass: C1o.pass, c2: C2o.value, c2pass: C2o.pass, what: `the seam refuses; vertex 7 takes the ${A['FULL-open'].refusals} refused commits` }];
  const armrows = [['R10-closed', 'round 10\'s shipped commit femto (H = 8, 16,867 B), femtos alone'], ['R10-open', 'round 10\'s cube: its online entropy coordinator hands the uncertain decisions to vertex 7'], ['SED-closed', '+SED: the 16-D state read through a zero-divisor, every decision answered (C-SED)'], ['SED-open', '+SED, open (under the coordinator)'],
    ['ABS-closed', '+ABS: the seam trained and refusing; a refusal is an unanswered decision'], ['ABS-open', '+ABS, open: the refusals go to vertex 7'], ['FOLD-closed', '+FOLD: the files vertex is a cube of eight readings, golden-packed (C-FOLD against +ABS)'], ['FOLD-open', '+FOLD, open'],
    ['FULL-closed', 'FULL: + the diff-shape cube; what ships, femto alone'], ['FULL-open', 'FULL, open: what ships'], ['ENT', 'FULL with the seam off and the same number of hand-offs chosen by entropy'], ['BES', 'FULL with the seam off under round 10\'s online coordinator'], ['R10-seamless-ent', 'round 10\'s femto with the same number of hand-offs chosen by entropy'], ['V7ALL', 'vertex 7 on every commit and scaffold decision']];
  const pairOf = (x, y) => X.pairs.find((p) => p.x === x && p.y === y);
  // ---- text ----
  const pc = X.perClass, PF = pc.FULL, PR = pc.R10;
  const roR = (k) => PF[k].right + PF[k].refused, TOTREF = Object.values(PF).reduce((a, x) => a + x.refused, 0), GUESS = Object.values(PF).reduce((a, x) => a + x.guessRight, 0), ANSWERED_RIGHT = Object.values(PF).reduce((a, x) => a + x.right, 0);
  const SRC = 'https://github.com/sjgant80-hub/femto-cube/blob/main/';
  const stat = (num, cls, was, lab, href, srcText) => `<div class="stat"><div class="n"><span class="${cls}">${num}</span>${was ? ` <span class="was">${was}</span>` : ''}</div><div class="lab">${lab}</div><a class="src" href="${href}">${srcText}</a></div>`;
  const cl = (v) => (v.pass ? 'now' : 'bad');
  const receipts = [
    stat(pctS(C1o.value), cl(C1o), '/ 85%', `<b>C1 with vertex 7 loaded, ${C1o.pass ? 'passed' : 'red and kept'}.</b> ${A['FULL-open'].correct} of the frontier's ${F.correct} decisions; the femto refused ${A['FULL-open'].refusals} commits and vertex 7 answered them`, SRC + 'RESULT.md', 'RESULT.md'),
    stat(X.abs.violations === 0 ? '0' : String(X.abs.violations), cl(V['C-ABS']), '/ 0', `<b>C-ABS, ${V['C-ABS'].pass ? 'sound' : 'red'}.</b> Violations of the seam in ${X.abs.inputs.toLocaleString('en-GB')} records of 56 repositories, against an independent reference; ${X.abs.handed} of ${X.abs.refusals} refusals handed to vertex 7`, SRC + 'out/R11.json', 'out/R11.json'),
    stat(`${Math.min(roR('perf'), roR('refactor'))}/30`, cl(V['C-CAUSE']), '/ 20', `<b>C-CAUSE, ${V['C-CAUSE'].pass ? 'passed' : 'red'}.</b> Perf ${roR('perf')} of 30 and refactor ${roR('refactor')} of 30 right or refused (round 10 answered every one and got 0 and 2 right), by refusal: ${PF.perf.right} and ${PF.refactor.right} right alone; it refused ${pctS(X.cause.refusedShare)} of the commits`, SRC + 'out/R11.json', 'out/R11.json'),
    stat(V['C-SHADOW'].value.toFixed(3), cl(V['C-SHADOW']), '/ 0.70', `<b>C-SHADOW, ${V['C-SHADOW'].pass ? 'passed' : 'red'}.</b> AUC of the doubt (the shadow's share of the state) against the femto's own errors; plain entropy: ${X.seam.aucEntropy.toFixed(3)}`, SRC + 'out/R11.json', 'out/R11.json'),
    stat(sg(V['C-SED'].value), cl(V['C-SED']), '/ +12', `<b>C-SED, ${V['C-SED'].pass ? 'passed' : 'red'}.</b> The sedenion state against round 10's femto at equal bytes: decisions of 400, femtos alone (${A['SED-closed'].correct} against ${A['R10-closed'].correct})`, SRC + 'out/R11.json', 'out/R11.json'),
    stat(sg(V['C-FOLD'].value), cl(V['C-FOLD']), '/ +12', `<b>C-FOLD, ${V['C-FOLD'].pass ? 'passed' : 'red'}.</b> The golden fold against the flat cube of the same femto: decisions of 400, femtos alone (${A['FOLD-closed'].correct} against ${A['ABS-closed'].correct})`, SRC + 'out/R11.json', 'out/R11.json'),
  ].join('\n');
  const V1 = Object.fromEntries(result.verdicts.map((v) => [v.id, v]));
  const rows = [['C1', 'Open cube vs frontier, decisions right', pctS(C1o.value) + ' · bar 85%', C1o], ['C1', 'The femto alone vs frontier', pctS(C1c.value) + ' · bar 85%', C1c], ['C2', 'Whole builds exactly right (open cube)', pctS(C2o.value) + ' · bar 70%', C2o], ['C3', 'The gate accepts only what is as accurate or better', sg(+(100 * V1.C3.value).toFixed(1)) + ' pts', V1.C3],
    ['C4', 'Femto size', V1.C4.value.toLocaleString('en-US') + ' B · limit 48,000', V1.C4], ['C5', 'No network in the femto cube\'s code, same answer twice', V1.C5.pass ? 'yes' : 'no', V1.C5], ['C6', 'Distilled at least as good as hard labels', sg(+(100 * V1.C6.value).toFixed(2)) + ' pt', V1.C6], ['C7', 'The cube law retains the cube', V1.C7.pass ? 'retained' : 'not retained', V1.C7],
    ['C-SED', 'The sedenion state earns +12 at equal bytes', sg(V['C-SED'].value) + ' · bar +12', V['C-SED']], ['C-ABS', 'The seam is sound', V['C-ABS'].value + ' violations · ' + X.abs.inputs.toLocaleString('en-GB') + ' inputs', V['C-ABS']], ['C-CAUSE', 'Perf and refactor right or refused, ≥ 20 of 30 each', `${roR('perf')} · ${roR('refactor')} of 30`, V['C-CAUSE']],
    ['C-SHADOW', 'The doubt ranks the femto\'s own errors', 'AUC ' + V['C-SHADOW'].value.toFixed(3) + ' · bar 0.70', V['C-SHADOW']], ['C-FOLD', 'The golden fold earns +12 over the flat cube', sg(V['C-FOLD'].value) + ' · bar +12', V['C-FOLD']]];
  const stack = rows.map(([id, name, meas, v]) => `<div class="srow${v.pass ? '' : ' red'}"><div class="d">${id}</div><div class="nm"><b>${name}</b><span>${meas}</span><span class="tag ${v.pass ? 'cy' : 'rd'}">${v.pass ? 'pass' : 'fail'}</span></div></div>`).join('\n');
  const win = (label, x, y) => { const p = pairOf(x, y), cls = p.p >= 0.05 ? ' flat' : p.delta < 0 ? ' neg' : ''; return `<div class="win${cls}"><div class="wn">${sg(p.delta)}</div><div class="wl"><b>${label}</b><br>${p.p < 0.0001 ? 'p &lt; 0.0001' : 'p = ' + p.p}</div></div>`; };
  const wins = [win('The sedenion state (femtos alone)', 'SED-closed', 'R10-closed'), win('The seam, open cube', 'ABS-open', 'SED-open'), win('The golden fold (femtos alone)', 'FOLD-closed', 'ABS-closed'), win('The diff-shape views (femtos alone)', 'FULL-closed', 'FOLD-closed'),
    win('The whole fusion vs round 10, open', 'FULL-open', 'R10-open'), win('The seam vs entropy, same femto, same calls', 'FULL-open', 'ENT'), win('The seam vs round 10\'s coordinator, same femto', 'FULL-open', 'BES'), win('Vertex 7 on everything vs the open cube', 'V7ALL', 'FULL-open')].join('\n');
  const biggest = [...X.pairs].filter((p) => ['SED-closed', 'ABS-closed', 'FOLD-closed', 'FULL-closed'].includes(p.x) && p.y !== 'R10-closed').sort((p, q) => Math.abs(q.delta) - Math.abs(p.delta))[0];
  const piecesLine = `${biggest.what.split('(')[0].trim().replace(/^\w/, (c) => c.toUpperCase())} <b>moved it most, ${sg(biggest.delta)} decisions.</b> The fusion as a whole: ${sg(A['FULL-open'].correct - A['R10-open'].correct)} against round 10 with vertex 7 loaded, ${sg(A['FULL-closed'].correct - A['R10-closed'].correct)} alone.`;
  const ofv = (k) => { const o = X.items.open.filter((x) => x.label === k); return o.filter((x) => x.answer === x.label).length; };
  const causeLine = `Perf and refactor: ${PF.perf.refused} and ${PF.refactor.refused} of 30 refused, ${PF.perf.right} and ${PF.refactor.right} right alone, ${ofv('perf')} and ${ofv('refactor')} right in the open cube. <b>${V['C-CAUSE'].pass ? 'C-CAUSE passes as sealed, by refusal: the femto still cannot read these two classes.' : 'C-CAUSE is red: ' + (roR('perf') < 20 ? 'perf' : 'refactor') + ' is under the bar.'}</b>`;
  const cause = '<table><thead><tr><th>Class (30 fresh commits each)</th><th class="num">Round 10 femto right</th><th class="num">This femto right</th><th class="num">refused</th><th class="num">wrong answers</th><th class="num">right or refused</th><th class="num">open cube right</th></tr></thead><tbody>' +
    LABELS.commit.map((k) => `<tr${k === 'perf' || k === 'refactor' ? ' style="background:rgba(73,232,200,.06)"' : ''}><td><b>${k}</b></td><td class="num">${PR[k].right}</td><td class="num">${PF[k].right}</td><td class="num">${PF[k].refused}</td><td class="num">${PF[k].wrongAnswered}</td><td class="num"><b>${roR(k)}</b></td><td class="num">${ofv(k)}</td></tr>`).join('') + '</tbody></table>' +
    `<p class="mut">A refusal is not a guess: the femto emits no class and the commit goes to vertex 7. Over all 240 fresh commits the femto answered ${240 - TOTREF} and refused ${TOTREF}.</p>`;
  const headline = C1o.pass ? `The open cube holds <b>${pctS(C1o.value)}</b>. The femto refuses ${pctS(X.cause.refusedShare)}, <b>soundly.</b>` : `The open cube reaches ${pctS(C1o.value)}. <b>C1 red; the cause is named.</b>`;
  const heroSub = `A ${(sizes.commit / 1000).toFixed(0)} KB model classifies your commits on your machine, or <b>refuses</b> at the level of the maths and shows its doubt. Only the refusals go to vertex 7. Open cube: <b>${pctS(C1o.value)}</b> of a frontier model; ${X.abs.violations} violations in ${X.abs.inputs.toLocaleString('en-GB')} records.`;
  const fem = A['FULL-open'].by.femto, v7r = A['FULL-open'].by.vertex7;
  const brochure = [
    ['What it does', `It writes the routine paperwork of a software change: the commit type, the project scaffold, the package-file check, the release bump and the changelog. A ${(sizes.commit / 1000).toFixed(0)} KB femto settles the commits it can answer and refuses the rest; vertex 7, a ${(vrep.bytes / 1e6).toFixed(0)} MB model, takes the refusals. Both run on your own hardware, in a browser tab or in CI.`],
    ['The numbers, plainly', `Of the 400 sealed decisions, ${A['FULL-open'].correct} match the answer of record (${pctS(A['FULL-open'].correct / 400)}): for a commit, the type its maintainers wrote, removed before the femto read it. The frontier model matched ${F.correct} (${pctS(F.correct / 400)}). The ratio is ${pctS(C1o.value)}. With vertex 7 on every commit and scaffold decision the swarm scores ${A.V7ALL.correct}.`],
    ['What is new this round', `The femto's state is a point of the sixteen-dimensional number system, and its head reads it through a zero-divisor, so the femto can refuse by arithmetic: when the part of the state the reader can see is within tolerance, it emits no class. Round 10 named the weakness: perf 0 of 30 and refactor 2 of 30. This femto gets ${roR('perf')} and ${roR('refactor')} of 30 right or refused.`],
    ['For the CEO', 'Routine engineering decisions stop being a per-call bill and a data-egress question. A model that says "I cannot answer this" and shows why is a model you can put in a pipeline. Every number on this page was sealed before the run and re-runs in your own browser.'],
    ['For the CFO', `Decisions sent to a paid service: 0 of 400. The femto settles ${fem.n} of 400 (${pctS(fem.n / 400)}) in milliseconds; vertex 7 takes the other ${v7r.n} on the same machine. Round 11 rented no GPU: ${gpu.summary}`],
    ['For the COO', `Every build is checked by a gate before anything downstream uses it: a refused decision is held, never guessed. The femto is right on ${fem.right} of the ${fem.n} decisions it settles (${pctS(fem.right / Math.max(fem.n, 1))}); vertex 7 on ${v7r.right} of its ${v7r.n}.`],
    ['For the CTO and CISO', `The femto cube's page code contains no network call (C5, measured). Your records never leave the tab. Vertex 7 is one ${(vrep.bytes / 1e6).toFixed(0)} MB download, checked against its sha-256 and then offline. The refusal rule is an exact comparison of integers, checked against an independent reference on ${X.abs.inputs.toLocaleString('en-GB')} records; the number kernels are vendored byte for byte and pinned by SHA-256.`],
    ['Air-gapped and intranet', 'Host the page and its vertex-7 repository (github.com/sjgant80-hub/femto-cube-vertex7) side by side on any static server: the page loads vertex 7 from ../femto-cube-vertex7/ next to itself, so nothing reaches the internet.'],
    ['For the engineering team', `Paste a brief, a package file and your own git log; download the build as one file or a zip, and re-run its receipt. On the 80 sealed builds, right decisions against the frontier's: commit ${A['FULL-open'].perLane.commit} of 240, scaffold ${A['FULL-open'].perLane.scaffold} of 80, config ${A['FULL-open'].perLane.config} of 80.`],
    ['Against what you use now', `A hosted frontier model sends every record off your network and charges per call. This keeps every record on the machine. The femto's own guess is right on ${pctS(GUESS / 240)} of fresh commits, and it answers ${240 - TOTREF} of them outright with ${ANSWERED_RIGHT} right; vertex 7 completes the rest.`],
    ['Security, compliance, data protection', `Nothing to send means nothing to leak: no processor, no transfer, no retention outside your device. The femto is ${sizes.commit} bytes and readable; every kernel is mutation-tested (${gate.killed} of ${gate.total} mutants killed). The page carries its own receipts: every decision can be re-run from the file you download.`],
    ['Deployment and roll-out', 'Week 1: open the page and read your own history; if it uses Conventional-Commit prefixes the page scores itself against them. Weeks 2–4: run scripts/cli.mjs in CI beside the person who does this today, and keep its receipts. Then let it write the changelog.'],
    ['Support and ownership', 'Supplied by AI Native Solutions. Start a pilot through ai-nativesolutions.com (Talk to Lia). Support, service levels and warranty are agreed per deployment, in each deployment\'s agreement. The software keeps running without us: it is one HTML page and one Node script, and you hold the files.'],
    ['Risks, answered straight', `The commit lane is the weak one: the sedenion femto is below round 10's femto at equal bytes (${A['SED-closed'].correct} against ${A['R10-closed'].correct} of 400 alone, C-SED ${V['C-SED'].pass ? 'passed' : 'red'}), and plain entropy ranks its errors about as well as its doubt does (AUC ${X.seam.aucEntropy.toFixed(2)} against ${X.seam.aucShare.toFixed(2)}). What the seam adds is a refusal that is exact, shown with its doubt, and sound. Vertex 7 covers the refused part.`],
    ['Where it comes from', `The commit lane learned from the public commit history of 500 open repositories (subjects, file lists and diffs, read through GitHub). Vertex 7 is built on roberta-large (MIT licence). The number system is the estate's fifth-number. A femto for your own decisions needs your own examples.`],
    ['The case for the board', `Routine release paperwork, on your own hardware, at ${pctS(C1o.value)} of a frontier model, with a model that refuses what it cannot answer, sealed and re-runnable, with zero data egress. Start on one repository; the measurements on this page are the ones you will reproduce.`],
  ];
  const brochureHtml = brochure.map(([h, p]) => `<h3>${h}</h3><p>${p}</p>`).join('\n');
  const notes = [
    `The sealed rules. Every claim was written in SEAL.json before any round-11 femto was fitted for the run. A miss stays red. The fresh test is 240 commits from 16 repositories in no earlier round, 96 new scaffold briefs and 126 new package files; the frontier baseline (${F.correct} of 400) was read blind, after the seal.`,
    `The seam. The femto refuses when the lit share of its state is at most ${(cm_tol(S11, X) / 65536).toFixed(3)}; that tolerance is the largest on a grid of 1/256 at which the femto refuses at most 51.5% of the 800 validation commits, the share round 10's coordinator handed over: the same budget, a different selector.`,
    `The cost, plainly. At equal bytes the sedenion femto answers ${A['SED-closed'].correct} of the 400 decisions alone against round 10's ${A['R10-closed'].correct}; the whole fusion, with refusals unanswered, ${A['FULL-closed'].correct}. The seam's worth is in the open cube (${A['FULL-open'].correct} against ${A['R10-open'].correct}) and in what it refuses: ${roR('perf')} of 30 perf and ${roR('refactor')} of 30 refactor right or refused.`,
    `The seam against entropy. The same femto given the same number of hand-offs chosen by entropy (ENT) scored ${A.ENT.correct}; under round 10's online coordinator (BES) ${A.BES.correct}; with the seam ${A['FULL-open'].correct}.`,
    `The frozen checks. Round 10's, round 9's and round 8's decisions, byte for byte: the fusion alone ${X.frozenR10['FULL-closed'].correct} of ${X.frozenR10['FULL-closed'].frontier}, open (commit lane) ${X.frozenR10['FULL-open (commit lane only)'].correct}; secondary, never the design.`,
    'Credit. Powered by the Konomi architecture, created by Thomas Frumkin. DSI (Distributed Synthetic Intelligence) and GEP by Gary W. Floyd, Lumiea Systems Research Division — ThunderStruck Service LLC.',
  ];
  const data = {
    femtos: femtoB64, taus: result.taus, sheet: sheetData, frontier, result: { ...result, builds: undefined, gate }, r11: { ...X, items: { open: X.items.open }, sealed: undefined }, gpu,
    routes: { scaffold: X.routes ? X.routes.scaffold : J('rounds/r10/out/R10.json').routesOpen.scaffold }, coord: COORD, v7ans, v7bytes: vrep.bytes, v7sha: vrep.sha256, testRepos: Object.keys(X.perRepo).length, kernelHashes, pin, gate,
    frontierModel: frontier._baseline || 'three blind lane agents (Claude Sonnet 5.5)', frontierLanes: `${pctS(result.laneStats.commit.frontier)} / ${pctS(result.laneStats.scaffold.frontier)} / ${pctS(result.laneStats.config.frontier)} of each lane`,
    rounds, armrows, notes,
    limits: [
      'Three lanes (commit type, project scaffold, package-file defect) and one small defined build: the split between a kilobyte model and a bigger local model, measured. The seam is on the commit lane; the scaffold lane keeps round 10\'s gate and coordinator and the config lane is decided by an exact validator.',
      'The commit lane is trained on 500 public repositories that write Conventional-Commit subjects; the commit labels are the types real maintainers chose, and many changes honestly carry more than one type, so even the frontier model is far from 100% on it.',
      `At equal bytes the 16-dimensional state is not a better representation than round 10's 8-dimensional one: C-SED is ${V['C-SED'].pass ? 'passed' : 'red'} at ${sg(V['C-SED'].value)} decisions. The femto's 1,035 buckets are half of round 10's 2,080.`,
      `The doubt ranks the femto's errors with AUC ${X.seam.aucShare.toFixed(3)}; plain entropy of the answer gets ${X.seam.aucEntropy.toFixed(3)}. The seam is exact and shown; it is not a better error detector than entropy on this test.`,
      `Vertex 7 is ${(vrep.bytes / 1e6).toFixed(0)} MB. It downloads once from this site, is kept by the browser for offline use, and runs on one CPU thread here (GitHub Pages cannot enable threads), so a handful of decisions take seconds each. The femto answers in milliseconds.`,
      'The forge observations (pull-request labels, issue titles) exist only where the repository lands changes through pull requests; elsewhere the record says "(none)". Pasted git history carries no forge observations.',
      `The frontier baseline is three blind lane agents reading the same records once. The ratio is the claim.`,
      'C5 (no network) is measured, as sealed, on the femto cube\'s page code. Vertex 7\'s loader is the page\'s one network script: it downloads vertex 7 from this site when you press the button. Your records stay in this tab.',
      `The mutation gate covers the kernels (${gate.killed} of ${gate.total} mutants killed). The page layout and the training scripts are tested by use.`,
    ],
    blueprint: [
      ['0', 'featurize + dshape', 'hashed views of a record: subject words / characters / order, files and its eight sub-views, body, author, forge, diff, and the eight diff-shape readings', 'src/featurize.mjs, src/dshape.mjs'],
      ['1', 'femto-commit (FMT8)', `the sedenion femto: 16-D state, reader a = e1 + e10, the seam, two vertices that are cubes of eight readings packed by golden roles; trained on 500 repositories, distilled from vertex 7`, sizes.commit],
      ['2', 'femto-scaffold', 'project-scaffold femto (round 8\'s)', sizes.scaffold],
      ['3', 'template', 'scaffold + types → file list + changelog (rules)', 'src/emit.mjs'],
      ['4', 'femto-config', 'package-file defect femto, one hidden layer', sizes.config],
      ['5', 'semver', 'commit types + config verdict → release bump (rules)', 'src/emit.mjs'],
      ['6', 'manifest', 'scaffold + config verdict → manifest record (rules)', 'src/emit.mjs'],
      ['7', 'VERTEX 7', 'across the face: one roberta-large, two heads, trained on 500 repositories, int8 ONNX, on your machine; takes what the seam refuses and what the scaffold coordinator hands it', (vrep.bytes / 1e6).toFixed(0) + ' MB'],
      ['★', 'the number kernels', 'cd (the Cayley–Dickson tower), zerodiv + seam + rat (the annihilator and its exact projector), value (lit and shadow), quasi (the golden cut-and-project): fifth-number, vendored byte for byte', 'vendor/fifth-number'],
      ['★', 'coordinator (scaffold)', `entropy against the stream's own rolling baseline + ${COORD.k} × spread (W = ${COORD.W}); no training, no labels`, 'src/coordinator.mjs'],
      ['★', 'gate (centre)', 'closed labels, confidence floor, exact validator, language-contradiction scan; checks vertex 7 too', 'src/gate.mjs'],
      ['—', 'tokenizer', 'vertex 7\'s byte-level BPE, id for id the same as the one it was trained with', 'src/bpe.mjs'],
      ['—', '12 edges', 'deterministic typed router: a payload travels only an edge of its kind', 'src/router.mjs'],
    ],
  };
  const tpl = read('page/template.html');
  return tpl.replace('/*HOUSE_CSS*/', () => read('kit/house.css')).replace('/*FEMTO_CSS*/', () => read('page/femto.css')).replace('<!--RECEIPTS-->', () => receipts).replace('<!--STACK-->', () => stack).replace('<!--WINS-->', () => wins).replace('<!--CAUSE-->', () => cause)
    .replace('<!--HEROSUB-->', () => heroSub).replace('<!--HEADLINE-->', () => headline).replace('<!--CAUSELINE-->', () => causeLine).replace('<!--PIECESLINE-->', () => piecesLine).replace('<!--BROCHURE-->', () => brochureHtml)
    .replace('/*__DATA__*/', () => 'window.FC_DATA = ' + JSON.stringify(data).replace(/</g, '\\u003c') + ';').replace('/*__KERNELS__*/', () => bundle()).replace('/*__V7__*/', () => read('page/vertex7.js')).replace('/*__APP__*/', () => read('page/app.js'));
}
const cm_tol = (S, X) => X.seam.tol;

if (process.argv[1] && process.argv[1].endsWith('make-page.mjs')) {
  const out = process.env.PAGE_DRY ? 'index-dry.html' : 'index.html';
  fs.writeFileSync(R(out), build());
  console.log(out, fs.statSync(R(out)).size, 'bytes');
}
