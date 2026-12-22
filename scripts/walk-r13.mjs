// walk-r13.mjs — a first-time visitor, scripted: open the page in a real headless CHROME (a throwaway profile, closed when done; never Edge), press every control, read what came back, and report console errors.
// usage: node scripts/walk-r13.mjs [url] [--v7] [--shots dir]       url defaults to a local static server over this repository (index.html or index-dry.html with --dry)
//   --v7   also loads vertex 7 (358 MB) and has it answer a refused commit: run this against the LIVE page, once, or locally with --v7dir <the femto-cube-vertex7 folder>
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync, readFileSync, existsSync, statSync, createReadStream } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname, resolve } from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2), flag = (f) => args.includes(f), opt = (f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : null; };
const ROOT = fileURLToPath(new URL('..', import.meta.url)), CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
let url = args.find((a) => /^https?:/.test(a)), server = null;
if (!url) {
  // --v7dir <folder of the femto-cube-vertex7 repository>: serve it beside the page at /femto-cube-vertex7/, exactly where the page looks for it (../femto-cube-vertex7/), so vertex 7 can be loaded and checked from disk
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm' }, V7DIR = opt('--v7dir') ? resolve(opt('--v7dir')) : null;
  server = http.createServer((q, r) => {
    let u = decodeURIComponent(q.url.split('?')[0]), base = ROOT;
    if (V7DIR && u.startsWith('/femto-cube-vertex7/')) { base = V7DIR; u = u.slice('/femto-cube-vertex7'.length); } else if (V7DIR && u.startsWith('/femto-cube/')) u = u.slice('/femto-cube'.length);
    const p = join(base, u.replace(/\/$/, '/' + (flag('--dry') ? 'index-dry.html' : 'index.html')));
    if (!p.startsWith(base) || !existsSync(p)) { r.statusCode = 404; r.end('no'); return; }
    r.setHeader('content-type', MIME[extname(p)] || 'application/octet-stream'); r.setHeader('content-length', statSync(p).size); createReadStream(p).pipe(r);
  });
  await new Promise((res) => server.listen(0, '127.0.0.1', res)); url = `http://127.0.0.1:${server.address().port}/${V7DIR ? 'femto-cube/' : ''}`;
}
const port = 9300 + Math.floor(Math.random() * 500), dir = mkdtempSync(join(tmpdir(), 'walk-r13-'));
const proc = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--no-first-run', '--disable-gpu', '--window-size=1280,900', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0; const pending = new Map(), logs = [];
async function connect() {
  for (let i = 0; i < 60; i++) { try { const t = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); const page = t.find((x) => x.type === 'page'); if (page) { ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; }); return; } } catch (e) { /* not up yet */ } await sleep(300); }
  throw new Error('chrome did not start');
}
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result && r.result.exceptionDetails) return { error: r.result.exceptionDetails.exception ? r.result.exceptionDetails.exception.description : r.result.exceptionDetails.text }; return r.result && r.result.result ? r.result.result.value : undefined; };
const until = async (expr, ms = 60000) => { const t0 = Date.now(); for (;;) { const v = await ev(expr); if (v && !v.error) return v; if (Date.now() - t0 > ms) return null; await sleep(250); } };
const results = []; let failed = 0;
const check = (name, ok, detail) => { results.push({ name, ok: !!ok, detail }); if (!ok) failed++; console.log(`${ok ? '✓' : '✗'} ${name}${detail !== undefined ? '\n    ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : ''}`); };
try {
  await connect();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } else if (d.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(d.params.type)) logs.push(d.params.type + ': ' + d.params.args.map((a) => a.value ?? a.description).join(' ')); else if (d.method === 'Runtime.exceptionThrown') logs.push('exception: ' + (d.params.exceptionDetails.exception ? d.params.exceptionDetails.exception.description : d.params.exceptionDetails.text)); };
  await send('Runtime.enable'); await send('Page.enable'); await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  const shots = opt('--shots'); if (shots) mkdirSync(shots, { recursive: true });
  const shot = async (name) => { if (!shots) return; const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 80 }); writeFileSync(join(shots, name), Buffer.from(r.result.data, 'base64')); };
  await send('Page.navigate', { url }); await until(`document.title.includes('femto-cube')`, 30000); // a loaded or idle-priority machine takes longer than a fixed pause
  check('the page opens', (await ev('document.title')).includes('femto-cube'), await ev('document.title'));
  const first = await until(`document.getElementById('out') && document.getElementById('out').innerHTML.length > 200`, 60000);
  check('the first screen has already classified the starter commits', !!first, await ev(`document.getElementById('runstat').innerText`));
  const dec = await ev(`({steps: document.querySelectorAll('#out .step').length, refused: [...document.querySelectorAll('#out .tag.def')].filter(x => x.innerText.includes('REFUSED')).length, doubts: document.querySelectorAll('#out .doubt').length})`);
  check('every decision is a step and refusals show their doubt', dec && dec.steps >= 5 && dec.doubts >= 1, dec);
  check('the headline numbers and the receipts are there', await ev(`document.querySelectorAll('.stat').length >= 6 && document.querySelector('h1').innerText.length > 5`), await ev(`[...document.querySelectorAll('.stat')].map(s => s.querySelector('.n').innerText.replace(/\\s+/g,' ') + ' | ' + s.querySelector('.lab').innerText.slice(0, 70))`));
  check('the claims stack lists every claim', (await ev(`document.querySelectorAll('#claimStack .srow').length`)) >= 13, await ev(`[...document.querySelectorAll('#claimStack .srow')].map(r => r.querySelector('.d').innerText + ' ' + r.querySelector('.tag').innerText).join(', ')`));
  check('the named-cause table has all eight classes', (await ev(`document.querySelectorAll('#causetable tbody tr').length`)) === 8);
  await shot('desktop-top.jpg');
  // your own text: type a commit, classify
  await ev(`document.getElementById('changes').value = 'speed up the cache lookup by reusing the buffer \\u241f files: M src/cache.js \\u241f body: (none) \\u241f by: human \\u241f labels: (none) \\u241f issue: (none) \\u241f diff: [src/cache.js] + reuse the buffer (+3 -2)\\nfix typo in the readme'; document.getElementById('runc').click()`);
  await sleep(1200);
  check('Classify my commits runs on text you typed', (await ev(`document.querySelectorAll('#out .step').length`)) >= 4 && (await ev(`document.getElementById('runstat').innerText`)).includes('classified your text'), await ev(`document.getElementById('runstat').innerText`));
  // the class mix: the selector exists, the as-trained setting classifies the same text (and may answer differently), the balanced setting is the default and is restored, and the sealed mode forces balanced
  const mixInfo = await ev(`({ value: document.getElementById('mix').value, hint: document.getElementById('mixhint').innerText.length })`);
  check('the class-mix setting is on the page, balanced by default, with its explanation', mixInfo && mixInfo.value === 'balanced' && mixInfo.hint > 40, mixInfo);
  const labelsOf = `[...document.querySelectorAll('#out .step')].map(x => (x.innerText.match(/(femto|vertex 7) says\\s+([a-z-]+)/i) || [])[2] || 'held').join(',')`;
  const balancedAns = await ev(labelsOf);
  await ev(`document.getElementById('mix').value = 'as-trained'; document.getElementById('mix').dispatchEvent(new Event('change')); document.getElementById('runc').click()`); await sleep(1500);
  const asTrainedAns = await ev(labelsOf), mixNow = await ev(`document.getElementById('mixhint').innerText`);
  check('as trained classifies the same text under its own class mix', (await ev(`document.querySelectorAll('#out .step').length`)) >= 4 && /As trained/.test(mixNow), { balanced: balancedAns, asTrained: asTrainedAns });
  await ev(`document.getElementById('mix').value = 'balanced'; document.getElementById('mix').dispatchEvent(new Event('change')); document.getElementById('runc').click()`); await sleep(1200);
  check('balanced restores the answers it gave before', (await ev(labelsOf)) === balancedAns);
  // the git history reader
  const log = ['@@@ A Dev <a@x.io>', 'perf: cache the compiled regex', '', 'Compile once.', '@@@', 'diff --git a/src/re.js b/src/re.js', '--- a/src/re.js', '+++ b/src/re.js', '@@ -1,3 +1,4 @@', '+const RE = /a+/g', ' function f(s) {', '-  return s.match(/a+/g)', '+  return s.match(RE)', ' }', '', '@@@ B Dev <b@x.io>', 'feat: add --verbose', '', '@@@', 'diff --git a/bin/cli.js b/bin/cli.js', '--- a/bin/cli.js', '+++ b/bin/cli.js', '@@ -1 +1,2 @@', ' x', '+if (opts.verbose) log()'].join('\\n');
  await ev(`document.getElementById('gitlog').value = ${JSON.stringify(log).replace(/\\\\n/g, '\\n')}.replace(/\\\\n/g, '\\n'); document.getElementById('gitparse').click()`);
  await sleep(1200);
  const gp = await ev(`({status: document.getElementById('runstat').innerText, recs: document.getElementById('changes').value.split('\\n').length, dshape: /dshape: a=\\d+/.test(document.getElementById('changes').value)})`);
  check('Read it and classify turns a pasted git log into records, diff shape included', gp && gp.recs === 2 && gp.dshape, gp);
  // the export path: capture what the page would download
  await ev(`window.__blobs = []; URL.createObjectURL = (b) => { window.__blobs.push(b); return 'blob:captured'; }; HTMLAnchorElement.prototype.click = function () {};`);
  check('the downloads are enabled once there is a build', await ev(`!document.getElementById('dlAll').disabled && !document.getElementById('dlRcpt').disabled`));
  await ev(`document.getElementById('dlRcpt').click()`); await sleep(500);
  const rc = await ev(`window.__blobs.length ? window.__blobs[0].text() : null`);
  let receipt = null; try { receipt = JSON.parse(rc); } catch (e) { /* none */ }
  check('The receipt downloads as json with the femto files\' hashes and every commit\'s state', receipt && receipt.what === 'femto-cube receipt' && receipt.commits.length === 2 && receipt.commits.every((c) => Array.isArray(c.X) && c.X.length === 16) && /^[0-9a-f]{64}$/.test(receipt.models.commit.sha256), receipt && { models: receipt.models, commits: receipt.commits.map((c) => ({ refused: c.refused, femto: c.femto, litShare: c.litShare, doubt: c.doubt })) });
  await ev(`document.getElementById('rcptcheck').click()`); await sleep(1200);
  check('the receipt re-runs in the page', (await ev(`document.getElementById('exportMsg').innerText`)).startsWith('✓ the receipt re-runs'), await ev(`document.getElementById('exportMsg').innerText`));
  await ev(`window.__blobs = []; document.getElementById('dlAll').click()`); await sleep(500);
  const all = await ev(`window.__blobs.length ? window.__blobs[0].text() : null`); let allj = null; try { allj = JSON.parse(all); } catch (e) { /* none */ }
  check('one file carries the build, the receipt, the changelog and the manifest', allj && allj.receipt && allj.build && typeof allj.changelog === 'string' && allj.manifest, allj && Object.keys(allj));
  // a tampered receipt does not re-run
  const bad = receipt && JSON.parse(JSON.stringify(receipt)); if (bad) { bad.commits[0].X[0] += 1; await ev(`(async () => { const f = new File([${JSON.stringify(JSON.stringify(bad))}], 'r.json', { type: 'application/json' }); const dt = new DataTransfer(); dt.items.add(f); const el = document.getElementById('rcptfile'); el.files = dt.files; el.dispatchEvent(new Event('change')); })()`); await sleep(1500);
    check('a tampered receipt is refused', (await ev(`document.getElementById('exportMsg').innerText`)).startsWith('✗'), await ev(`document.getElementById('exportMsg').innerText`)); }
  // sealed builds
  await ev(`document.getElementById('modeSealed').click(); document.getElementById('pick').value = '3'; document.getElementById('pick').onchange(); document.getElementById('run1').click()`); await sleep(1500);
  check('a sealed build runs and is compared with its truth', (await ev(`document.querySelectorAll('#out .tag.pass, #out .tag.fail').length`)) > 5, await ev(`document.getElementById('runstat').innerText`));
  await ev(`document.getElementById('runall').click()`);
  const all80 = await until(`document.getElementById('allout').innerText.includes('Matches the sealed numbers')`, 120000);
  check('Score all 80 reproduces the sealed numbers in this tab', !!all80 && (await ev(`document.getElementById('allout').innerText`)).includes('YES'), all80 ? (await ev(`document.getElementById('allout').innerText`)).replace(/\s+/g, ' ').slice(0, 400) : 'timed out');
  await ev(`document.getElementById('modeOwn').click()`);
  // the seam, live
  await ev(`document.getElementById('cubepick').click()`); await sleep(300);
  const t1 = await ev(`document.getElementById('cubetrace').innerText`);
  await ev(`(() => { const r = document.getElementById('tolrange'); r.value = '65536'; r.dispatchEvent(new Event('input')); })()`); await sleep(200);
  const t2 = await ev(`document.getElementById('cubetrace').innerText`);
  await ev(`(() => { const r = document.getElementById('tolrange'); r.value = '0'; r.dispatchEvent(new Event('input')); })()`); await sleep(200);
  const t3 = await ev(`document.getElementById('cubetrace').innerText`);
  check('the seam trace shows the state, a · X, lit and shadow, and the verdict; the tolerance slider moves the verdict', /State X/.test(t1) && /REFUSES/.test(t2) && /ANSWERS|REFUSES/.test(t3) && t2 !== t3, { top: t1.replace(/\s+/g, ' ').slice(0, 200), atMax: /REFUSES/.test(t2), atZero: /ANSWERS|REFUSES/.exec(t3)[0] });
  // every expander opens, every table has rows
  const exp = await ev(`(() => { const ds = [...document.querySelectorAll('details.honest')]; ds.forEach(d => d.open = true); return { n: ds.length, tables: [...document.querySelectorAll('table')].length, empty: [...document.querySelectorAll('.tw')].filter(t => !t.innerHTML.trim()).map(t => t.id) }; })()`);
  check('every expander opens and no table is empty', exp && exp.n >= 10 && exp.empty.length === 0, exp);
  const credits = await ev(`({ k: document.body.innerText.split('Powered by the Konomi architecture, created by Thomas Frumkin.').length - 1, g: document.body.innerText.split('DSI (Distributed Synthetic Intelligence) and GEP by Gary W. Floyd, Lumiea Systems Research Division — ThunderStruck Service LLC.').length - 1, footer: /Konomi architecture, created by Thomas Frumkin/.test(document.querySelector('footer').innerText) && /Gary W\\. Floyd/.test(document.querySelector('footer').innerText) })`);
  check('both credits, verbatim, in the footer and in the blueprint', credits && credits.k >= 2 && credits.g >= 2 && credits.footer, credits);
  await shot('desktop-full.jpg');
  // mobile
  await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 800, deviceScaleFactor: 2, mobile: true }); await sleep(600);
  const mob = await ev(`({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth })`);
  check('at 375 px wide nothing spills sideways', mob && mob.sw <= mob.cw + 1, mob); await shot('mobile-top.jpg');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  // vertex 7 (live page only)
  if (flag('--v7')) {
    await ev(`document.getElementById('v7load').click()`);
    const started = await until(`document.getElementById('v7stat').innerText.startsWith('loading vertex 7')`, 5000);
    check('pressing “Load vertex 7” says at once that it is loading', !!started, await ev(`document.getElementById('v7stat').innerText`));
    const ready = await until(`document.getElementById('v7stat').innerText.startsWith('Vertex 7 is loaded')`, 1500000); // 358 MB: minutes on a slow line, and a headless browser on a busy laptop is slow
    check('vertex 7 loads in the browser and says so', !!ready, await ev(`document.getElementById('v7stat').innerText`));
    if (ready) {
      await ev(`document.getElementById('runc').click()`);
      const ans = await until(`[...document.querySelectorAll('#out .step')].some(x => /vertex 7\\s+says/i.test(x.innerText)) && document.getElementById('runstat').innerText.startsWith('classified your text')`, 900000);
      check('vertex 7 answers the commits the femto refused', !!ans, await ev(`document.getElementById('runstat').innerText`));
    }
  }
  await sleep(300);
  const bad2 = logs.filter((l) => !/favicon/i.test(l));
  check('the console has no errors', bad2.length === 0, bad2.slice(0, 5));
} catch (e) { check('the walk completed', false, String(e && e.stack ? e.stack : e)); } finally {
  try { ws && ws.close(); } catch (e) { /* closing */ }
  proc.kill(); await sleep(800); spawnSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
  try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 400 }); } catch (e) { /* the profile is thrown away */ }
  if (server) server.close();
}
console.log(`\n${failed ? 'WALK FAILED' : 'WALK CLEAN'} — ${results.filter((r) => r.ok).length} of ${results.length} checks`);
if (opt('--out')) writeFileSync(opt('--out'), JSON.stringify({ url, at: new Date().toISOString(), results, logs }, null, 1));
process.exit(failed ? 1 : 0);
