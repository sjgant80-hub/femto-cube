// page-text-r13.mjs — the live page's complete visible text with every expander open: what a cold reader (a buyer persona) is handed. Real headless CHROME on a throwaway profile, closed when done; never Edge.
// usage: node tools/page-text-r13.mjs <url> <out.txt>
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const [url, out] = process.argv.slice(2), CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const port = 9800 + Math.floor(Math.random() * 150), dir = mkdtempSync(join(tmpdir(), 'pagetext-')), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const proc = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--no-first-run', '--disable-gpu', '--window-size=1280,900', 'about:blank'], { stdio: 'ignore' });
let ws, id = 0; const pending = new Map();
try {
  for (let i = 0; i < 60; i++) { try { const t = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); const p = t.find((x) => x.type === 'page'); if (p) { ws = new WebSocket(p.webSocketDebuggerUrl); await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; }); break; } } catch { /* not up yet */ } await sleep(500); }
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
  const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result.result.value;
  await send('Page.enable'); await send('Runtime.enable'); await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url }); await sleep(2500);
  for (let i = 0; i < 120; i++) { if (await ev(`!!(document.getElementById('out') && document.getElementById('out').innerHTML.length > 200)`)) break; await sleep(500); }
  await ev(`document.querySelectorAll('details').forEach((d) => { d.open = true; })`); await sleep(1200);
  const text = await ev(`document.body.innerText`);
  writeFileSync(out, text.replace(/\n{3,}/g, '\n\n'));
  console.log(out, text.split(/\s+/).length, 'words');
} finally { try { ws && ws.close(); } catch { /* closed */ } proc.kill(); await sleep(800); try { rmSync(dir, { recursive: true, force: true }); } catch { /* profile in use */ } }
process.exit(0);
