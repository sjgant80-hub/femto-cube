// app.js — the page's behaviour. Everything runs locally; the only inputs are the data object and the gated kernels bundled beside it.
(function () {
  'use strict';
  const D = window.FC_DATA, M = window.FC_M;
  const { unpack } = M.femto, { runBuild, score, expectedArtifacts, classify } = M.build, { EDGES, VERTICES } = M.router, { judge, LANE_LABELS } = M.gate, CO = M.coordinator;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const models = {};
  for (const l of ['commit', 'scaffold', 'config']) models[l] = unpack(b64(D.femtos[l]));
  const taus = D.taus, R = D.result;
  const pct = (x) => (Number.isFinite(x) ? (100 * x).toFixed(1) + '%' : '–');
  const sheet = D.sheet;

  // ---------- the sealed result ----------
  const v = R.verdicts, byId = Object.fromEntries(v.map((x) => [x.id, x]));
  const passN = v.filter((x) => x.pass).length;
  const sw = R.metrics.swarm, fr = R.metrics.frontier;
  const swAcc = sw.correct / sw.total, frAcc = fr.correct / fr.total;
  $('claims').innerHTML = '<table><thead><tr><th>#</th><th>Sealed claim</th><th class="num">Measured</th><th class="num">Bar</th><th>Result</th></tr></thead><tbody>' + v.map((x) => {
    const val = x.id === 'C1' || x.id === 'C2' ? pct(x.value) : x.id === 'C4' ? x.value + ' B' : x.id === 'C3' || x.id === 'C6' ? (x.value >= 0 ? '+' : '') + (100 * x.value).toFixed(1) + ' pts' : x.id === 'C5' || x.id === 'C7' ? (x.value ? 'yes' : 'no') : x.value;
    const bar = x.id === 'C1' || x.id === 'C2' ? pct(x.bar) : x.id === 'C4' ? '≤ ' + x.bar + ' B' : x.id === 'C3' || x.id === 'C6' ? '≥ 0' : 'yes';
    return `<tr><td>${x.id}</td><td>${esc(x.claim)}</td><td class="num">${val}</td><td class="num">${bar}</td><td><span class="tag ${x.pass ? 'pass' : 'fail'}">${x.pass ? 'PASS' : 'FAIL'}</span></td></tr>`;
  }).join('') + '</tbody></table>';
  const L = R.laneStats, T = R.teacher;
  $('lanes').innerHTML = '<table><thead><tr><th>Lane</th><th class="num">Test items</th><th class="num">Femto (raw)</th><th class="num">Gate accepts</th><th class="num">Right when accepted</th><th class="num">Frontier</th><th class="num">GPU teacher</th><th class="num">Femto size</th></tr></thead><tbody>' +
    ['commit', 'scaffold', 'config'].map((l, i) => `<tr><td>${l}</td><td class="num">${L[l].n}</td><td class="num">${pct(L[l].femtoRaw)}</td><td class="num">${pct(L[l].gateAccepted)}</td><td class="num">${pct(L[l].acceptedAcc)}</td><td class="num">${pct(L[l].frontier)}</td><td class="num">${T[l] ? pct(T[l].test_acc) : '–'}</td><td class="num">${R.metrics.sizes[i]} B</td></tr>`).join('') +
    '</tbody></table><p class="mut">Commit lane: real maintainer-chosen types from ' + D.testRepos + ' public repositories no model ever saw — many are genuinely ambiguous, so even a frontier model is far from 100%. Scaffold lane: briefs written by the frontier model in a fresh session, independent of the training generator. Config lane: real npm package files from packages no model ever saw, defects added by mutation, truth from an exact validator. The GPU-teacher column is the accuracy of the teacher model on the same full test set.</p>';
  $('gpucost').textContent = D.gpu ? `The one-time GPU rental here: ${D.gpu.summary}.` : '';
  $('gatecount').textContent = R.gate ? `${R.gate.killed} of ${R.gate.total}` : 'n/a';
  $('addr').textContent = R.metrics.cube.address ? R.metrics.cube.address.slice(0, 22) + '…' : 'n/a';
  $('rounds').innerHTML = '<table><thead><tr><th>Round</th><th class="num">Swarm / frontier (400 decisions)</th><th class="num">C1 (bar 85%)</th><th class="num">C2 (bar 70%)</th><th>What changed</th></tr></thead><tbody>' + D.rounds.map((x) => `<tr><td>${esc(x.name)}</td><td class="num">${x.swarm} / ${x.frontier}</td><td class="num"><span class="tag ${x.c1pass ? 'pass' : 'fail'}">${pct(x.c1)} ${x.c1pass ? 'PASS' : 'FAIL'}</span></td><td class="num"><span class="tag ${x.c2pass ? 'pass' : 'fail'}">${pct(x.c2)} ${x.c2pass ? 'PASS' : 'FAIL'}</span></td><td>${esc(x.what)}</td></tr>`).join('') + '</tbody></table>';
  // ---------- round 8: the cube ----------
  const VIEWN = ['subject words', 'subject order', 'subject characters', 'subject surface', 'files touched', 'shape of the change', 'body', 'author', 'round 8\'s observations in one bag', 'the diff', 'the forge: PR labels and issue titles', 'file paths', 'extensions', 'top directories', 'A / M / D counts', 'tests vs source', 'lock, package, CI, config files', 'docs and examples', 'file names', 'the eight files views in one bag', 'every observation in one bag'];
  const relu = (a) => a.map((v) => Math.max(0, v)), softm = (z) => { const mx = Math.max(...z), e = z.map((v) => Math.exp(v - mx)), t = e.reduce((a, b) => a + b, 0); return e.map((v) => v / t); };
  const ent = (p) => -p.reduce((a, x) => a + (x > 0 ? x * Math.log(x) : 0), 0) / Math.log(p.length);
  if (D.r8) {
    const C = D.r8.cube, A = C.arms, lane3 = (x) => x.perLane.commit + ' / ' + x.perLane.scaffold + ' / ' + x.perLane.config, p1 = (n, d) => (Number.isFinite(n) ? (100 * n / d).toFixed(1) + '%' : '–');
    const row = (key, name, note) => { const x = A[key]; return `<tr><td><b>${esc(key)}</b> ${esc(name)}</td><td class="num"><b>${x.correct}</b> / 400</td><td class="num">${lane3(x)}</td><td class="num">${p1(x.raw.commit, 240)} / ${p1(x.raw.scaffold, 96)}</td><td class="num">${x.bytes} B</td><td>${esc(note)}</td></tr>`; };
    $('cubetable').innerHTML = '<table><thead><tr><th>Arm</th><th class="num">Right</th><th class="num">commit / scaffold / config</th><th class="num">raw commit / scaffold</th><th class="num">Bytes</th><th>What it is</th></tr></thead><tbody>' +
      D.r8.cuberows.map(([k, n, note]) => row(k, n, note)).join('') +
      `<tr><td>Unshrunk GPU teachers answering directly (the ceiling)</td><td class="num"><b>${C.teachers.correct}</b> / 400</td><td class="num">${lane3(C.teachers)}</td><td class="num">–</td><td class="num">–</td><td>no size limit, no gate; the commit teacher reads the same record</td></tr><tr><td>Frontier model (blind, recorded)</td><td class="num"><b>${fr.correct}</b> / 400</td><td class="num">–</td><td class="num">–</td><td class="num">–</td><td>the denominator of C1; it reads the same record; the bar is 85% of it = ${Math.ceil(0.85 * fr.correct)}</td></tr></tbody></table>`;
    $('cubeclaims').innerHTML = '<table><thead><tr><th>#</th><th>Sealed claim</th><th class="num">Measured</th><th class="num">Bar</th><th>Result</th></tr></thead><tbody>' + C.verdicts.map((x) => `<tr><td>${x.id}</td><td>${esc(x.claim)}</td><td class="num">${x.id === 'C18' ? x.value + ' B' : (x.value >= 0 ? '+' : '') + x.value}</td><td class="num">${x.id === 'C18' ? '≤ ' + x.bar + ' B' : '≥ +' + x.bar}</td><td><span class="tag ${x.pass ? 'pass' : 'fail'}">${x.pass ? 'PASS' : 'FAIL'}</span></td></tr>`).join('') + '</tbody></table>';
    $('cubepieces').innerHTML = '<table><thead><tr><th>Piece</th><th>Measured as (two arms that differ in this piece only)</th><th class="num">whole swarm, decisions</th><th class="num">commit lane, raw items</th><th class="num">sign test p</th></tr></thead><tbody>' + D.r8.cubepieces.map((r) => `<tr><td><b>${esc(r[0])}</b></td><td>${esc(r[1])}</td><td class="num">${r[2] >= 0 ? '+' : ''}${r[2]}</td><td class="num">${r[3] >= 0 ? '+' : ''}${r[3]}</td><td class="num">${r[4]}</td></tr>`).join('') + '</tbody></table><p class="mut">The sign test counts items one arm gets right and the other wrong and asks whether that split could be a coin flip (exact, two-sided); with 240 commit items a difference under about 10 items is within noise. Post-hoc and descriptive, not a claim.</p>';
    $('cubeindep').innerHTML = '<table><thead><tr><th>Nodes (fresh commit test, no labels used)</th><th class="num">latent energy NOT common after the best rotations</th><th class="num">…with no rotation</th><th class="num">mean |correlation| across cube edges</th></tr></thead><tbody>' + Object.entries(C.independence).map(([k, v]) => `<tr><td>${esc(k)}</td><td class="num">${(100 * v.unsharedAfterRotation).toFixed(1)}%</td><td class="num">${(100 * v.unsharedUnrotated).toFixed(1)}%</td><td class="num">${v.meanAbsEdgeCorrelation}</td></tr>`).join('') + '</tbody></table><p class="mut">0% = the nodes say the same thing (redundant views); 100% = unrelated. Independent observations of one commit should leave a large share that is not common; eight re-readings of one string should leave little.</p>';
    $('cubenote').innerHTML = D.r8.cubenote.map((x) => `<p style="margin:.3em 0">${esc(x)}</p>`).join('');
  }
  // ---------- ROUND 10: the open cube on the new training substrate — tables, the coordinator, vertex 7, a repository's own history ----------
  const O = D.open, CD = D.coord, A9 = O.arms, sg = (n) => (n >= 0 ? '+' : '−') + Math.abs(n);
  $('armtable').innerHTML = '<table><thead><tr><th>Arm</th><th class="num">Right / 400</th><th class="num">commit / scaffold / config</th><th class="num">vertex 7 called</th><th class="num">femtos settled</th><th class="num">Bytes</th><th>What it is</th></tr></thead><tbody>' +
    D.armrows.filter(([k]) => A9[k]).map(([k, note]) => { const x = A9[k]; return `<tr><td><b>${esc(k)}</b></td><td class="num"><b>${x.correct}</b></td><td class="num">${x.perLane.commit} / ${x.perLane.scaffold} / ${x.perLane.config}</td><td class="num">${x.calls}</td><td class="num">${x.femto}</td><td class="num">${x.bytes}</td><td>${esc(note)}</td></tr>`; }).join('') +
    `<tr><td><b>Frontier</b></td><td class="num"><b>${fr.correct}</b></td><td class="num">${D.frontierLanes}</td><td class="num">–</td><td class="num">–</td><td class="num">–</td><td>${esc(D.frontierModel)}. The bar is 85% of it: ${Math.ceil(0.85 * fr.correct)}.</td></tr></tbody></table>`;
  const claimRow = (x, meas, bar) => `<tr><td>${esc(x.id)}</td><td>${esc(x.claim)}</td><td class="num">${meas}</td><td class="num">${bar}</td><td><span class="tag ${x.pass ? 'pass' : 'fail'}">${x.pass ? 'PASS' : 'FAIL'}</span></td></tr>`;
  $('openclaims').innerHTML = '<table><thead><tr><th>#</th><th>Sealed claim</th><th class="num">Measured</th><th class="num">Bar</th><th>Result</th></tr></thead><tbody>' +
    O.c1.open.map((x) => claimRow({ ...x, id: x.id + ' · open cube' }, pct(x.value), pct(x.bar))).join('') + O.c1.closed.map((x) => claimRow({ ...x, id: x.id + ' · femtos alone' }, pct(x.value), pct(x.bar))).join('') +
    O.verdicts.map((x) => claimRow(x, x.id === 'C19' ? pct(x.value) + ' settled by the femtos' : x.id === 'C24' ? (100 * x.value).toFixed(1) + ' pt gap' : sg(x.value), x.id === 'C19' ? '≥ 50% / ≤ 50%' : x.id === 'C24' ? '≤ ' + (100 * x.bar).toFixed(0) + ' pt' : '≥ +' + x.bar)).join('') + '</tbody></table>';
  $('openpairs').innerHTML = '<table><thead><tr><th>Piece</th><th>Two arms that differ in it only</th><th class="num">decisions</th><th class="num">right only in the first / only in the second</th><th class="num">sign test p</th></tr></thead><tbody>' +
    O.pairs.map((p) => `<tr><td><b>${esc(p.what)}</b></td><td class="mono">${esc(p.x)} vs ${esc(p.y)}</td><td class="num">${sg(p.delta)}</td><td class="num">${p.xOnly} / ${p.yOnly}</td><td class="num">${p.p < 0.0001 ? '&lt; 0.0001' : p.p}</td></tr>`).join('') + '</tbody></table><p class="mut">The sign test counts the decisions one arm gets right and the other wrong, over the commit and scaffold decisions, and asks whether that split could be a coin flip (exact, two-sided). Descriptive, not a claim.</p>';
  $('frozen').innerHTML = '<table><thead><tr><th>An earlier round\'s 400 decisions, byte for byte</th><th class="num">Right</th><th class="num">That round\'s frontier</th><th class="num">Ratio</th><th class="num">vertex 7 called</th></tr></thead><tbody>' + [['Round 9', O.frozenR9], ['Round 8', O.frozenR8]].flatMap(([r, F]) => Object.entries(F).map(([k, x]) => [r + ', ' + k, x])).map(([k, x]) => `<tr><td>${esc(k)}</td><td class="num">${x.correct}</td><td class="num">${x.frontier}</td><td class="num">${pct(x.ratio)}</td><td class="num">${x.calls}</td></tr>`).join('') + '</tbody></table>';
  $('opennote').innerHTML = D.notes.map((x) => `<p style="margin:.3em 0">${esc(x)}</p>`).join('');

  // ---------- the coordinator, live: each decision's entropy against its own stream's rolling baseline ----------
  // routes: null = run the coordinator over THIS task's own records (a user's history, oldest first); or the recorded routes of a sealed build (its repository's stream)
  function planFor(task, sealedIds) {
    const plan = [], k = CD.k, W = CD.W;
    const hs = task.changes.map((c) => CO.surprise(models.commit, c)), live = CO.stream(hs, { prior: CD.prior.commit, k, W });
    task.changes.forEach((c, i) => {
      const out = classify('commit', models.commit, c), ok = judge('commit', c, out, taus.commit).verdict === 'ACCEPT', rec = sealedIds ? D.routes.commit[sealedIds.commit[i]] : live[i];
      plan.push({ lane: 'commit', text: c, out, ok, h: rec.h, thr: rec.thr, route: rec.route, go: !ok || rec.route, id: sealedIds ? sealedIds.commit[i] : null });
    });
    const out = classify('scaffold', models.scaffold, task.brief), ok = judge('scaffold', task.brief, out, taus.scaffold).verdict === 'ACCEPT';
    const srec = sealedIds ? D.routes.scaffold[sealedIds.scaffold] : CO.stream([CO.surprise(models.scaffold, task.brief)], { prior: CD.prior.scaffold, k, W })[0];
    plan.push({ lane: 'scaffold', text: task.brief, out, ok, h: srec.h, thr: srec.thr, route: srec.route, go: !ok || srec.route, id: sealedIds ? sealedIds.scaffold : null });
    const cout = classify('config', models.config, task.config);
    plan.push({ lane: 'config', text: task.config, out: cout, ok: judge('config', task.config, cout, taus.config).verdict === 'ACCEPT', h: NaN, thr: NaN, route: false, go: false });
    return plan;
  }
  const v7state = () => (window.FC_V7 ? window.FC_V7.state() : { status: 'missing' });
  async function handFor(plan, sealed) { // vertex 7's answers for the decisions handed across: recorded for a sealed build, live (on this machine) for your own text
    const hand = { commit: [] };
    if (sealed) { plan.forEach((p, i) => { if (!p.go) return; const a = D.v7ans[p.lane][p.id]; if (p.lane === 'commit') hand.commit[i] = a; else hand.scaffold = a; }); return { hand, note: 'recorded answers of vertex 7 (int8 ONNX), the same the sealed run used' }; }
    if (v7state().status !== 'ready') return { hand, note: 'vertex 7 is not loaded: the decisions it would take keep the femto\'s answer (a refused one stays deferred)' };
    for (let i = 0; i < plan.length; i++) { const p = plan[i]; if (!p.go || p.lane === 'config') continue; const a = await window.FC_V7.answer(p.lane, p.text); if (p.lane === 'commit') hand.commit[i] = a; else hand.scaffold = a; }
    return { hand, note: 'vertex 7 ran on this machine (int8 ONNX in your browser)' };
  }
  $('v7load').onclick = async () => {
    if (!window.FC_V7) return;
    $('v7load').disabled = true;
    const st = await window.FC_V7.load((f) => { $('v7stat').textContent = 'loading vertex 7 into this tab: ' + (100 * f).toFixed(0) + '%'; });
    $('v7stat').textContent = st.status === 'ready' ? 'Vertex 7 is loaded and runs on this machine. The build below now uses it.' : 'Vertex 7 did not load: ' + st.error;
    $('v7load').disabled = st.status === 'ready';
    if (st.status === 'ready' && lastBuild && !lastBuild.sealed) runOwn();
  };
  $('v7size').textContent = (D.v7bytes / 1e6).toFixed(0) + ' MB';
  if ($('v7sha')) $('v7sha').textContent = D.v7sha;

  // ---------- a repository's own history: paste `git log -p` and the cube reads the same seven observations it was trained on ----------
  const BOT = /\[bot\]|dependabot|renovate|github-actions|pre-commit-ci|semantic-release|release-please|bot@|-bot\b|\bbot-/i, CCRE = /^(\w+)(?:\([^)]*\))?!?:\s+(.+)$/;
  const PREFIX = /\b(feat|feature|fix|bugfix|hotfix|docs?|refactor|tests?|chore|ci|build|perf|style|revert|types|deps|release|workflow|wip)(\([^)]*\))?!?:\s*/gi;
  const SKIP = /(\.(png|jpe?g|gif|ico|svg|webp|avif|bmp|woff2?|ttf|otf|eot|pdf|zip|gz|tgz|wasm|node|exe|dll|so|dylib|mp4|mp3|wav|webm|snap|map|min\.js|min\.css)$)|(lock\.ya?ml|lock\.json|\.lock|lockb)$|(^|\/)(dist|vendor|node_modules|__snapshots__)\//i;
  const cleanBody = (b) => b.replace(PREFIX, '').split('\n').filter((l) => !/^(co-authored-by|signed-off-by|fixes|closes|resolves|refs?|see|cc|reviewed-by|change-id)\b/i.test(l.trim()) && !/^https?:\/\//i.test(l.trim())).join(' ').replace(/\s+/g, ' ').trim().slice(0, 160);
  let ownTypes = [], ownFor = null; // the history's own Conventional-Commit types (the answers its maintainers wrote), to score the cube against
  function parseGitLog(textIn) { // → records, oldest first; fills ownTypes aligned with them
    ownTypes = [];
    const commits = []; let c = null, mode = '';
    const TYPE = { feat: 'feat', feature: 'feat', fix: 'fix', bugfix: 'fix', hotfix: 'fix', docs: 'docs', doc: 'docs', refactor: 'refactor', test: 'test', tests: 'test', chore: 'chore', style: 'chore', revert: 'chore', types: 'chore', deps: 'chore', release: 'chore', ci: 'ci-build', build: 'ci-build', workflow: 'ci-build', perf: 'perf' };
    for (const line of String(textIn).replace(/\r/g, '').split('\n')) {
      if (line.startsWith('@@@ ')) { c = { author: line.slice(4), subject: null, body: [], files: [], cur: null }; commits.push(c); mode = 'subject'; continue; }
      if (!c) continue;
      if (mode === 'subject') { c.subject = line.trim(); mode = 'body'; continue; }
      if (mode === 'body') { if (line === '@@@') mode = 'patch'; else c.body.push(line); continue; }
      const dg = /^diff --git a\/(.+?) b\/(.+)$/.exec(line);
      if (dg) { c.cur = { path: dg[2], st: 'M', add: [], del: [] }; c.files.push(c.cur); continue; }
      if (!c.cur) continue;
      if (line.startsWith('new file mode')) c.cur.st = 'A'; else if (line.startsWith('deleted file mode')) c.cur.st = 'D';
      else if (line.startsWith('+++ ') || line.startsWith('--- ') || line.startsWith('@@')) continue;
      else if (line.startsWith('+')) c.cur.add.push(line.slice(1)); else if (line.startsWith('-')) c.cur.del.push(line.slice(1));
    }
    return commits.filter((x) => x.subject).reverse().map((x) => {
      const m = CCRE.exec(x.subject), subject = (m ? m[2] : x.subject).replace(/\s*\(#\d+\)\s*$/, '').trim(); ownTypes.push(m && Object.hasOwn(TYPE, m[1].toLowerCase()) ? TYPE[m[1].toLowerCase()] : null);
      const keep = (l) => l.replace(/\s+/g, ' ').trim().replace(PREFIX, '').slice(0, 72), alnum = (l) => (l.match(/[A-Za-z0-9]/g) || []).length >= 3;
      const parts = x.files.filter((f) => !SKIP.test(f.path)).slice(0, 3).map((f) => {
        const left = new Map(); for (const l of f.del) left.set(l.trim(), (left.get(l.trim()) || 0) + 1);
        const add = [], back = new Map(); for (const l of f.add) { const k = l.trim(); if ((left.get(k) || 0) > 0) { left.set(k, left.get(k) - 1); back.set(k, (back.get(k) || 0) + 1); } else if (alnum(k)) add.push('+ ' + keep(l)); }
        const del = []; for (const l of f.del) { const k = l.trim(); if ((back.get(k) || 0) > 0) { back.set(k, back.get(k) - 1); continue; } if (alnum(k)) del.push('- ' + keep(l)); }
        return { path: f.path, add, del };
      }).filter((p) => p.add.length + p.del.length);
      const diff = parts.map((p) => '[' + p.path.split('/').slice(-2).join('/') + '] ' + [...p.add.slice(0, 4), ...p.del.slice(0, Math.max(1, 4 - Math.min(p.add.length, 4)))].slice(0, 4).join(' ¦ ') + ` (+${p.add.length} -${p.del.length})`).join(' ‖ ').slice(0, 520) || '(none)';
      const files = x.files.slice(0, 12).map((f) => f.st + ' ' + f.path).join(', ') + (x.files.length > 12 ? ` (+${x.files.length - 12} more)` : '');
      return [subject, 'files: ' + (files || '(none)'), 'body: ' + (cleanBody(x.body.join('\n')) || '(none)'), 'by: ' + (BOT.test(x.author) ? 'bot' : 'human'), 'labels: (none)', 'issue: (none)', 'diff: ' + diff].join(' ␟ ');
    });
  }
  $('gitparse').onclick = () => {
    const recs = parseGitLog($('gitlog').value);
    if (!recs.length) { $('runstat').textContent = 'No commits found: run the command shown, in your repository, and paste all of its output.'; return; }
    $('changes').value = recs.join('\n'); ownFor = $('changes').value; $('runstat').textContent = 'read ' + recs.length + ' commits from your history (oldest first): building'; runOwn();
  };
  $('gitcmd').textContent = 'git log -n 100 --no-merges -p --format="@@@ %an <%ae>%n%s%n%b%n@@@"';

  // ---------- the open cube's femto, traced: every vertex, the files sub-cube's own leaves, the surface, then the coordinator ----------
  const cm = models.commit, LBL = LANE_LABELS.commit;
  if (cm && cm.open !== undefined) {
    const H = cm.H, decodeH = (h) => softm(Array.from({ length: cm.K }, (_, k) => h.reduce((s, v, q) => s + cm.head.w[k * H + q] * v, cm.head.bias[k]) * cm.head.scale));
    const latOf = (n, text) => { const idx = M.featurize.viewFeatures(n.view, text, n.D); return Array.from(n.b1, (b, j) => idx.reduce((s, i) => s + n.w1[i * H + j], b) * n.s1); };
    const surface = (ls) => { const E = ls.map((a) => ent(decodeH(relu(a)))), nb = (j) => (cm.topo === 1 && ls.length === 8 ? [j ^ 1, j ^ 2, j ^ 4] : ls.map((_, n) => n).filter((n) => n !== j)); const g = E.map((e, j) => nb(j).reduce((s, n) => s + Math.abs(e - E[n]), 0) / nb(j).length), steep = cm.mode === 1 && Math.max(...g) >= cm.coast; const w = steep ? softm(E.map((e, j) => -cm.beta * e - cm.gamma * g[j])) : ls.map(() => 1 / ls.length); return { E, g, w, steep, lat: Array.from({ length: H }, (_, k) => ls.reduce((s, a, j) => s + w[j] * a[k], 0)) }; };
    const says = (lat) => { const p = decodeH(relu(lat)), t = p.indexOf(Math.max(...p)); return esc(LBL[t]) + ` <span class="mut">(p ${p[t].toFixed(2)})</span>`; };
    const commitTests = sheet.flatMap((b) => b.task.changes.map((c, k) => ({ text: c, label: b.truth.types[k], id: b.ids.commit[k] })));
    let pickAt = 0;
    const loadRec = () => { $('cuberec').value = commitTests[pickAt % commitTests.length].text; pickAt += 7; };
    const traceOpen = () => {
      const text = $('cuberec').value;
      const verts = cm.nodes.map((v) => (v.nodes === undefined ? { name: VIEWN[v.view], lat: latOf(v, text) } : (() => { const ls = v.nodes.map((n) => latOf(n, text)), sf = surface(ls); return { name: 'the FILES SUB-CUBE (' + v.nodes.length + ' leaves)', lat: sf.lat, sub: v.nodes.map((n, q) => ({ name: VIEWN[n.view], lat: ls[q], E: sf.E[q], g: sf.g[q], w: sf.w[q] })), steep: sf.steep }; })()));
      const top = surface(verts.map((v) => v.lat)), fin = M.femto.predict(cm, [], text), h = ent(fin.probs), thr = CO.threshold(CO.baseline(CD.prior.commit), CD.k);
      let rows = '';
      verts.forEach((v, j) => {
        rows += `<tr><td class="mono">${j.toString(2).padStart(3, '0')}</td><td><b>${esc(v.name)}</b></td><td>${says(v.lat)}</td><td class="num">${top.E[j].toFixed(2)}</td><td class="num">${top.g[j].toFixed(2)}</td><td class="num">${top.w[j].toFixed(2)}</td></tr>`;
        if (v.sub) rows += v.sub.map((x, q) => `<tr class="mut"><td class="mono">&nbsp;&nbsp;${j.toString(2).padStart(3, '0')}.${q.toString(2).padStart(3, '0')}</td><td>↳ ${esc(x.name)}</td><td>${says(x.lat)}</td><td class="num">${x.E.toFixed(2)}</td><td class="num">${x.g.toFixed(2)}</td><td class="num">${x.w.toFixed(2)}</td></tr>`).join('') + `<tr class="mut"><td></td><td colspan="5">↳ inside the sub-cube the centre ${v.steep ? 'INTERVENES' : 'COASTS'}</td></tr>`;
      });
      $('cubetrace').innerHTML = '<table><thead><tr><th>Vertex</th><th>reads</th><th>says alone</th><th class="num">entropy</th><th class="num">gradient</th><th class="num">weight</th></tr></thead><tbody>' + rows + '</tbody></table>' +
        `<p>The top centre <b>${top.steep ? 'INTERVENES' : 'COASTS'}</b>. The femto answers <b>${esc(LBL[fin.top])}</b> <span class="mut">(p ${fin.p.toFixed(2)})</span>. Entropy of that answer: <b>${h.toFixed(2)}</b>. The coordinator's threshold for a first record (the prior baseline + ${CD.k} × spread): <b>${thr.toFixed(2)}</b>. So ${h > thr ? 'this decision goes <b>across the face to vertex 7</b>' : 'the <b>femtos settle</b> this decision'}. In a real history the baseline is the repository's own, and it moves record by record.</p><p class="mut">Key: <b>entropy</b> 0 = certain, 1 = no idea · <b>gradient</b> how far a vertex disagrees in certainty with its cube neighbours · <b>weight</b> its share of the femto's answer.</p><p id="tracev7"></p>`;
      if (h > thr && v7state().status === 'ready') { $('tracev7').textContent = 'vertex 7 is answering on this machine…'; window.FC_V7.answer('commit', text).then((a) => { $('tracev7').innerHTML = a ? `Vertex 7 answers <b>${esc(a.label)}</b> <span class="mut">(p ${a.p.toFixed(2)})</span>.` : 'Vertex 7 gave no answer.'; }); } else if (h > thr) $('tracev7').innerHTML = '<span class="mut">Load vertex 7 above and press “Trace it” again to see its answer.</span>';
    };
    $('cuberun').onclick = traceOpen; $('cubepick').onclick = () => { loadRec(); traceOpen(); };
    loadRec(); traceOpen();
  }
  $('limitbox').innerHTML = '<ul style="margin:0;padding-left:1.1em">' + D.limits.map((x) => `<li>${esc(x)}</li>`).join('') + '</ul>';
  $('bp').innerHTML = '<table><thead><tr><th>Vertex</th><th>Part</th><th>What it is</th><th class="num">Bytes</th></tr></thead><tbody>' + D.blueprint.map((r) => `<tr><td class="mono">${r[0]}</td><td>${esc(r[1])}</td><td>${esc(r[2])}</td><td class="num">${r[3]}</td></tr>`).join('') + '</tbody></table>';

  // ---------- the cube drawing ----------
  const P = [[110, 300], [310, 300], [110, 140], [310, 140], [210, 360], [410, 360], [210, 200], [410, 200]]; // vertices 0..7 as a drawn cube
  const xy = (i) => { const k = i; const px = 90 + (k & 1) * 200 + ((k >> 2) & 1) * 110, py = 300 - ((k >> 1) & 1) * 170 - ((k >> 2) & 1) * 70; return [px + 60, py]; };
  const names = VERTICES.map((n, i) => `${i} ${n}`);
  function drawCube(onV, onE) {
    let s = '';
    EDGES.forEach(([a, b], e) => { const [x1, y1] = xy(a), [x2, y2] = xy(b); s += `<line class="cube-e${onE.has(e) ? ' on' : ''}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><title>edge ${e}: ${names[a]} → ${names[b]} (${EDGES[e][2]})</title></line>`; });
    VERTICES.forEach((n, i) => { const [x, y] = xy(i); s += `<g><circle class="cube-v${onV.has(i) ? ' on' : ''}" cx="${x}" cy="${y}" r="24"/><text x="${x}" y="${y + 4}" text-anchor="middle" font-size="13" font-weight="700">${i}</text><text x="${x}" y="${y + 42}" text-anchor="middle" font-size="12">${esc(n)}</text></g>`; });
    const cx = 330, cy = 235;
    s += `<g><rect class="cube-g${onV.size ? ' on' : ''}" x="${cx - 38}" y="${cy - 16}" width="76" height="32" rx="8"/><text x="${cx}" y="${cy + 5}" text-anchor="middle" font-size="13" font-weight="700">GATE</text></g>`;
    s += '<text x="470" y="60" font-size="13" fill="#6b675f">8 vertices · 12 edges · 1 gate</text><text x="470" y="80" font-size="12" fill="#6b675f">every wire is a one-bit edge</text>';
    $('cubesvg').innerHTML = s;
  }
  drawCube(new Set(), new Set());
  $('cubeinfo').textContent = `Cube address (12 bytes → one integer, folded in LIGHT): ${R.metrics.cube.address || 'n/a'} · state: ${R.metrics.cube.state}`;
  $('addrbtn').onclick = () => {
    const f = M.fold12, id = R.metrics.cube.id;
    const code = Uint8Array.from(id.slice(0, 24).match(/../g).map((h) => parseInt(h, 16)));
    const n = f.foldCode(code), back = f.unfoldCode(n);
    const ok = back && back.length === 12 && back.every((x, i) => x === code[i]) && f.shield(n) === R.metrics.cube.shield && String(n) === R.metrics.cube.address;
    $('addrout').textContent = ok ? ' ✓ unfolds to the same 12 bytes; shield ' + f.shield(n) : ' ✗ mismatch';
  };

  // ---------- running one build ----------
  const verdictTag = (x) => `<span class="tag ${x}">${x}</span>`;
  let lastBuild = null;
  // ---------- take the result away: the scaffold, the changelog, the manifest and the full record, as a zip, as a json, or copied ----------
  const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc32 = (u) => { let c = 0xffffffff; for (let i = 0; i < u.length; i++) c = crcT[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  function zipOf(files) { // a store-only zip: each file as it is, one local header and one central entry
    const enc = new TextEncoder(), parts = [], central = []; let off = 0;
    for (const f of files) {
      const name = enc.encode(f.name), data = enc.encode(f.text), crc = crc32(data), lh = new DataView(new ArrayBuffer(30)), ch = new DataView(new ArrayBuffer(46));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(10, 0, true); lh.setUint16(12, 0x21, true); lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true);
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(14, 0x21, true); ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true); ch.setUint32(42, off, true);
      parts.push(new Uint8Array(lh.buffer), name, data); central.push(new Uint8Array(ch.buffer), name); off += 30 + name.length + data.length;
    }
    const cen = central.reduce((a, p) => a + p.length, 0), end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cen, true); end.setUint32(16, off, true);
    return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type: 'application/zip' });
  }
  function exportFiles() {
    const { task, r } = lastBuild, a = r.artifacts, release = a ? a.release : { bump: 'deferred', changelog: '' }, man = a ? a.manifest : { status: 'deferred', file: '-' };
    const files = [];
    if (a) for (const p of a.files) if (p !== 'CHANGELOG.md') files.push({ name: 'scaffold/' + p, text: p === 'package.json' && p === man.file && man.status === 'valid' ? task.config : p === 'README.md' ? '# ' + (task.brief || 'Project').split('.')[0] + '\n\n' + task.brief + '\n' : '' });
    files.push({ name: 'CHANGELOG.md', text: '# Changelog\n\nRelease: ' + release.bump + '\n\n' + (release.changelog || '(no accepted change types)') + '\n' });
    files.push({ name: 'manifest.json', text: JSON.stringify(man, null, 2) + '\n' });
    files.push({ name: 'build.json', text: JSON.stringify({ brief: task.brief, changes: task.changes, decisions: r.steps.map((s, i) => ({ step: s.step, label: s.out ? s.out.label : null, p: s.out ? +s.out.p.toFixed(3) : null, gate: s.verdict, findings: s.findings, settledBy: s.by, femto: lastBuild.plan[i].out ? lastBuild.plan[i].out.label : null, entropy: Number.isFinite(lastBuild.plan[i].h) ? +lastBuild.plan[i].h.toFixed(4) : null, threshold: Number.isFinite(lastBuild.plan[i].thr) ? +lastBuild.plan[i].thr.toFixed(4) : null })), coordinator: { k: D.coord.k, W: D.coord.W, vertex7: lastBuild.v7note }, correctedByYou: lastBuild.over, files: a ? a.files : [], release, manifest: man, complete: r.complete }, null, 2) + '\n' });
    return files;
  }
  const save = (blob, name) => { const u = URL.createObjectURL(blob), l = document.createElement('a'); l.href = u; l.download = name; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); };
  const said = (t) => { $('exportMsg').textContent = t; };
  const copy = async (text, what) => { try { await navigator.clipboard.writeText(text); said('Copied the ' + what + '.'); } catch { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); said(ok ? 'Copied the ' + what + '.' : 'Copy was refused by the browser: download the build instead.'); } };
  $('dlZip').onclick = () => { if (!lastBuild) return; const f = exportFiles(); save(zipOf(f), 'femto-cube-build.zip'); said('Downloaded femto-cube-build.zip: ' + f.length + ' files: the scaffold\'s file layout (README.md carries your brief, package.json your package file when it is valid; the code files are empty, ready to fill), CHANGELOG.md, manifest.json and build.json.'); };
  $('dlJson').onclick = () => { if (!lastBuild) return; const f = exportFiles().find((x) => x.name === 'build.json'); save(new Blob([f.text], { type: 'application/json' }), 'build.json'); said('Downloaded build.json.'); };
  $('cpLog').onclick = () => { if (lastBuild) copy(exportFiles().find((x) => x.name === 'CHANGELOG.md').text, 'changelog'); };
  $('cpMan').onclick = () => { if (lastBuild) copy(exportFiles().find((x) => x.name === 'manifest.json').text, 'manifest'); };
  // ---------- the input path: your own text, or your own package file ----------
  const mode = (own) => { $('panelOwn').hidden = !own; $('panelSealed').hidden = own; $('modeOwn').setAttribute('aria-pressed', String(own)); $('modeSealed').setAttribute('aria-pressed', String(!own)); $('modeOwn').className = own ? 'btn primary' : 'btn ghost'; $('modeSealed').className = own ? 'btn ghost' : 'btn primary'; };
  $('modeOwn').onclick = () => mode(true); $('modeSealed').onclick = () => mode(false);
  $('cfgfile').onchange = async () => { const f = $('cfgfile').files[0]; if (!f) return; $('config').value = await f.text(); $('runstat').textContent = 'loaded ' + f.name; };
  function renderRun(task, truth, ids, plan, hand, v7note, over) {
    over = over || {};
    const h2 = { commit: [...(hand.commit || [])], scaffold: hand.scaffold };
    for (const [i, lab] of Object.entries(over)) { const a = { label: lab, p: 1, margin: 1 }; if (plan[+i].lane === 'commit') h2.commit[+i] = a; else if (plan[+i].lane === 'config') h2.config = a; else h2.scaffold = a; }
    const r = runBuild(task, models, taus, h2);
    const own = !truth && ownFor === $('changes').value && ownTypes.length === task.changes.length ? ownTypes : null;
    const onV = new Set([0]), onE = new Set();
    r.wires.forEach((w) => { if (w.ok) { onE.add(w.edge); onV.add(EDGES[w.edge][0]); onV.add(EDGES[w.edge][1]); } });
    drawCube(onV, onE);
    const ans = (lane, i) => (lane === 'commit' ? truth && truth.types[i] : lane === 'scaffold' ? truth && truth.scaffold : truth && truth.defect);
    const fAns = (lane, i) => (!ids ? null : lane === 'commit' ? D.frontier.commit[ids.commit[i]] : lane === 'scaffold' ? D.frontier.scaffold[ids.scaffold] : D.frontier.config[ids.config]);
    const nGo = plan.filter((p) => p.go).length;
    const ownLine = own ? (() => { const n = own.filter(Boolean).length, k = own.filter((t, i) => t && r.answers.types[i] === t).length; return `<p><b>Against your history's own prefixes:</b> ${k} of ${n} commit types match the type your maintainers wrote (${n ? (100 * k / n).toFixed(1) : '–'}%). The prefix was removed before the cube read the record.</p>`; })() : '';
    let html = `<div class="box"><h3>Trace: who settled each decision</h3><p class="mut">${plan.length - nGo} of ${plan.length} settled by the femtos; ${nGo} handed across the face to vertex 7 (${esc(v7note)}).${Object.keys(over).length ? ' ' + Object.keys(over).length + ' corrected by you.' : ''}</p>${ownLine}`;
    r.steps.forEach((s, i) => {
      const p = plan[i], li = s.step.startsWith('commit') ? +s.step.split('#')[1] : 0, t = truth ? ans(s.lane, li) : null, fa = fAns(s.lane, li);
      const mine = own && s.lane === 'commit' && own[li] ? (s.out && s.out.label === own[li] ? ' <span class="tag pass">matches your prefix</span>' : ' <span class="tag fail">your prefix: ' + esc(own[li]) + '</span>') : '';
      const vnote = s.lane === 'config' && s.verdict !== 'ACCEPT' ? ` <span class="mut">the exact validator says <b>${esc(M.validate.validate(String(task.config)))}</b>: pick it below to accept it</span>` : '';
      const pick = (s.lane === 'commit' || s.lane === 'scaffold' || s.lane === 'config') ? ` <label class="mut">correct it: <select data-over="${i}" aria-label="Correct decision ${esc(s.step)}"><option value="">—</option>${LANE_LABELS[s.lane].map((l) => `<option${over[i] === l ? ' selected' : ''}>${l}</option>`).join('')}</select></label>` : '';
      const mark = t == null ? mine + vnote + pick : s.out && s.out.label === t && s.verdict === 'ACCEPT' ? ' <span class="tag pass">right</span>' : ' <span class="tag fail">truth: ' + esc(t) + '</span>';
      const hl = Number.isFinite(p.h) ? `entropy ${p.h.toFixed(2)}${Number.isFinite(p.thr) ? ' vs its stream\'s threshold ' + p.thr.toFixed(2) : ''}` : 'exact validator lane';
      const who = s.by === 'vertex7' ? `<span class="tag def">vertex 7</span> says <b>${esc(s.out ? s.out.label : '—')}</b>` : p.go ? `<span class="tag def">for vertex 7</span> (not loaded) · femto says <b>${esc(p.out ? p.out.label : '—')}</b>` : `<span class="tag pass">femto</span> says <b>${esc(s.out ? s.out.label : '—')}</b>`;
      html += `<div class="step"><div><b>${esc(s.step)}</b><br><span class="mut">${s.lane}</span></div><div><div class="in">${esc(String(s.input).replace(/\s+/g, ' ').slice(0, 160))}</div>
        <div>${who} <span class="mut">(${hl}${!p.ok ? '; the gate refused the femto' : ''}${s.by === 'vertex7' && p.out ? '; the femto had said ' + esc(p.out.label) : ''})</span> → gate ${verdictTag(s.verdict)} ${s.findings.map((f) => `<span class="pill">${esc(f)}</span>`).join('')}${mark}${fa ? ` <span class="mut">frontier: ${esc(fa)}</span>` : ''}</div></div></div>`;
    });
    html += '</div><div class="box"><h3>What the cube built</h3>';
    if (r.artifacts) {
      const a = r.artifacts;
      html += `<p><b>Files:</b> ${a.files.map((f) => `<span class="pill mono">${esc(f)}</span>`).join('')}</p><p><b>Release:</b> <span class="tag def">${esc(a.release.bump)}</span></p><p><b>Changelog</b></p><pre>${esc(a.release.changelog || '(no accepted types)')}</pre><p><b>Manifest:</b> ${esc(a.manifest.file)} → <b>${esc(a.manifest.status)}</b>${a.manifest.defect ? ' (' + esc(a.manifest.defect) + ')' : ''}</p>`;
      if (truth) { const exact = JSON.stringify(a) === JSON.stringify(expectedArtifacts(truth)); html += `<p>Compared with a perfect build: <span class="tag ${exact ? 'pass' : 'fail'}">${exact ? 'IDENTICAL' : 'DIFFERENT'}</span></p>`; }
    } else {
      html += '<p><span class="tag def">INCOMPLETE</span> the gate refused at least one answer and nothing replaced it. Load vertex 7 and the refused decisions go to it.</p>';
      const bits = []; if (r.answers.scaffold === null) bits.push('scaffold'); if (r.answers.defect === null) bits.push('config verdict'); r.answers.types.forEach((t, i) => { if (t === null) bits.push('change ' + (i + 1)); });
      html += `<p>Refused: ${bits.map((b) => `<span class="pill">${b}</span>`).join('')}</p>`;
    }
    html += `<p class="mut">Wires that carried a payload: ${r.wires.filter((w) => w.ok).length} of 12.</p></div>`;
    $('out').innerHTML = html;
    lastBuild = { task, r, plan, v7note, sealed: !!ids, truth, ids, hand, over };
    $('out').querySelectorAll('select[data-over]').forEach((el) => { el.onchange = () => { const o = { ...over }; if (el.value) o[el.dataset.over] = el.value; else delete o[el.dataset.over]; renderRun(task, truth, ids, plan, hand, v7note, o); }; });
    for (const id of ['dlJson', 'cpLog', 'cpMan']) $(id).disabled = false;
    $('dlZip').disabled = !r.artifacts; $('dlZip').title = r.artifacts ? '' : 'The build is incomplete: build.json still records every decision.';
  }
  async function runSealed(i) {
    const b = sheet[i], plan = planFor(b.task, b.ids), { hand, note } = await handFor(plan, true);
    renderRun(b.task, b.truth, b.ids, plan, hand, note); $('runstat').textContent = 'ran ' + b.id + ' through the open cube';
  }
  async function runOwn() {
    const task = { brief: $('brief').value, config: $('config').value, changes: $('changes').value.split('\n').map((x) => x.trim()).filter(Boolean) };
    const plan = planFor(task, null), go = plan.filter((p) => p.go).length, ready = v7state().status === 'ready';
    if (ready && go) $('runstat').textContent = 'vertex 7 is answering ' + go + ' decision' + (go === 1 ? '' : 's') + ' on this machine…';
    const { hand, note } = await handFor(plan, false);
    renderRun(task, null, null, plan, hand, note);
    $('runstat').textContent = 'built from your text: ' + (plan.length - go) + ' decisions settled by the femtos, ' + go + ' for vertex 7' + (ready || !go ? '' : ' (press “Load vertex 7” to let it answer them)');
  }
  function loadBuild(i) { const b = sheet[i]; $('brief').value = b.task.brief; $('config').value = b.task.config; $('changes').value = b.task.changes.join('\n'); }
  $('pick').innerHTML = sheet.map((b, i) => `<option value="${i}">${b.id}</option>`).join('');
  $('pick').onchange = () => loadBuild(+$('pick').value);
  $('run1').onclick = () => { const i = +$('pick').value; loadBuild(i); runSealed(i); };
  $('runc').onclick = () => runOwn();
  loadBuild(0);
  // ---------- the house kit: the crystal lit by the sealed claims, the motion, and the first build already running ----------
  const claimsAll = [...D.open.c1.open.map((x) => ({ ...x, id: x.id + ' (open cube)' })), ...R.verdicts.map((x) => (x.id === 'C1' || x.id === 'C2' ? { ...x, id: x.id + ' (femtos alone)' } : x)), ...D.open.verdicts];
  const crystal = M.crystal.mount($('crystal'), { energy: 0.9 });
  if (crystal) {
    crystal.setFaces(Array.from({ length: 32 }, (_, i) => (claimsAll[i] ? (claimsAll[i].pass ? 1 : 3) : 0)));
    crystal.onHover((i) => { const c = claimsAll[i]; $('facet').innerHTML = c ? `<b>${c.id}</b> · ${c.pass ? 'passed' : 'FAILED'} · ${esc(c.claim)}` : 'Hover a face: each is one sealed claim.'; });
    M.house.bindScroll(crystal);
  }
  M.house.reveal(document); M.house.light(document);
  document.querySelectorAll('.stat .n .now, .stat .n .bad').forEach((el) => M.house.count(el, el.textContent));
  // the first screen opens on a clean starter the stranger can overwrite: a brief, three change records, a valid package file
  $('brief').value = 'A Node.js command line tool that renames photos by the date in their EXIF data, with a dry-run flag.';
  $('changes').value = ['add a --dry-run flag that prints the new names without renaming \u241f files: M bin/cli.js, M README.md \u241f body: (none) \u241f by: human \u241f labels: enhancement \u241f issue: (none) \u241f diff: [bin/cli.js] + .option("--dry-run", "print the new names only") \u00a6 + if (opts.dryRun) { \u00a6 + console.log(oldName, "->", newName) (+9 -1)', 'keep going when a photo has no EXIF date instead of stopping \u241f files: M src/exif.js, A test/exif.test.js \u241f body: (none) \u241f by: human \u241f labels: bug \u241f issue: Crash on photos without a DateTimeOriginal tag \u241f diff: [src/exif.js] + if (!tag) \u00a6 + return null \u00a6 - return tags.DateTimeOriginal (+3 -1) \u2016 [test/exif.test.js] + test("missing date", () => { (+12 -0)', 'explain the date format options in the README \u241f files: M README.md \u241f body: (none) \u241f by: human \u241f labels: (none) \u241f issue: (none) \u241f diff: [README.md] + ## Date formats \u00a6 + Use --format to choose how the new name is written (+14 -2)'].join('\n');
  $('config').value = JSON.stringify({ name: 'photo-rename', version: '1.2.0', description: 'Rename photos by EXIF date', license: 'MIT', bin: { 'photo-rename': 'bin/cli.js' }, scripts: { test: 'node --test' } }, null, 2);
  mode(true); $('runc').click();

  // ---------- run all 80, score live ----------
  $('runall').onclick = async () => {
    let sc = 0, oc = 0, st = 0, fc = 0, sStrict = 0, oStrict = 0, fStrict = 0, calls = 0;
    for (const b of sheet) {
      const r = runBuild(b.task, models, taus), s = score(r.answers, b.truth);
      sc += s.correct; st += s.total;
      if (r.complete && JSON.stringify(r.artifacts) === JSON.stringify(expectedArtifacts(b.truth))) sStrict++;
      const plan = planFor(b.task, b.ids), { hand } = await handFor(plan, true), ro = runBuild(b.task, models, taus, hand), so = score(ro.answers, b.truth);
      oc += so.correct; calls += ro.steps.filter((x) => x.by === 'vertex7').length;
      if (ro.complete && JSON.stringify(ro.artifacts) === JSON.stringify(expectedArtifacts(b.truth))) oStrict++;
      const fa = { types: b.ids.commit.map((id) => D.frontier.commit[id]), scaffold: D.frontier.scaffold[b.ids.scaffold], defect: D.frontier.config[b.ids.config] }, fs = score(fa, b.truth);
      fc += fs.correct; if (fs.strict) fStrict++;
    }
    const same = sc === sw.correct && sStrict === sw.strict && fc === fr.correct && fStrict === fr.strict && oc === A9.OPEN.correct && calls === A9.OPEN.calls;
    $('allout').innerHTML = `<div class="box"><h3>Live score, computed just now in this tab</h3><table><thead><tr><th></th><th class="num">Decisions right (of ${st})</th><th class="num">Whole builds exact (of ${sheet.length})</th><th class="num">vs frontier</th></tr></thead><tbody>
      <tr><td><b>Open cube</b> (femtos + coordinator + vertex 7's recorded answers, ${calls} calls)</td><td class="num">${oc}</td><td class="num">${oStrict}</td><td class="num">${pct(oc / fc)}</td></tr>
      <tr><td><b>Femtos alone</b> (the closed cube)</td><td class="num">${sc}</td><td class="num">${sStrict}</td><td class="num">${pct(sc / fc)}</td></tr>
      <tr><td><b>Frontier model</b> (recorded answers)</td><td class="num">${fc}</td><td class="num">${fStrict}</td><td class="num">–</td></tr></tbody></table>
      <p>Matches the sealed numbers: <span class="tag ${same ? 'pass' : 'fail'}">${same ? 'YES — reproduced' : 'NO — mismatch'}</span></p></div>`;
    $('runstat').textContent = 'scored all ' + sheet.length;
  };
})();
