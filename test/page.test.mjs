// page.test.mjs — the live page IS the gated kernels: the committed index.html must be exactly what make-page.mjs builds, must parse,
// must carry no network API, and must — executed headless — reproduce the sealed numbers from the shipped femto files.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { build } from '../scripts/make-page.mjs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);

test('fixpoint: index.html is exactly what make-page builds', () => { assert.equal(build(), html); });
test('every script block parses; no placeholder is left', () => {
  assert.equal(scripts.length, 3);
  for (const s of scripts) new vm.Script(s);
  assert.ok(!/\/\*__[A-Z]+__\*\//.test(html));
});
test('no network API and no external load in the page code (the data block is data: a test brief may say "fetch")', () => {
  const code = html.replace(scripts[0], '');
  assert.ok(!/\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts)\b|\bimport\s*\(/.test(code));
  assert.ok(!/<script[^>]+\bsrc=|<link[^>]+\bhref=|\bsrc=["']?https?:/.test(code));
});
test('no secret-shaped strings', () => { assert.ok(!/(BEGIN [A-Z ]*PRIVATE KEY|api[_-]?key\s*[:=]|sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,})/i.test(html)); });
test('every id the script uses exists in the page; every label points at a control', () => {
  const app = fs.readFileSync(new URL('../page/app.js', import.meta.url), 'utf8');
  const used = new Set([...app.matchAll(/\$\('([\w-]+)'\)/g)].map((m) => m[1]));
  for (const id of used) assert.ok(html.includes(`id="${id}"`), 'missing #' + id);
  for (const m of html.matchAll(/<label for="([\w-]+)"/g)) assert.ok(html.includes(`id="${m[1]}"`), 'label for #' + m[1]);
});
test('headless: the page code reproduces the sealed numbers', () => {
  const window = {}; const ctx = vm.createContext({ window, atob: (s) => Buffer.from(s, 'base64').toString('binary'), console });
  vm.runInContext(scripts[0], ctx); vm.runInContext(scripts[1], ctx);
  const D = window.FC_DATA, M = window.FC_M;
  const bytesOf = vm.runInContext('(s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))', ctx);
  const models = Object.fromEntries(['commit', 'scaffold', 'config'].map((l) => [l, M.femto.unpack(bytesOf(D.femtos[l]))]));
  let correct = 0, total = 0, strict = 0;
  for (const b of D.sheet) {
    const r = M.build.runBuild(b.task, models, D.taus), s = M.build.score(r.answers, b.truth);
    correct += s.correct; total += s.total;
    if (r.complete && JSON.stringify(r.artifacts) === JSON.stringify(M.build.expectedArtifacts(b.truth))) strict++;
  }
  assert.equal(total, 400);
  assert.equal(correct, D.result.metrics.swarm.correct);
  assert.equal(strict, D.result.metrics.swarm.strict);
  assert.equal(D.sheet.length, 80);
  assert.ok(M.router.topology().ok);
});
test('the house standard ship gate passes: crystal hero, receipts with sources, a stack, a glass, honest expanders, both credits, no price', async () => {
  const { check } = await import('../vendor/house/standard.mjs');
  const r = check(html);
  assert.ok(r.pass, JSON.stringify(r.rules.filter((x) => !x.pass)));
  assert.ok(html.includes('Powered by the Konomi architecture, created by Thomas Frumkin.'));
  assert.ok(html.includes('DSI (Distributed Synthetic Intelligence) and GEP by Gary W. Floyd, Lumiea Systems Research Division — ThunderStruck Service LLC.'));
});
