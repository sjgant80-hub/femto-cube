// app.js — the page's behaviour. Everything runs locally; the only inputs are the data object and the gated kernels bundled beside it.
(function () {
  'use strict';
  const D = window.FC_DATA, M = window.FC_M;
  const { unpack } = M.femto, { runBuild, score, expectedArtifacts, classify } = M.build, { judge, LANE_LABELS } = M.gate, CO = M.coordinator, S8 = M.sedenion, cd = M.cd;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const models = {};
  for (const l of ['commit', 'scaffold', 'config']) models[l] = unpack(b64(D.femtos[l]));
  const taus = D.taus, R = D.result, X1 = D.r13, A = X1.arms, sheet = D.sheet, CD = D.coord, LBL = LANE_LABELS.commit;
  const pct = (x) => (Number.isFinite(x) ? (100 * x).toFixed(1) + '%' : '–');
  const sg = (n) => (n >= 0 ? '+' : '−') + Math.abs(n);
  const hex = (u8) => Array.from(u8, (b) => b.toString(16).padStart(2, '0')).join('');
  const sha256 = async (u8) => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', u8)));
  const softm = (z) => { const mx = Math.max(...z), e = z.map((v) => Math.exp(v - mx)), t = e.reduce((a, b) => a + b, 0); return e.map((v) => v / t); };
  const entropy = (p) => -p.reduce((a, x) => a + (x > 0 ? x * Math.log(x) : 0), 0) / Math.log(p.length);
  // the class mix: the shipped commit femto carries the eight offsets of the prior its targets carried (balanced: the sealed sheet); as trained takes them back out of its head (src/calib.mjs). Vertex 7 takes its own eight offsets in the balanced setting.
  const baseCommit = models.commit, MIXD = D.offsets.dist, mixModel = (mix) => (mix === 'as-trained' ? M.calib.shiftHead(baseCommit, M.calib.negate(MIXD)) : baseCommit);
  let classMix = 'balanced', cm = baseCommit; const TOL = cm.tol;
  window.FC_MIX = { get: () => classMix };
  const setMix = (mix) => { classMix = mix === 'as-trained' ? 'as-trained' : 'balanced'; models.commit = mixModel(classMix); cm = models.commit; };

  // ---------- the sealed result: claims, lanes, arms, pieces, rounds ----------
  const v = R.verdicts, sw = R.metrics.swarm, fr = R.metrics.frontier;
  const claimRow = (x, meas, bar) => `<tr><td>${esc(x.id)}</td><td>${esc(x.claim)}</td><td class="num">${meas}</td><td class="num">${bar}</td><td><span class="tag ${x.pass ? 'pass' : 'fail'}">${x.pass ? 'PASS' : 'FAIL'}</span></td></tr>`;
  const head = '<table><thead><tr><th>#</th><th>Sealed claim</th><th class="num">Measured</th><th class="num">Bar</th><th>Result</th></tr></thead><tbody>';
  $('claims').innerHTML = head + v.map((x) => claimRow(x, x.id === 'C1' || x.id === 'C2' ? pct(x.value) : x.id === 'C4' ? x.value + ' B' : x.id === 'C3' || x.id === 'C6' ? (x.value >= 0 ? '+' : '') + (100 * x.value).toFixed(1) + ' pts' : x.id === 'C5' || x.id === 'C7' ? (x.value ? 'yes' : 'no') : x.value, x.id === 'C1' || x.id === 'C2' ? pct(x.bar) : x.id === 'C4' ? '≤ ' + x.bar + ' B' : x.id === 'C3' || x.id === 'C6' ? '≥ 0' : 'yes')).join('') + '</tbody></table>';
  const L = R.laneStats, T = R.teacher;
  $('lanes').innerHTML = '<table><thead><tr><th>Lane</th><th class="num">Test items</th><th class="num">Femto (raw)</th><th class="num">Gate accepts</th><th class="num">Right when accepted</th><th class="num">Frontier</th><th class="num">Teacher</th><th class="num">Femto size</th></tr></thead><tbody>' +
    ['commit', 'scaffold', 'config'].map((l, i) => `<tr><td>${l}</td><td class="num">${L[l].n}</td><td class="num">${pct(L[l].femtoRaw)}</td><td class="num">${pct(L[l].gateAccepted)}</td><td class="num">${pct(L[l].acceptedAcc)}</td><td class="num">${pct(L[l].frontier)}</td><td class="num">${T[l] && T[l].test_acc != null ? pct(T[l].test_acc) : '–'}</td><td class="num">${R.metrics.sizes[i]} B</td></tr>`).join('') +
    '</tbody></table><p class="mut">Commit lane: real maintainer-chosen types from ' + D.testRepos + ' public repositories no model ever saw; many are genuinely ambiguous, so even a frontier model is far from 100%. The commit femto\'s gate accepts a decision unless it refuses: a refused decision is held and goes to vertex 7. Three numbers for it: raw (a refusal counts as a miss), the share it settles (gate accepts), and how often it is right on those. C3 compares the last with the first, so a refusing femto raises it by construction; made to answer every commit the commit femto is right on ' + D.forcedShare + ', against ' + D.acceptedShare + ' of the answers the gate accepts.</p>';
  $('rounds').innerHTML = '<table><thead><tr><th>Round</th><th class="num">Swarm / frontier (400 decisions)</th><th class="num">C1 (bar 85%)</th><th class="num">C2 (bar 70%)</th><th>What changed</th></tr></thead><tbody>' + D.rounds.map((x) => `<tr><td>${esc(x.name)}</td><td class="num">${x.swarm} / ${x.frontier}</td><td class="num">${pct(x.c1)} <span class="tag ${x.c1pass ? 'pass' : 'fail'}">${x.c1pass ? 'PASS' : 'FAIL'}</span></td><td class="num">${pct(x.c2)} <span class="tag ${x.c2pass ? 'pass' : 'fail'}">${x.c2pass ? 'PASS' : 'FAIL'}</span></td><td>${esc(x.what)}</td></tr>`).join('') + '</tbody></table>';
  $('armtable').innerHTML = '<table><thead><tr><th>Arm</th><th class="num">Right / 400</th><th class="num">commit / scaffold / config</th><th class="num">vertex 7 called</th><th class="num">femto settled</th><th class="num">Bytes</th><th>What it is</th></tr></thead><tbody>' +
    D.armrows.filter(([k]) => A[k]).map(([k, note]) => { const x = A[k]; return `<tr><td><b>${esc(k)}</b></td><td class="num"><b>${x.correct}</b></td><td class="num">${x.perLane.commit} / ${x.perLane.scaffold} / ${x.perLane.config}</td><td class="num">${x.calls}</td><td class="num">${x.femto}</td><td class="num">${x.commitBytes}</td><td>${esc(note)}</td></tr>`; }).join('') +
    `<tr><td><b>Frontier</b></td><td class="num"><b>${X1.frontier.correct}</b></td><td class="num">${D.frontierLanes}</td><td class="num">–</td><td class="num">–</td><td class="num">–</td><td>${esc(D.frontierModel)}. The bar is 85% of it: ${Math.ceil(0.85 * X1.frontier.correct)}.</td></tr></tbody></table>`;
  $('openclaims').innerHTML = head + X1.c1.open.map((x) => claimRow({ ...x, id: x.id + ' · open cube' }, pct(x.value), pct(x.bar))).join('') + X1.c1.closed.map((x) => claimRow({ ...x, id: x.id + ' · femtos alone' }, pct(x.value), pct(x.bar))).join('') +
    X1.verdicts.map((x) => claimRow(x, x.id === 'C-ABS' ? x.value + ' violations in ' + X1.abs.inputs.toLocaleString('en-GB') + ' inputs' : x.id === 'C-READ' ? 'perf ' + X1.cause.perf.guessRight + ' · refactor ' + X1.cause.refactor.guessRight + ' of 30' : x.id === 'C-SHADOW' ? 'AUC ' + x.value.toFixed(3) + ' · softmax ' + Math.max(X1.seam.aucTopP, X1.seam.aucEntropy).toFixed(3) : x.id === 'C-MIX' ? '+' + (100 * x.value).toFixed(1) + ' pts class-balanced' : x.id === 'C-GRID' ? sg(-x.value) + ' of 240 against unpacked' : sg(x.value), x.id === 'C-ABS' ? '0' : x.id === 'C-READ' ? '≥ 9 each' : x.id === 'C-SHADOW' ? '≥ 0.70 and above the softmax' : x.id === 'C-MIX' ? '≥ +5 pts (and as trained ≥ +1 pt overall)' : x.id === 'C-GRID' ? '≥ −3, at most half the bytes' : x.id === 'C-DISTILL' ? '≥ −4' : x.id === 'C-TEACHER' ? '≥ +2' : '≥ +15')).join('') + '</tbody></table>';
  $('openpairs').innerHTML = '<table><thead><tr><th>Piece</th><th>Two arms that differ in it only</th><th class="num">decisions</th><th class="num">right only in the first / only in the second</th><th class="num">sign test p</th></tr></thead><tbody>' +
    X1.pairsG.concat(X1.pairs).map((p) => `<tr><td><b>${esc(p.what)}</b></td><td class="mono">${esc(p.x)} vs ${esc(p.y)}</td><td class="num">${sg(p.delta)}</td><td class="num">${p.xOnly} / ${p.yOnly}</td><td class="num">${p.p < 0.0001 ? '&lt; 0.0001' : p.p}</td></tr>`).join('') + '</tbody></table><p class="mut">The sign test counts the decisions one arm got right and the other wrong (the 240 fresh commits for the femtos answering every decision, the commit and scaffold decisions for whole swarms), and asks how likely a split that lopsided is if the two were equally good.</p>';
  const SM = X1.seam;
  const AT = SM.atHandoffCount, atRow = (k, name) => `<tr><td>${name}</td><td class="num">${AT[k].answeredRight} of ${AT[k].answered}</td><td class="num">${pct(AT[k].accAnswered)}</td></tr>`;
  $('seamtable').innerHTML = `<table><thead><tr><th>Ranking the femto's own errors on the 240 fresh commits</th><th class="num">AUC</th></tr></thead><tbody><tr><td><b>The doubt</b>: the head over the answer's confidence, seven statistics the softmax does not read and a bias for each answered class (C-SHADOW: at least 0.70 and above both softmax rows)</td><td class="num"><b>${SM.aucDoubt.toFixed(3)}</b></td></tr><tr><td>The answer's top probability (the softmax)</td><td class="num">${SM.aucTopP.toFixed(3)}</td></tr><tr><td>The plain entropy of the answer (the softmax)</td><td class="num">${SM.aucEntropy.toFixed(3)}</td></tr><tr><td>The lit share the seam reads</td><td class="num">${SM.aucShare.toFixed(3)}</td></tr><tr><td>Raw |shadow|²</td><td class="num">${SM.aucShadow.toFixed(3)}</td></tr></tbody></table>` +
    `<p>At the sealed tolerance (${TOL} of 65536) the femto refuses <b>${pct(SM.refusedShare)}</b> of the 240 fresh commit decisions (${A['DIST-open'].handedRefusals} to vertex 7). <b>The same number handed over by different rules</b> (what each keeps of the ${AT.seam.answered} it still answers):</p><table><thead><tr><th>Hand ${AT.seam.handed} over by</th><th class="num">right of those it answers</th><th class="num">accuracy of the answered</th></tr></thead><tbody>${atRow('seam', 'the seam (the exact refusal: what ships)')}${atRow('doubt', 'the doubt, highest first')}${atRow('entropy', 'the entropy of the answer, highest first')}${atRow('topP', 'the top probability, lowest first')}</tbody></table>` +
    `<p>The same femto with the seam off and the same number of hand-offs chosen by entropy (arm ENT) scored ${A.ENT.correct} of 400 against the seam's ${A['DIST-open'].correct}; round 10's online coordinator on the same femto (BES) scored ${A.BES.correct}. The seam's refusal is exact, shown with its doubt, and catches perf and refactor; the doubt ranks the errors; they are two different jobs and the page keeps them apart.</p>`;
  const fz = (name, f) => Object.entries(f).map(([k, x]) => `<tr><td>${esc(name)}</td><td class="mono">${esc(k)}</td><td class="num">${x.correct}</td><td class="num">${x.frontier}</td><td class="num">${pct(x.ratio)}</td><td class="num">${x.calls}</td></tr>`).join('');
  $('frozen').innerHTML = '<table><thead><tr><th>An earlier round\'s decisions, byte for byte</th><th>Swarm</th><th class="num">Right</th><th class="num">That round\'s frontier</th><th class="num">Ratio</th><th class="num">vertex 7 called</th></tr></thead><tbody>' + fz('Round 12', X1.frozenR12) + fz('Round 11', X1.frozenR11) + fz('Round 10', X1.frozenR10) + '</tbody></table><p class="mut">Secondary checks, never the design: these decisions have been seen by earlier rounds (each round\'s result named the cause the next one fixes). Open means vertex 7 answers the refused commits only: the scaffold hand-offs are not re-run on a frozen sheet, so an open total here reads below that round\'s own published open cube.</p>';
  $('repotable').innerHTML = '<table><thead><tr><th>Repository (commit lane)</th><th class="num">n</th><th class="num">round 12 femto alone</th><th class="num">round 13 femto alone</th><th class="num">refused</th><th class="num">open cube</th><th class="num">frontier</th></tr></thead><tbody>' + Object.entries(X1.perRepo).map(([r, p]) => `<tr><td>${esc(r)}</td><td class="num">${p.n}</td><td class="num">${p.r12}</td><td class="num">${p.closed}</td><td class="num">${p.refused}</td><td class="num">${p.open}</td><td class="num">${p.frontier}</td></tr>`).join('') + '</tbody></table><p class="mut">Right means answered and right: a refused commit counts as not right in this table (the per-class table above counts each femto\'s forced answer).</p>';
  $('opennote').innerHTML = D.notes.map((x) => `<p style="margin:.3em 0">${esc(x)}</p>`).join('');
  $('limitbox').innerHTML = '<ul style="margin:0;padding-left:1.1em">' + D.limits.map((x) => `<li>${esc(x)}</li>`).join('') + '</ul>';
  $('bp').innerHTML = '<table><thead><tr><th>Vertex</th><th>Part</th><th>What it is</th><th class="num">Bytes</th></tr></thead><tbody>' + D.blueprint.map((r) => `<tr><td class="mono">${r[0]}</td><td>${esc(r[1])}</td><td>${esc(r[2])}</td><td class="num">${r[3]}</td></tr>`).join('') + '</tbody></table>';
  $('gatecount').textContent = D.gate ? `${D.gate.killed} of ${D.gate.total}` : 'n/a';
  $('pinline').textContent = 'fifth-number@' + D.pin.commit.slice(0, 7) + ' · cd ' + D.pin.files.cd.slice(0, 10) + ' · seam ' + D.pin.files.seam.slice(0, 10) + ' · quasi ' + D.pin.files.quasi.slice(0, 10);

  // ---------- one commit, through the femto: the state, the reader, the lit and the shadow, the verdict ----------
  const inspect = (text) => S8.inspect8(cm, text);
  const doubtOf = (o) => (o ? (o.doubt !== null ? 1 / (1 + Math.exp(-o.doubt)) : o.shadow2 / (o.lit2 + o.shadow2 + 1e-12)) : NaN); // the doubt head's estimate that the answer is wrong
  const clipText = (t, n) => { t = String(t).replace(/\s+/g, ' '); return t.length <= n ? t : t.slice(0, n).replace(/\s+\S*$/, '') + ' …'; };
  const doubtBar = (d) => `<span class="doubt" title="doubt ${(100 * d).toFixed(0)}%: the doubt head's score for how likely the answer is wrong (it ranks answers; it does not refuse)"><i style="width:${Math.round(100 * d)}%"></i></span> <span class="mono">${(100 * d).toFixed(0)}%</span>`;
  const sparse = (X) => X.map((x, i) => (x ? (x < 0 ? '−' : '+') + Math.abs(x) + 'e' + i : null)).filter(Boolean).join(' ') || '0';

  // ---------- the coordinator (scaffold lane, round 10's) and the plan: who settles each decision ----------
  function planFor(task, sealedIds) {
    const plan = [];
    task.changes.forEach((c, i) => {
      const o = inspect(c), out = classify('commit', cm, c), ok = judge('commit', c, out, taus.commit).verdict === 'ACCEPT', h = o ? entropy(o.probs) : NaN;
      plan.push({ lane: 'commit', text: c, ins: o, out, ok, refused: !!(o && o.abstain), h, doubt: doubtOf(o), guess: o ? LBL[o.top] : null, go: !ok, id: sealedIds ? sealedIds.commit[i] : null });
    });
    const sOut = classify('scaffold', models.scaffold, task.brief), sOk = judge('scaffold', task.brief, sOut, taus.scaffold).verdict === 'ACCEPT';
    const srec = sealedIds ? D.routes.scaffold[sealedIds.scaffold] : CO.stream([CO.surprise(models.scaffold, task.brief)], { prior: CD.prior.scaffold, k: CD.k, W: CD.W })[0];
    plan.push({ lane: 'scaffold', text: task.brief, out: sOut, ok: sOk, h: srec.h, thr: srec.thr, route: srec.route, go: !sOk || srec.route, id: sealedIds ? sealedIds.scaffold : null });
    const cOut = classify('config', models.config, task.config);
    plan.push({ lane: 'config', text: task.config, out: cOut, ok: judge('config', task.config, cOut, taus.config).verdict === 'ACCEPT', h: NaN, route: false, go: false });
    return plan;
  }
  const v7state = () => (window.FC_V7 ? window.FC_V7.state() : { status: 'missing' });
  async function handFor(plan, sealed) { // vertex 7's answers for the decisions handed across: recorded for a sealed build, live (on this machine) for your own text
    const hand = { commit: [] };
    if (sealed) { plan.forEach((p, i) => { if (!p.go) return; const a = D.v7ans[p.lane][p.id]; if (p.lane === 'commit') hand.commit[i] = a; else hand.scaffold = a; }); return { hand, note: 'recorded answers of vertex 7 (int8 ONNX), the same the sealed run used' }; }
    if (v7state().status !== 'ready') return { hand, note: 'vertex 7 is not loaded: a refused decision stays deferred' };
    for (let i = 0; i < plan.length; i++) { const p = plan[i]; if (!p.go || p.lane === 'config') continue; const a = await window.FC_V7.answer(p.lane, p.lane === 'commit' ? p.text.replace(/ ␟ dshape: [^␟]*$/, '') : p.text); if (p.lane === 'commit') hand.commit[i] = a; else hand.scaffold = a; }
    return { hand, note: 'vertex 7 ran on this machine (int8 ONNX in your browser)' };
  }
  $('v7load').onclick = async () => {
    if (!window.FC_V7) return;
    $('v7load').disabled = true;
    $('v7stat').textContent = 'loading vertex 7 into this tab: starting (' + $('v7size').textContent + ' in four parts, once; the browser keeps it for next time)…';
    const st = await window.FC_V7.load((f) => { $('v7stat').textContent = 'loading vertex 7 into this tab: ' + (100 * f).toFixed(0) + '%'; });
    $('v7stat').textContent = st.status === 'ready' ? 'Vertex 7 is loaded and runs on this machine. The commits the femto refuses now go to it.' : 'Vertex 7 did not load: ' + st.error;
    $('v7load').disabled = st.status === 'ready';
    if (st.status === 'ready' && lastBuild && !lastBuild.sealed) runOwn();
  };
  $('v7size').textContent = (D.v7bytes / 1e6).toFixed(0) + ' MB';
  if ($('v7sha')) $('v7sha').textContent = D.v7sha;

  // ---------- a repository's own history: paste `git log -p` and the femto reads the same observations it was trained on, the diff shape included ----------
  const BOT = /\[bot\]|dependabot|renovate|github-actions|pre-commit-ci|semantic-release|release-please|bot@|-bot\b|\bbot-/i, CCRE = /^(\w+)(?:\([^)]*\))?!?:\s+(.+)$/;
  const PREFIX = /\b(feat|feature|fix|bugfix|hotfix|docs?|refactor|tests?|chore|ci|build|perf|style|revert|types|deps|release|workflow|wip)(\([^)]*\))?!?:\s*/gi;
  const SKIP = /(\.(png|jpe?g|gif|ico|svg|webp|avif|bmp|woff2?|ttf|otf|eot|pdf|zip|gz|tgz|wasm|node|exe|dll|so|dylib|mp4|mp3|wav|webm|snap|map|min\.js|min\.css)$)|(lock\.ya?ml|lock\.json|\.lock|lockb)$|(^|\/)(dist|vendor|node_modules|__snapshots__)\//i;
  const cleanBody = (b) => b.replace(PREFIX, '').split('\n').filter((l) => !/^(co-authored-by|signed-off-by|fixes|closes|resolves|refs?|see|cc|reviewed-by|change-id)\b/i.test(l.trim()) && !/^https?:\/\//i.test(l.trim())).join(' ').replace(/\s+/g, ' ').trim().slice(0, 160);
  let ownTypes = [], ownFor = null; // the history's own Conventional-Commit types (the answers its maintainers wrote), to score the femto against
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
      const shape = M.dshape.dshapeOfEdits(x.files.filter((f) => !SKIP.test(f.path)).slice(0, 3).map((f) => ({ path: f.path, rem: f.del, add: f.add }))); // the shape of the change, counted on the removed and added lines of the patch
      return [subject, 'files: ' + (files || '(none)'), 'body: ' + (cleanBody(x.body.join('\n')) || '(none)'), 'by: ' + (BOT.test(x.author) ? 'bot' : 'human'), 'labels: (none)', 'issue: (none)', 'diff: ' + diff, 'dshape: ' + shape].join(' ␟ ');
    });
  }
  $('gitparse').onclick = () => {
    const recs = parseGitLog($('gitlog').value);
    if (!recs.length) { $('runstat').textContent = 'No commits found: run the command shown, in your repository, and paste all of its output.'; return; }
    $('changes').value = recs.join('\n'); ownFor = $('changes').value; $('runstat').textContent = 'read ' + recs.length + ' commits from your history (oldest first): classifying'; runOwn();
  };
  $('gitcmd').textContent = 'git log -n 100 --no-merges -p --format="@@@ %an <%ae>%n%s%n%b%n@@@"';

  // ---------- the seam, live ----------
  const traceRecs = sheet.flatMap((b) => b.task.changes.map((c, k) => ({ text: c, label: b.truth.types[k] })));
  let pickAt = 0;
  const tolRange = $('tolrange'); tolRange.value = String(TOL);
  function trace() {
    const text = $('cuberec').value, o = inspect(text), tol = +tolRange.value; $('tolval').textContent = (tol / 65536).toFixed(3) + ' (' + tol + ' of 65536)';
    if (!o) { $('cubetrace').innerHTML = '<p>Type or paste a commit record.</p>'; return; }
    const y = cd.mul(Array.from(cm.a), o.X), share = o.lit2 / (o.lit2 + o.shadow2 + 1e-12), refuse = o.lit2 + o.shadow2 === 0 || share <= tol / 65536;
    $('cubetrace').innerHTML = `<table><tbody>
      <tr><td>State X (exact integers; the real state is each number ÷ ${cm.S})</td><td class="mono">${esc(sparse(o.X))}</td></tr>
      <tr><td>Reader a</td><td class="mono">${esc(sparse(Array.from(cm.a)))}</td></tr>
      <tr><td>a · X</td><td class="mono">${esc(sparse(y))}</td></tr>
      <tr><td>|lit|² / |shadow|² (state units)</td><td class="mono">${o.lit2.toFixed(3)} / ${o.shadow2.toFixed(3)}</td></tr>
      <tr><td>Lit share (the seam reads this)</td><td>${(100 * share).toFixed(1)}%</td></tr>
      <tr><td>Doubt (a score for how likely the answer is wrong; it ranks, it does not refuse)</td><td>${doubtBar(doubtOf(o))}</td></tr>
      <tr><td>The answer it would give</td><td><b>${esc(LBL[o.top])}</b> <span class="mut">(p ${o.p.toFixed(2)}, entropy ${entropy(o.probs).toFixed(2)})</span></td></tr></tbody></table>
      <p>${refuse ? '<span class="tag def">REFUSES</span> the lit share is within the tolerance: a · X = 0 within tolerance, no class is emitted, the commit goes to vertex 7.' : '<span class="tag pass">ANSWERS</span> the lit share is above the tolerance: the femto says <b>' + esc(LBL[o.top]) + '</b>.'} <span class="mut">${tol === TOL ? 'This is the sealed tolerance.' : 'The sealed tolerance is ' + TOL + '; the kernel decides at the sealed one.'}</span></p>
      <p class="mut" id="tracev7"></p>`;
    if (refuse && v7state().status === 'ready') { $('tracev7').textContent = 'vertex 7 is answering on this machine…'; window.FC_V7.answer('commit', text.replace(/ ␟ dshape: [^␟]*$/, '')).then((a) => { $('tracev7').innerHTML = a ? `Vertex 7 answers <b>${esc(a.label)}</b> <span class="mut">(p ${a.p.toFixed(2)})</span>.` : 'vertex 7 gave no answer'; }); }
  }
  const loadRec = () => { $('cuberec').value = traceRecs[pickAt % traceRecs.length].text; pickAt += 7; };
  $('cuberun').onclick = trace; $('cubepick').onclick = () => { loadRec(); trace(); }; tolRange.oninput = trace;
  loadRec();

  // ---------- take the result away ----------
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
  // the receipt: everything needed to re-run the femto's part of the build from the records inside it
  async function receiptOf(lb) {
    const bytes = Object.fromEntries(['commit', 'scaffold', 'config'].map((l) => [l, b64(D.femtos[l])]));
    const models_ = {}; for (const l of Object.keys(bytes)) models_[l] = { bytes: bytes[l].length, sha256: await sha256(bytes[l]) };
    const rec = lb.plan.filter((p) => p.lane === 'commit').map((p, i) => ({ i, record: p.text, refused: p.refused, femto: p.guess && !p.refused ? p.guess : null, guess: p.guess, X: p.ins ? p.ins.X : null, litShare: p.ins ? +(p.ins.lit2 / (p.ins.lit2 + p.ins.shadow2 + 1e-12)).toFixed(6) : null, doubt: Number.isFinite(p.doubt) ? +p.doubt.toFixed(6) : null, settledBy: lb.r.steps[i].by, final: lb.r.answers.types[i] }));
    return { what: 'femto-cube receipt', round: 13, classMix, page: 'https://sjgant80-hub.github.io/femto-cube/', models: models_, kernels: D.kernelHashes, tolerance: TOL, tolerance_of: 65536, reader: Array.from(cm.a), stateScale: cm.S, vertex7: { sha256: D.v7sha, loaded: v7state().status === 'ready' }, task: { brief: lb.task.brief, config: lb.task.config }, commits: rec,
      verify: 'press "Re-run a receipt" on the page, or: node scripts/cli.mjs --verify receipt.json' };
  }
  async function verifyReceipt(rc) {
    if (!rc || rc.what !== 'femto-cube receipt' || !Array.isArray(rc.commits)) return { ok: false, why: 'this file is not a femto-cube receipt' };
    const sameModel = rc.models && rc.models.commit && rc.models.commit.sha256 === (await sha256(b64(D.femtos.commit)));
    let same = 0, refused = 0;
    for (const c of rc.commits) {
      const o = S8.inspect8(mixModel(rc.classMix), c.record);
      if (o && Array.isArray(c.X) && JSON.stringify(o.X) === JSON.stringify(c.X) && o.abstain === c.refused && (o.abstain || LBL[o.top] === c.femto)) same++;
      if (c.refused) refused++;
    }
    return { ok: sameModel && same === rc.commits.length, sameModel, same, of: rc.commits.length, refused };
  }
  function exportFiles() {
    const { task, r } = lastBuild, a = r.artifacts, release = a ? a.release : { bump: 'deferred', changelog: '' }, man = a ? a.manifest : { status: 'deferred', file: '-' };
    const files = [];
    if (a) for (const p of a.files) if (p !== 'CHANGELOG.md') files.push({ name: 'scaffold/' + p, text: p === 'package.json' && p === man.file && man.status === 'valid' ? task.config : p === 'README.md' ? '# ' + (task.brief || 'Project').split('.')[0] + '\n\n' + task.brief + '\n' : '' });
    files.push({ name: 'CHANGELOG.md', text: '# Changelog\n\nRelease: ' + release.bump + '\n\n' + (release.changelog || '(no accepted change types)') + '\n' });
    files.push({ name: 'manifest.json', text: JSON.stringify(man, null, 2) + '\n' });
    files.push({ name: 'build.json', text: JSON.stringify(buildJson(), null, 2) + '\n' });
    return files;
  }
  function buildJson() {
    const { task, r, plan } = lastBuild;
    return { brief: task.brief, changes: task.changes, decisions: r.steps.map((s, i) => ({ step: s.step, label: s.out ? s.out.label : null, p: s.out ? +s.out.p.toFixed(3) : null, gate: s.verdict, findings: s.findings, settledBy: s.by, refused: !!plan[i].refused, femto: plan[i].guess || (plan[i].out ? plan[i].out.label : null), doubt: Number.isFinite(plan[i].doubt) ? +plan[i].doubt.toFixed(4) : null, entropy: Number.isFinite(plan[i].h) ? +plan[i].h.toFixed(3) : null })), release: r.artifacts ? r.artifacts.release : null, manifest: r.artifacts ? r.artifacts.manifest : null };
  }
  const save = (blob, name) => { const u = URL.createObjectURL(blob), l = document.createElement('a'); l.href = u; l.download = name; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); };
  const said = (t) => { $('exportMsg').textContent = t; };
  const copy = async (text, what) => { try { await navigator.clipboard.writeText(text); said('Copied the ' + what + '.'); } catch { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); said(ok ? 'Copied the ' + what + '.' : 'Copy was refused by the browser: download the build instead.'); } };
  $('dlAll').onclick = async () => { if (!lastBuild) return; const f = exportFiles(), rc = await receiptOf(lastBuild); save(new Blob([JSON.stringify({ receipt: rc, build: buildJson(), changelog: f.find((x) => x.name === 'CHANGELOG.md').text, manifest: JSON.parse(f.find((x) => x.name === 'manifest.json').text) }, null, 2)], { type: 'application/json' }), 'femto-cube-build.json'); said('Downloaded femto-cube-build.json: the build, its receipt, the changelog and the manifest in one file.'); };
  $('dlZip').onclick = () => { if (!lastBuild) return; const f = exportFiles(); save(zipOf(f), 'femto-cube-build.zip'); said('Downloaded femto-cube-build.zip: ' + f.length + ' files: the scaffold\'s file layout, CHANGELOG.md, manifest.json and build.json.'); };
  $('dlRcpt').onclick = async () => { if (!lastBuild) return; save(new Blob([JSON.stringify(await receiptOf(lastBuild), null, 2)], { type: 'application/json' }), 'receipt.json'); said('Downloaded receipt.json. Press "Re-run a receipt" to check it, here or with the command line.'); };
  $('cpLog').onclick = () => { if (lastBuild) copy(exportFiles().find((x) => x.name === 'CHANGELOG.md').text, 'changelog'); };
  $('cpMan').onclick = () => { if (lastBuild) copy(exportFiles().find((x) => x.name === 'manifest.json').text, 'manifest'); };
  const showVerify = (r) => { said(r.why ? r.why : (r.ok ? '✓ the receipt re-runs: ' : '✗ the receipt does not re-run: ') + r.same + ' of ' + r.of + ' commit states, refusals and answers reproduce exactly (' + r.refused + ' refused)' + (r.sameModel ? ', the same femto file.' : ', but the femto file is not this page\'s.')); };
  $('rcptfile').onchange = async () => { const f = $('rcptfile').files[0]; if (!f) return; try { const j = JSON.parse(await f.text()); showVerify(await verifyReceipt(j.receipt || j)); } catch (e) { said('this file is not a receipt: ' + e.message); } };
  $('rcptcheck').onclick = async () => { if (lastBuild) showVerify(await verifyReceipt(await receiptOf(lastBuild))); };

  // ---------- the input path ----------
  const mode = (own) => { $('panelOwn').hidden = !own; $('panelSealed').hidden = own; $('modeOwn').setAttribute('aria-pressed', String(own)); $('modeSealed').setAttribute('aria-pressed', String(!own)); $('modeOwn').className = own ? 'btn primary' : 'btn ghost'; $('modeSealed').className = own ? 'btn ghost' : 'btn primary'; };
  $('modeOwn').onclick = () => mode(true); $('modeSealed').onclick = () => { $('mix').value = 'balanced'; setMix('balanced'); mode(false); }; // the sealed sheet is scored balanced
  $('mix').onchange = () => { setMix($('mix').value); $('mixhint').textContent = mixHint(); };
  const mixHint = () => (classMix === 'balanced' ? D.mixText.balanced : D.mixText.asTrained);
  $('mixhint').textContent = mixHint();
  $('cfgfile').onchange = async () => { const f = $('cfgfile').files[0]; if (!f) return; $('config').value = await f.text(); $('runstat').textContent = 'loaded ' + f.name; };
  let lastBuild = null;
  const verdictTag = (x) => `<span class="tag ${x}">${x}</span>`;
  function renderRun(task, truth, ids, plan, hand, v7note, over) {
    over = over || {};
    const h2 = { commit: [...(hand.commit || [])], scaffold: hand.scaffold };
    for (const [i, lab] of Object.entries(over)) { const a = { label: lab, p: 1, margin: 1 }; if (plan[+i].lane === 'commit') h2.commit[+i] = a; else if (plan[+i].lane === 'config') h2.config = a; else h2.scaffold = a; }
    const r = runBuild(task, models, taus, h2);
    const own = !truth && ownFor === $('changes').value && ownTypes.length === task.changes.length ? ownTypes : null;
    const nGo = plan.filter((p) => p.go).length, nRef = plan.filter((p) => p.refused).length, nC = plan.filter((p) => p.lane === 'commit').length;
    const fAns = (lane, i) => (!ids ? null : lane === 'commit' ? D.frontier.commit[ids.commit[i]] : lane === 'scaffold' ? D.frontier.scaffold[ids.scaffold] : D.frontier.config[ids.config]);
    const ownLine = own ? (() => { const n = own.filter(Boolean).length, k = own.filter((t, i) => t && r.answers.types[i] === t).length, seen = LBL.filter((c) => own.includes(c)), macro = seen.length ? seen.reduce((a, c) => a + own.filter((t, i) => t === c && r.answers.types[i] === c).length / own.filter((t) => t === c).length, 0) / seen.length : NaN; return `<p><b>Against your history's own prefixes:</b> ${k} of ${n} commit types match the type your maintainers wrote (${n ? (100 * k / n).toFixed(1) : '–'}% overall, ${pct(macro)} class-balanced, the mean of each type's own hit rate), class mix ${classMix === 'balanced' ? 'balanced' : 'as trained'}. The prefix was removed before the femto read the record.</p>`; })() : '';
    let html = `<div class="box"><h3>Each decision: answered or refused</h3><p class="mut"><b>${nRef}</b> of ${nC} commits refused (${nC ? (100 * nRef / nC).toFixed(0) : 0}%): the lit share of the state fell within the tolerance, so the femto emitted no class. (The refusal is arithmetic on the state; the doubt is a separate estimate that the answer is wrong, so a refused commit can show less doubt than an answered one.) ${nGo} decisions in all went across the face to vertex 7 (${esc(v7note)}).${Object.keys(over).length ? ' ' + Object.keys(over).length + ' corrected by you.' : ''}</p>${ownLine}`;
    r.steps.forEach((s, i) => {
      const p = plan[i], li = s.step.startsWith('commit') ? +s.step.split('#')[1] : 0, t = truth ? (s.lane === 'commit' ? truth.types[li] : s.lane === 'scaffold' ? truth.scaffold : truth.defect) : null, fa = fAns(s.lane, li);
      const mine = own && s.lane === 'commit' && own[li] ? (s.out && s.out.label === own[li] ? ' <span class="tag pass">matches your prefix</span>' : ' <span class="tag fail">your prefix: ' + esc(own[li]) + '</span>') : '';
      const vnote = s.lane === 'config' && s.verdict !== 'ACCEPT' ? ` <span class="mut">the exact validator says <b>${esc(M.validate.validate(String(task.config)))}</b>: pick it below to accept it</span>` : '';
      const pick = ` <label class="mut">correct it: <select data-over="${i}" aria-label="Correct decision ${esc(s.step)}"><option value="">—</option>${LANE_LABELS[s.lane].map((l) => `<option${over[i] === l ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`;
      const mark = t == null ? mine + vnote + pick : s.out && s.out.label === t && s.verdict === 'ACCEPT' ? ' <span class="tag pass">right</span>' : ' <span class="tag fail">truth: ' + esc(t) + '</span>';
      let who;
      if (s.by === 'vertex7') who = `${p.refused ? '<span class="tag def">REFUSED</span> doubt ' + doubtBar(p.doubt) + ' → ' : ''}<span class="tag def">vertex 7</span> says <b>${esc(s.out ? s.out.label : '—')}</b>`;
      else if (p.refused) who = `<span class="tag def">REFUSED</span> doubt ${doubtBar(p.doubt)} · for vertex 7 (not loaded)`;
      else if (p.go) who = `<span class="tag def">for vertex 7</span> (not loaded) · femto says <b>${esc(p.out ? p.out.label : '—')}</b>`;
      else who = `<span class="tag pass">femto</span> says <b>${esc(s.out ? s.out.label : '—')}</b>${p.lane === 'commit' ? ' · doubt ' + doubtBar(p.doubt) : ''}`;
      html += `<div class="step"><div><b>${esc(s.step)}</b><br><span class="mut">${s.lane}</span></div><div><div class="in">${esc(clipText(s.input, 160))}</div>
        <div>${who} → ${p.refused && s.by !== 'vertex7' ? '<span class="mut">held: the femto emitted no class, so there is nothing for the gate to check</span>' : 'gate ' + verdictTag(s.verdict) + ' ' + s.findings.map((f) => `<span class="pill">${esc(f)}</span>`).join('')}${mark}${fa ? ` <span class="mut">frontier: ${esc(fa)}</span>` : ''}</div></div></div>`;
    });
    html += '</div><div class="box"><h3>What it built</h3>';
    if (r.artifacts) {
      const a = r.artifacts;
      html += `<p><b>Files:</b> ${a.files.map((f) => `<span class="pill mono">${esc(f)}</span>`).join('')}</p><p><b>Release:</b> <span class="tag def">${esc(a.release.bump)}</span></p><p><b>Changelog</b></p><pre>${esc(a.release.changelog || '(no accepted types)')}</pre><p><b>Manifest:</b> ${esc(a.manifest.file)} → <b>${esc(a.manifest.status)}</b>${a.manifest.defect ? ' (' + esc(a.manifest.defect) + ')' : ''}</p>`;
      if (truth) { const exact = JSON.stringify(a) === JSON.stringify(expectedArtifacts(truth)); html += `<p>Compared with a perfect build: <span class="tag ${exact ? 'pass' : 'fail'}">${exact ? 'IDENTICAL' : 'DIFFERENT'}</span></p>`; }
    } else {
      html += '<p><span class="tag def">INCOMPLETE</span> a refused decision is held and nothing replaced it. Load vertex 7 and the refused decisions go to it.</p>';
      const bits = []; if (r.answers.scaffold === null) bits.push('scaffold'); if (r.answers.defect === null) bits.push('config verdict'); r.answers.types.forEach((t, i) => { if (t === null) bits.push('change ' + (i + 1)); });
      html += `<p>Held: ${bits.map((b) => `<span class="pill">${b}</span>`).join('')}</p>`;
    }
    html += `<p class="mut">Connections between the build's parts that carried a value: ${r.wires.filter((w) => w.ok).length} of 12. A held decision leaves its connections empty.</p></div>`;
    $('out').innerHTML = html;
    lastBuild = { task, r, plan, v7note, sealed: !!ids, truth, ids, hand, over };
    $('out').querySelectorAll('select[data-over]').forEach((el) => { el.onchange = () => { const o = { ...over }; if (el.value) o[el.dataset.over] = el.value; else delete o[el.dataset.over]; renderRun(task, truth, ids, plan, hand, v7note, o); }; });
    for (const id of ['dlAll', 'dlRcpt', 'cpLog', 'cpMan', 'rcptcheck']) $(id).disabled = false;
    $('dlZip').disabled = !r.artifacts; $('dlZip').title = r.artifacts ? '' : 'The build is incomplete: the receipt still records every decision.';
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
    const ref = plan.filter((p) => p.refused).length;
    $('runstat').textContent = 'classified your text: ' + (plan.length - go) + ' decisions settled by the femto, ' + ref + ' commit' + (ref === 1 ? '' : 's') + ' refused, ' + go + ' for vertex 7' + (ready || !go ? '' : ' (press “Load vertex 7” to let it answer them)');
  }
  function loadBuild(i) { const b = sheet[i]; $('brief').value = b.task.brief; $('config').value = b.task.config; $('changes').value = b.task.changes.join('\n'); }
  $('pick').innerHTML = sheet.map((b, i) => `<option value="${i}">${b.id}</option>`).join('');
  $('pick').onchange = () => loadBuild(+$('pick').value);
  $('run1').onclick = () => { const i = +$('pick').value; loadBuild(i); runSealed(i); };
  $('runc').onclick = () => runOwn();
  loadBuild(0);

  // ---------- the house kit: the crystal lit by the sealed claims, the motion, and the first run already done ----------
  const claimsAll = [...X1.c1.open.map((x) => ({ ...x, id: x.id + ' (open cube)' })), ...R.verdicts.map((x) => (x.id === 'C1' || x.id === 'C2' ? { ...x, id: x.id + ' (femtos alone)' } : x)), ...X1.verdicts];
  const crystal = M.crystal.mount($('crystal'), { energy: 0.9 });
  if (crystal) {
    crystal.setFaces(Array.from({ length: 32 }, (_, i) => (claimsAll[i] ? (claimsAll[i].pass ? 1 : 3) : 0)));
    crystal.onHover((i) => { const c = claimsAll[i]; $('facet').innerHTML = c ? `<b>${c.id}</b> · ${c.pass ? 'passed' : 'FAILED'} · ${esc(c.claim)}` : 'Hover a face: each is one sealed claim.'; });
    M.house.bindScroll(crystal);
  }
  M.house.reveal(document); M.house.light(document);
  document.querySelectorAll('.stat .n .now, .stat .n .bad').forEach((el) => M.house.count(el, el.textContent));
  // the first screen opens on a clean starter the stranger can overwrite: a brief, four change records (two of them perf and refactor work), a valid package file
  $('brief').value = 'A Node.js command line tool that renames photos by the date in their EXIF data, with a dry-run flag.';
  $('changes').value = ['add a --dry-run flag that prints the new names without renaming \u241f files: M bin/cli.js, M README.md \u241f body: (none) \u241f by: human \u241f labels: enhancement \u241f issue: (none) \u241f diff: [bin/cli.js] + .option("--dry-run", "print the new names only") \u00a6 + if (opts.dryRun) { \u00a6 + console.log(oldName, "->", newName) (+9 -1) \u241f dshape: a=9 d=1 mv=0 ws=0 rn=0 rr=0 nm=0 cm=0 im=0 sa=0 sd=0 hp=0 hn=0 bn=0 ht=0 n=1 big=0',
    'cache the parsed EXIF date per file so a second pass does not read the file again \u241f files: M src/exif.js \u241f body: (none) \u241f by: human \u241f labels: (none) \u241f issue: (none) \u241f diff: [src/exif.js] + const cache = new Map() \u00a6 + if (cache.has(path)) return cache.get(path) (+6 -2) \u241f dshape: a=6 d=2 mv=0 ws=0 rn=0 rr=0 nm=0 cm=0 im=0 sa=0 sd=0 hp=3 hn=0 bn=0 ht=0 n=1 big=0',
    'move the name template out of cli.js into its own module \u241f files: M bin/cli.js, A src/template.js \u241f body: (none) \u241f by: human \u241f labels: (none) \u241f issue: (none) \u241f diff: [src/template.js] + export function render(t, d) { \u00a6 + return t.replace(/\\{(\\w+)\\}/g, (_, k) => d[k]) (+14 -14) \u241f dshape: a=14 d=14 mv=12 ws=0 rn=0 rr=0 nm=0 cm=0 im=2 sa=1 sd=1 hp=0 hn=0 bn=0 ht=0 n=2 big=0',
    'keep going when a photo has no EXIF date instead of crashing \u241f files: M src/exif.js, M test/exif.test.js \u241f body: (none) \u241f by: human \u241f labels: bug \u241f issue: (none) \u241f diff: [src/exif.js] + if (!date) return null \u00a6 - return date.toISOString() (+4 -1) \u241f dshape: a=4 d=1 mv=0 ws=0 rn=0 rr=0 nm=0 cm=0 im=0 sa=0 sd=0 hp=0 hn=0 bn=0 ht=0 n=2 big=0'].join('\n');
  $('config').value = JSON.stringify({ name: 'photo-rename', version: '1.2.0', description: 'Rename photos by EXIF date', license: 'MIT', bin: { 'photo-rename': 'bin/cli.js' }, scripts: { test: 'node --test' } }, null, 2);
  mode(true); $('runc').click(); trace();

  // ---------- run all 80, score live ----------
  $('runall').onclick = async () => {
    let sc = 0, oc = 0, st = 0, fc = 0, sStrict = 0, oStrict = 0, fStrict = 0, calls = 0, refusals = 0;
    for (const b of sheet) {
      const r = runBuild(b.task, models, taus), s = score(r.answers, b.truth);
      sc += s.correct; st += s.total;
      if (r.complete && JSON.stringify(r.artifacts) === JSON.stringify(expectedArtifacts(b.truth))) sStrict++;
      const plan = planFor(b.task, b.ids), { hand } = await handFor(plan, true), ro = runBuild(b.task, models, taus, hand), so = score(ro.answers, b.truth);
      oc += so.correct; calls += ro.steps.filter((x) => x.by === 'vertex7').length; refusals += plan.filter((p) => p.refused).length;
      if (ro.complete && JSON.stringify(ro.artifacts) === JSON.stringify(expectedArtifacts(b.truth))) oStrict++;
      const fa = { types: b.ids.commit.map((id) => D.frontier.commit[id]), scaffold: D.frontier.scaffold[b.ids.scaffold], defect: D.frontier.config[b.ids.config] }, fs = score(fa, b.truth);
      fc += fs.correct; if (fs.strict) fStrict++;
    }
    const O = A['DIST-open'], same = sc === sw.correct && sStrict === sw.strict && fc === fr.correct && fStrict === fr.strict && oc === O.correct && calls === O.calls && refusals === O.refusals;
    $('allout').innerHTML = `<div class="box"><h3>Live score, computed just now in this tab</h3><table><thead><tr><th></th><th class="num">Decisions right (of ${st})</th><th class="num">Whole builds exact (of ${sheet.length})</th><th class="num">vs frontier</th></tr></thead><tbody>
      <tr><td><b>Open cube</b> (the femto and its seam + vertex 7's recorded answers: ${calls} calls, the ${refusals} refused commits and ${calls - refusals} the scaffold coordinator handed over)</td><td class="num">${oc}</td><td class="num">${oStrict}</td><td class="num">${pct(oc / fc)}</td></tr>
      <tr><td><b>The femto alone</b> (a refusal is an unanswered decision)</td><td class="num">${sc}</td><td class="num">${sStrict}</td><td class="num">${pct(sc / fc)}</td></tr>
      <tr><td><b>Frontier model</b> (recorded answers)</td><td class="num">${fc}</td><td class="num">${fStrict}</td><td class="num">–</td></tr></tbody></table>
      <p>Matches the sealed numbers: <span class="tag ${same ? 'pass' : 'fail'}">${same ? 'YES — reproduced' : 'NO — mismatch'}</span></p></div>`;
    $('runstat').textContent = 'scored all ' + sheet.length;
  };
})();
