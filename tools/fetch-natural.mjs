// fetch-natural.mjs — ROUND 3: a NATURAL pool of real project descriptions (public data only): PyPI summaries, npm descriptions, GitHub repo descriptions.
// Each item carries the ecosystem it came from (so the teacher's soft label can be restricted to classes that ecosystem can have) and, where the
// source itself says so (PyPI classifiers, npm bin/keywords, GitHub topic), a WEAK label — used ONLY to build a held-out natural validation set, never as a training label.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const out = []; const seen = new Set();
const add = (text, src, allow, weak) => {
  text = (text || '').replace(/\s+/g, ' ').trim();
  if (text.length < 24 || text.length > 260 || /^https?:\/\//i.test(text)) return;
  if ((text.match(/[\x20-\x7e]/g) || []).length / text.length < 0.97) return; // plain English only
  const k = text.toLowerCase(); if (seen.has(k)) return; seen.add(k);
  out.push({ text, src, allow, weak: weak || null });
};
const PY = ['python-cli', 'python-lib', 'python-api'], ND = ['node-cli', 'node-lib', 'node-api'];
async function pool(list, n, fn) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < list.length) { const x = list[i++]; try { await fn(x); } catch (e) {} } })); }

// ---- PyPI ----
const top = await (await fetch('https://hugovk.github.io/top-pypi-packages/top-pypi-packages.min.json', { redirect: 'follow' })).json();
const names = (top.rows || top).map((r) => r.project || r.name).slice(0, 4000);
await pool(names, 12, async (n) => {
  const j = await (await fetch(`https://pypi.org/pypi/${encodeURIComponent(n)}/json`)).json(); const cl = j.info.classifiers || [];
  const api = cl.some((c) => /^Framework :: (Django|Flask|FastAPI|aiohttp|Tornado|Pyramid|Sanic|Starlette|Falcon|Bottle)/.test(c));
  const cli = cl.some((c) => c === 'Environment :: Console');
  add(j.info.summary, 'pypi', PY, api ? 'python-api' : cli ? 'python-cli' : 'python-lib');
});
console.log('after pypi', out.length); fs.writeFileSync('data/raw/r3/natural.json', JSON.stringify(out));
// ---- npm ----
const kws = ['cli', 'command-line', 'parser', 'utility', 'express', 'fastify', 'koa', 'rest-api', 'server', 'middleware', 'sdk', 'client', 'validation', 'logger', 'date', 'string', 'array', 'promise', 'stream', 'crypto', 'markdown', 'yaml', 'csv', 'xml', 'image', 'database', 'orm', 'queue', 'cache', 'testing', 'mock', 'lint', 'build-tool', 'generator', 'scaffold', 'template', 'router', 'auth', 'oauth', 'jwt', 'websocket', 'graphql', 'proxy', 'cors', 'terminal', 'colors', 'prompt', 'spinner', 'git', 'docker'];
const nn = new Set();
for (const q of kws) for (const from of [0, 250]) { await new Promise((r) => setTimeout(r, 700)); try { const j = await (await fetch(`https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent('keywords:' + q)}&size=250&from=${from}&popularity=1.0`)).json(); for (const o of j.objects) nn.add(o.package.name); } catch (e) {} }
await pool([...nn].slice(0, 5000), 12, async (n) => {
  const j = await (await fetch(`https://registry.npmjs.org/${n.replace('/', '%2F')}/latest`)).json(); const kw = (j.keywords || []).map((x) => String(x).toLowerCase());
  const api = kw.some((k) => ['express', 'fastify', 'koa', 'hapi', 'nestjs', 'restify', 'rest-api', 'api-server', 'http-server'].includes(k));
  add(j.description, 'npm', ND, j.bin ? 'node-cli' : api ? 'node-api' : 'node-lib');
});
console.log('after npm', out.length); fs.writeFileSync('data/raw/r3/natural.json', JSON.stringify(out));
// ---- GitHub topics (authenticated gh; search is rate-limited, so go slowly) ----
const GH = [
  ['topic:fastapi', 'python-api', PY], ['topic:flask-api', 'python-api', PY], ['topic:django-rest-framework', 'python-api', PY], ['topic:python-api topic:rest', 'python-api', PY],
  ['topic:expressjs', 'node-api', ND], ['topic:nodejs topic:rest-api', 'node-api', ND], ['topic:fastify', 'node-api', ND], ['topic:nestjs', 'node-api', ND],
  ['topic:cli language:python', 'python-cli', PY], ['topic:command-line-tool language:python', 'python-cli', PY], ['topic:cli language:javascript', 'node-cli', ND], ['topic:cli language:typescript', 'node-cli', ND],
  ['topic:library language:python', 'python-lib', PY], ['topic:library language:typescript', 'node-lib', ND], ['topic:npm-package language:javascript', 'node-lib', ND],
  ['topic:react-app', 'react-spa', ['react-spa', 'static-site']], ['topic:create-react-app', 'react-spa', ['react-spa', 'static-site']], ['topic:react-spa', 'react-spa', ['react-spa', 'static-site']], ['topic:vite topic:react', 'react-spa', ['react-spa', 'static-site']], ['topic:react topic:frontend', 'react-spa', ['react-spa', 'static-site']],
  ['topic:portfolio-website', 'static-site', ['static-site', 'react-spa']], ['topic:personal-website', 'static-site', ['static-site', 'react-spa']], ['topic:landing-page', 'static-site', ['static-site', 'react-spa']], ['topic:jekyll-site', 'static-site', ['static-site', 'react-spa']], ['topic:hugo-site', 'static-site', ['static-site', 'react-spa']], ['topic:github-pages topic:website', 'static-site', ['static-site', 'react-spa']], ['topic:documentation-site', 'static-site', ['static-site', 'react-spa']],
];
for (const [q, weak, allow] of GH) for (const page of [1, 2, 3]) {
  try {
    const raw = execFileSync('gh', ['api', '-X', 'GET', 'search/repositories', '-f', `q=${q} fork:false`, '-f', 'per_page=100', '-f', `page=${page}`, '-f', 'sort=stars'], { encoding: 'utf8', maxBuffer: 1 << 26 });
    for (const r of JSON.parse(raw).items || []) add(r.description, 'github', allow, weak);
  } catch (e) { console.error('gh', q, page, String(e.message).slice(0, 80)); }
  console.log('gh', q, page, out.length);
  await new Promise((r) => setTimeout(r, 2500));
}
console.log('after github', out.length);
fs.writeFileSync('data/raw/r3/natural.json', JSON.stringify(out));
const c = {}; for (const o of out) c[o.src + ':' + o.weak] = (c[o.src + ':' + o.weak] || 0) + 1; console.log(c);
