// app.js — the page's behaviour. Everything runs locally; the only inputs are the data object and the gated kernels bundled beside it.
(function () {
  'use strict';
  const D = window.FC_DATA, M = window.FC_M;
  const { unpack } = M.femto, { runBuild, score, expectedArtifacts } = M.build, { EDGES, VERTICES } = M.router;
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
    '</tbody></table><p class="mut">Commit lane: real maintainer-chosen types from eight public repos no model ever saw — many are genuinely ambiguous, so even a frontier model is far from 100%. Scaffold lane: briefs written by the frontier model in a fresh session, independent of the training generator. Config lane: real npm package files from packages no model ever saw, defects added by mutation, truth from an exact validator. The GPU-teacher column is the accuracy of the teacher model on the same full test set.</p>';
  $('gpucost').textContent = D.gpu ? `The one-time GPU rental here: ${D.gpu.summary}.` : '';
  $('gatecount').textContent = R.gate ? `${R.gate.killed} of ${R.gate.total}` : 'n/a';
  $('addr').textContent = R.metrics.cube.address ? R.metrics.cube.address.slice(0, 22) + '…' : 'n/a';
  $('rounds').innerHTML = '<table><thead><tr><th>Round</th><th class="num">Swarm / frontier (400 decisions)</th><th class="num">C1 (bar 85%)</th><th class="num">C2 (bar 70%)</th><th>What changed</th></tr></thead><tbody>' + D.rounds.map((x) => `<tr><td>${esc(x.name)}</td><td class="num">${x.swarm} / ${x.frontier}</td><td class="num"><span class="tag ${x.c1pass ? 'pass' : 'fail'}">${pct(x.c1)} ${x.c1pass ? 'PASS' : 'FAIL'}</span></td><td class="num"><span class="tag ${x.c2pass ? 'pass' : 'fail'}">${pct(x.c2)} ${x.c2pass ? 'PASS' : 'FAIL'}</span></td><td>${esc(x.what)}</td></tr>`).join('') + '</tbody></table>';
  $('diag').innerHTML = '<table><thead><tr><th>Variant (same 400 decisions)</th><th class="num">Decisions right</th><th class="num">vs frontier</th></tr></thead><tbody>' + Object.entries(D.diag).filter(([k, x]) => x && typeof x === 'object' && 'correct' in x && k !== 'frontier').map(([k, x]) => `<tr><td>${esc(k)}</td><td class="num">${x.correct}</td><td class="num">${x.ratio !== undefined ? pct(x.ratio) : '–'}</td></tr>`).join('') + '</tbody></table><p class="mut">' + esc(D.diag.note) + '</p>';
  // ---------- round 8: the cube ----------
  const VIEWN = ['subject words', 'subject order', 'subject characters', 'subject surface', 'files touched', 'shape of the change', 'body', 'author', 'everything in one bag'];
  if (D.cube) {
    const C = D.cube, A = C.arms, lane3 = (x) => x.perLane.commit + ' / ' + x.perLane.scaffold + ' / ' + x.perLane.config, p1 = (n, d) => (Number.isFinite(n) ? (100 * n / d).toFixed(1) + '%' : '–');
    const row = (key, name, note) => { const x = A[key]; return `<tr><td><b>${esc(key)}</b> ${esc(name)}</td><td class="num"><b>${x.correct}</b> / 400</td><td class="num">${lane3(x)}</td><td class="num">${p1(x.raw.commit, 240)} / ${p1(x.raw.scaffold, 96)}</td><td class="num">${x.bytes} B</td><td>${esc(note)}</td></tr>`; };
    $('cubetable').innerHTML = '<table><thead><tr><th>Arm</th><th class="num">Right</th><th class="num">commit / scaffold / config</th><th class="num">raw commit / scaffold</th><th class="num">Bytes</th><th>What it is</th></tr></thead><tbody>' +
      D.cuberows.map(([k, n, note]) => row(k, n, note)).join('') +
      `<tr><td>Unshrunk GPU teachers answering directly (the ceiling)</td><td class="num"><b>${C.teachers.correct}</b> / 400</td><td class="num">${lane3(C.teachers)}</td><td class="num">–</td><td class="num">–</td><td>no size limit, no gate; the commit teacher reads the same record</td></tr><tr><td>Frontier model (blind, recorded)</td><td class="num"><b>${fr.correct}</b> / 400</td><td class="num">–</td><td class="num">–</td><td class="num">–</td><td>the denominator of C1; it reads the same record; the bar is 85% of it = ${Math.ceil(0.85 * fr.correct)}</td></tr></tbody></table>`;
    $('cubeclaims').innerHTML = '<table><thead><tr><th>#</th><th>Sealed claim</th><th class="num">Measured</th><th class="num">Bar</th><th>Result</th></tr></thead><tbody>' + C.verdicts.map((x) => `<tr><td>${x.id}</td><td>${esc(x.claim)}</td><td class="num">${x.id === 'C18' ? x.value + ' B' : (x.value >= 0 ? '+' : '') + x.value}</td><td class="num">${x.id === 'C18' ? '≤ ' + x.bar + ' B' : '≥ +' + x.bar}</td><td><span class="tag ${x.pass ? 'pass' : 'fail'}">${x.pass ? 'PASS' : 'FAIL'}</span></td></tr>`).join('') + '</tbody></table>';
    $('cubepieces').innerHTML = '<table><thead><tr><th>Piece</th><th>Measured as (two arms that differ in this piece only)</th><th class="num">whole swarm, decisions</th><th class="num">commit lane, raw items</th><th class="num">sign test p</th></tr></thead><tbody>' + D.cubepieces.map((r) => `<tr><td><b>${esc(r[0])}</b></td><td>${esc(r[1])}</td><td class="num">${r[2] >= 0 ? '+' : ''}${r[2]}</td><td class="num">${r[3] >= 0 ? '+' : ''}${r[3]}</td><td class="num">${r[4]}</td></tr>`).join('') + '</tbody></table><p class="mut">The sign test counts items one arm gets right and the other wrong and asks whether that split could be a coin flip (exact, two-sided); with 240 commit items a difference under about 10 items is within noise. Post-hoc and descriptive, not a claim.</p>';
    $('cubeindep').innerHTML = '<table><thead><tr><th>Nodes (fresh commit test, no labels used)</th><th class="num">latent energy NOT common after the best rotations</th><th class="num">…with no rotation</th><th class="num">mean |correlation| across cube edges</th></tr></thead><tbody>' + Object.entries(C.independence).map(([k, v]) => `<tr><td>${esc(k)}</td><td class="num">${(100 * v.unsharedAfterRotation).toFixed(1)}%</td><td class="num">${(100 * v.unsharedUnrotated).toFixed(1)}%</td><td class="num">${v.meanAbsEdgeCorrelation}</td></tr>`).join('') + '</tbody></table><p class="mut">0% = the nodes say the same thing (redundant views); 100% = unrelated. Independent observations of one commit should leave a large share that is not common; eight re-readings of one string should leave little.</p>';
    $('cubenote').innerHTML = D.cubenote.map((x) => `<p style="margin:.3em 0">${esc(x)}</p>`).join('');
    const cm = models.commit;
    const relu = (a) => a.map((v) => Math.max(0, v)), softm = (z) => { const mx = Math.max(...z), e = z.map((v) => Math.exp(v - mx)), t = e.reduce((a, b) => a + b, 0); return e.map((v) => v / t); };
    const ent = (p) => -p.reduce((a, x) => a + (x > 0 ? x * Math.log(x) : 0), 0) / Math.log(p.length);
    const commitTests = sheet.flatMap((b) => b.task.changes.map((c, k) => ({ text: c, label: b.truth.types[k] })));
    let pickAt = 0;
    const loadRec = () => { $('cuberec').value = commitTests[pickAt % commitTests.length].text; pickAt += 7; };
    function traceCube() {
      const text = $('cuberec').value, labels = M.gate.LANE_LABELS.commit;
      if (!cm || !cm.nodes) { $('cubetrace').innerHTML = '<p class="mut">The commit lane does not ship a cube.</p>'; return; }
      const H = cm.H, hd = cm.head, decode = (h) => softm(Array.from({ length: cm.K }, (_, k) => h.reduce((s, v, q) => s + hd.w[k * H + q] * v, hd.bias[k]) * hd.scale));
      const lat = cm.nodes.map((n) => { const idx = M.featurize.viewFeatures(n.view, text, n.D); return Array.from(n.b1, (b, j) => idx.reduce((s, i) => s + n.w1[i * H + j], b) * n.s1); });
      const ps = lat.map((a) => decode(relu(a))), E = ps.map(ent), g = E.map((e, j) => [j ^ 1, j ^ 2, j ^ 4].reduce((s, n) => s + Math.abs(e - E[n]), 0) / 3), steep = Math.max(...g) >= cm.coast;
      const w = steep ? softm(E.map((e, j) => -cm.beta * e - cm.gamma * g[j])) : lat.map(() => 1 / lat.length);
      const fin = M.femto.predict(cm, [], text), mean = decode(relu(Array.from({ length: H }, (_, k) => lat.reduce((s, a) => s + a[k] / lat.length, 0))));
      $('cubetrace').innerHTML = '<table><thead><tr><th>Vertex</th><th>reads</th><th>says alone</th><th class="num">entropy</th><th class="num">gradient</th><th class="num">weight</th></tr></thead><tbody>' + cm.nodes.map((n, j) => `<tr><td class="mono">${j.toString(2).padStart(3, '0')}</td><td>${esc(VIEWN[n.view])}</td><td>${esc(labels[ps[j].indexOf(Math.max(...ps[j]))])} <span class="mut">(p ${Math.max(...ps[j]).toFixed(2)})</span></td><td class="num">${E[j].toFixed(2)}</td><td class="num">${g[j].toFixed(2)}</td><td class="num">${w[j].toFixed(2)}</td></tr>`).join('') + '</tbody></table>' +
        `<p>Steepest gradient ${Math.max(...g).toFixed(2)} against the coasting threshold ${cm.coast}: the centre <b>${steep ? 'INTERVENES' : 'COASTS'}</b> (${steep ? 'weights from entropy and gradient' : 'plain mean'}). Cube answer: <b>${esc(labels[fin.top])}</b> <span class="mut">(p ${fin.p.toFixed(2)})</span>. The plain mean alone would say <b>${esc(labels[mean.indexOf(Math.max(...mean))])}</b>.</p>`;
    }
    $('cuberun').onclick = traceCube; $('cubepick').onclick = () => { loadRec(); traceCube(); };
    loadRec(); traceCube();
  }
  $('gapnote').innerHTML = D.gapnote.map((x) => `<p style="margin:.3em 0">${esc(x)}</p>`).join('');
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
    if (a) for (const p of a.files) if (p !== 'CHANGELOG.md') files.push({ name: 'scaffold/' + p, text: p === 'package.json' && p === man.file && man.status === 'valid' ? task.config : '' });
    files.push({ name: 'CHANGELOG.md', text: '# Changelog\n\nRelease: ' + release.bump + '\n\n' + (release.changelog || '(no accepted change types)') + '\n' });
    files.push({ name: 'manifest.json', text: JSON.stringify(man, null, 2) + '\n' });
    files.push({ name: 'build.json', text: JSON.stringify({ brief: task.brief, changes: task.changes, decisions: r.steps.map((s) => ({ step: s.step, label: s.out ? s.out.label : null, p: s.out ? +s.out.p.toFixed(3) : null, gate: s.verdict, findings: s.findings })), files: a ? a.files : [], release, manifest: man, complete: r.complete }, null, 2) + '\n' });
    return files;
  }
  const save = (blob, name) => { const u = URL.createObjectURL(blob), l = document.createElement('a'); l.href = u; l.download = name; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); };
  const said = (t) => { $('exportMsg').textContent = t; };
  const copy = async (text, what) => { try { await navigator.clipboard.writeText(text); said('Copied the ' + what + '.'); } catch { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); said(ok ? 'Copied the ' + what + '.' : 'Copy was refused by the browser: download the build instead.'); } };
  $('dlZip').onclick = () => { if (!lastBuild) return; const f = exportFiles(); save(zipOf(f), 'femto-cube-build.zip'); said('Downloaded femto-cube-build.zip: ' + f.length + ' files (the scaffold layout, CHANGELOG.md, manifest.json, build.json).'); };
  $('dlJson').onclick = () => { if (!lastBuild) return; const f = exportFiles().find((x) => x.name === 'build.json'); save(new Blob([f.text], { type: 'application/json' }), 'build.json'); said('Downloaded build.json.'); };
  $('cpLog').onclick = () => { if (lastBuild) copy(exportFiles().find((x) => x.name === 'CHANGELOG.md').text, 'changelog'); };
  $('cpMan').onclick = () => { if (lastBuild) copy(exportFiles().find((x) => x.name === 'manifest.json').text, 'manifest'); };
  // ---------- the input path: your own text, or your own package file ----------
  const mode = (own) => { $('panelOwn').hidden = !own; $('panelSealed').hidden = own; $('modeOwn').setAttribute('aria-pressed', String(own)); $('modeSealed').setAttribute('aria-pressed', String(!own)); $('modeOwn').className = own ? 'btn primary' : 'btn ghost'; $('modeSealed').className = own ? 'btn ghost' : 'btn primary'; };
  $('modeOwn').onclick = () => mode(true); $('modeSealed').onclick = () => mode(false);
  $('cfgfile').onchange = async () => { const f = $('cfgfile').files[0]; if (!f) return; $('config').value = await f.text(); $('runstat').textContent = 'loaded ' + f.name; };
  function renderRun(task, truth, ids) {
    const r = runBuild(task, models, taus);
    const onV = new Set([0]), onE = new Set();
    r.wires.forEach((w) => { if (w.ok) { onE.add(w.edge); onV.add(EDGES[w.edge][0]); onV.add(EDGES[w.edge][1]); } });
    drawCube(onV, onE);
    const ans = (lane, i) => (lane === 'commit' ? truth && truth.types[i] : lane === 'scaffold' ? truth && truth.scaffold : truth && truth.defect);
    const fAns = (lane, i) => (!ids ? null : lane === 'commit' ? D.frontier.commit[ids.commit[i]] : lane === 'scaffold' ? D.frontier.scaffold[ids.scaffold] : D.frontier.config[ids.config]);
    let html = '<div class="box"><h3>Trace — what each tiny model said, and what the gate did</h3>';
    r.steps.forEach((s, i) => {
      const li = s.step.startsWith('commit') ? +s.step.split('#')[1] : 0;
      const t = truth ? ans(s.lane, li) : null, fa = fAns(s.lane, li);
      const mark = t == null ? '' : s.out && s.out.label === t ? ' <span class="tag pass">matches truth</span>' : ' <span class="tag fail">differs from truth: ' + esc(t) + '</span>';
      html += `<div class="step"><div><b>${esc(s.step)}</b><br><span class="mut">${s.lane}</span></div><div><div class="in">${esc(String(s.input).replace(/\s+/g, ' ').slice(0, 150))}</div>
        <div>femto says <b>${esc(s.out ? s.out.label : '—')}</b> <span class="mut">(p ${s.out ? s.out.p.toFixed(2) : '–'}, margin ${s.out ? s.out.margin.toFixed(2) : '–'}${taus[s.lane] ? ', floor ' + taus[s.lane] : ''})</span> → gate ${verdictTag(s.verdict)} ${s.findings.map((f) => `<span class="pill">${esc(f)}</span>`).join('')}${mark}${fa ? ` <span class="mut">frontier said ${esc(fa)}</span>` : ''}</div></div></div>`;
    });
    html += '</div><div class="box"><h3>What the cube built</h3>';
    if (r.artifacts) {
      const a = r.artifacts;
      html += `<p><b>Files:</b> ${a.files.map((f) => `<span class="pill mono">${esc(f)}</span>`).join('')}</p><p><b>Release:</b> <span class="tag def">${esc(a.release.bump)}</span></p><p><b>Changelog</b></p><pre>${esc(a.release.changelog || '(no accepted types)')}</pre><p><b>Manifest:</b> ${esc(a.manifest.file)} → <b>${esc(a.manifest.status)}</b>${a.manifest.defect ? ' (' + esc(a.manifest.defect) + ')' : ''}</p>`;
      if (truth) { const exact = JSON.stringify(a) === JSON.stringify(expectedArtifacts(truth)); html += `<p>Compared with a perfect build: <span class="tag ${exact ? 'pass' : 'fail'}">${exact ? 'IDENTICAL' : 'DIFFERENT'}</span></p>`; }
    } else {
      html += '<p><span class="tag def">DEFERRED</span> the gate refused at least one answer, so the build is not complete. In a full shop the open-ended generator slot would take it from here; v0 does not load one.</p>';
      const bits = []; if (r.answers.scaffold === null) bits.push('scaffold'); if (r.answers.defect === null) bits.push('config verdict'); r.answers.types.forEach((t, i) => { if (t === null) bits.push('change ' + (i + 1)); });
      html += `<p>Deferred: ${bits.map((b) => `<span class="pill">${b}</span>`).join('')}</p>`;
    }
    html += `<p class="mut">Wires that carried a payload: ${r.wires.filter((w) => w.ok).length} of 12.</p></div>`;
    $('out').innerHTML = html;
    lastBuild = { task, r };
    for (const id of ['dlZip', 'dlJson', 'cpLog', 'cpMan']) $(id).disabled = false;
  }
  function loadBuild(i) { const b = sheet[i]; $('brief').value = b.task.brief; $('config').value = b.task.config; $('changes').value = b.task.changes.join('\n'); }
  $('pick').innerHTML = sheet.map((b, i) => `<option value="${i}">${b.id}</option>`).join('');
  $('pick').onchange = () => loadBuild(+$('pick').value);
  $('run1').onclick = () => { const i = +$('pick').value; loadBuild(i); renderRun(sheet[i].task, sheet[i].truth, sheet[i].ids); $('runstat').textContent = 'ran ' + sheet[i].id; };
  $('runc').onclick = () => { renderRun({ brief: $('brief').value, config: $('config').value, changes: $('changes').value.split('\n').map((x) => x.trim()).filter(Boolean) }, null, null); $('runstat').textContent = 'ran your version'; };
  loadBuild(0);
  // ---------- the house kit: the crystal lit by the sealed claims, the motion, and the first build already running ----------
  const claimsAll = [...R.verdicts, ...(D.cube ? D.cube.verdicts : [])];
  const crystal = M.crystal.mount($('crystal'), { energy: 0.9 });
  if (crystal) {
    crystal.setFaces(Array.from({ length: 32 }, (_, i) => (claimsAll[i] ? (claimsAll[i].pass ? 1 : 3) : 0)));
    crystal.onHover((i) => { const c = claimsAll[i]; $('facet').innerHTML = c ? `<b>${c.id}</b> · ${c.pass ? 'passed' : 'FAILED'} · ${esc(c.claim)}` : 'Hover a face: each is one sealed claim.'; });
    M.house.bindScroll(crystal);
  }
  M.house.reveal(document); M.house.light(document);
  document.querySelectorAll('.stat .n .now, .stat .n .bad').forEach((el) => M.house.count(el, el.textContent));
  // the first screen opens on a clean starter the stranger can overwrite: a brief, three change records, a valid package file
  $('brief').value = 'A command line tool that renames photos by the date in their EXIF data, with a dry-run flag.';
  $('changes').value = ['add a dry-run flag \u241f files: M src/photo_rename/cli.py, M README.md \u241f body: (none) \u241f by: human', 'handle photos that have no EXIF date \u241f files: M src/photo_rename/exif.py, A tests/test_exif.py \u241f body: (none) \u241f by: human', 'document the options \u241f files: M README.md \u241f body: (none) \u241f by: human'].join('\n');
  $('config').value = JSON.stringify({ name: 'photo-rename', version: '1.2.0', description: 'Rename photos by EXIF date', license: 'MIT', scripts: { test: 'pytest' } }, null, 2);
  mode(true); $('runc').click();

  // ---------- run all 80, score live ----------
  $('runall').onclick = () => {
    let sc = 0, st = 0, fc = 0, ft = 0, sStrict = 0, fStrict = 0, silent = 0, deferred = 0;
    for (const b of sheet) {
      const r = runBuild(b.task, models, taus), s = score(r.answers, b.truth);
      sc += s.correct; st += s.total;
      if (r.complete && JSON.stringify(r.artifacts) === JSON.stringify(expectedArtifacts(b.truth))) sStrict++;
      const fa = { types: b.ids.commit.map((id) => D.frontier.commit[id]), scaffold: D.frontier.scaffold[b.ids.scaffold], defect: D.frontier.config[b.ids.config] }, fs = score(fa, b.truth);
      fc += fs.correct; ft += fs.total; if (fs.strict) fStrict++;
      silent += r.answers.types.filter((t, i) => t !== null && t !== b.truth.types[i]).length + (r.answers.scaffold !== null && r.answers.scaffold !== b.truth.scaffold) + (r.answers.defect !== null && r.answers.defect !== b.truth.defect);
      deferred += r.answers.types.filter((t) => t === null).length + (r.answers.scaffold === null) + (r.answers.defect === null);
    }
    const same = sc === sw.correct && sStrict === sw.strict && fc === fr.correct && fStrict === fr.strict;
    $('allout').innerHTML = `<div class="box"><h3>Live score, computed just now in this tab</h3><table><thead><tr><th></th><th class="num">Decisions right (of ${st})</th><th class="num">Whole builds exact (of ${sheet.length})</th></tr></thead><tbody>
      <tr><td><b>Femto swarm + gate</b></td><td class="num">${sc} (${pct(sc / st)})</td><td class="num">${sStrict}</td></tr>
      <tr><td><b>Frontier model</b> (recorded answers)</td><td class="num">${fc} (${pct(fc / ft)})</td><td class="num">${fStrict}</td></tr></tbody></table>
      <p>Ratio swarm / frontier: <b>${pct(sc / fc)}</b>. Wrong answers the gate let through: ${silent}. Decisions the gate deferred: ${deferred}.</p>
      <p>Matches the sealed numbers: <span class="tag ${same ? 'pass' : 'fail'}">${same ? 'YES — reproduced' : 'NO — mismatch'}</span></p></div>`;
    $('runstat').textContent = 'scored all ' + sheet.length;
  };
})();
