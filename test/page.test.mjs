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
  assert.equal(scripts.length, 4); // data, kernels, vertex 7's loader, the page
  for (const s of scripts) new vm.Script(s);
  assert.ok(!/\/\*__[A-Z]+__\*\//.test(html));
});
test('no network API and no external load in the page code (the data block is data: a test brief may say "fetch"; vertex 7\'s loader is checked on its own below)', () => {
  const code = html.replace(scripts[0], '').replace(scripts[2], '');
  assert.ok(!/\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts)\b|\bimport\s*\(/.test(code));
  assert.ok(!/<script[^>]+\bsrc=|<link[^>]+\bhref=|\bsrc=["']?https?:/.test(code));
});
test('vertex 7\'s loader is the one network script, and it only fetches from this site', () => {
  const v7 = scripts[2];
  assert.ok(v7.includes('window.FC_V7'));
  assert.ok(!/https?:\/\//.test(v7)); // no absolute address: everything is relative to the page, under ../femto-cube-vertex7/
  assert.ok(/new URL\('\.\.\/femto-cube-vertex7\/', location\.href\)/.test(v7));
  assert.ok(!/\b(XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts|postMessage)\b/.test(v7)); // it downloads; it sends nothing
  assert.ok(!/method\s*:/.test(v7)); // only GETs
});
// a secret is a VALUE: a key name followed by a quoted key-shaped literal. The sealed sheet carries public commit diffs that name variables such as OPENAI_API_KEY (round 10).
test('no secret-shaped strings', () => { assert.ok(!/(BEGIN [A-Z ]*PRIVATE KEY|api[_-]?key\s*[:=]\s*['"`][A-Za-z0-9_\-]{16,}|sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,})/i.test(html)); });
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
  // the open cube: the femto's own refusals go to vertex 7 (its recorded answers), the scaffold coordinator's recorded routes too: the sealed open count, its calls and its refusals
  let oc = 0, calls = 0, refusals = 0;
  for (const b of D.sheet) {
    const hand = { commit: b.ids.commit.map((id, i) => { const o = M.build.classify('commit', models.commit, b.task.changes[i]); const go = M.gate.judge('commit', b.task.changes[i], o, D.taus.commit).verdict !== 'ACCEPT'; if (o === null) refusals++; return go ? D.v7ans.commit[id] : undefined; }) };
    const so = M.build.classify('scaffold', models.scaffold, b.task.brief);
    if (M.gate.judge('scaffold', b.task.brief, so, D.taus.scaffold).verdict !== 'ACCEPT' || D.routes.scaffold[b.ids.scaffold].route) hand.scaffold = D.v7ans.scaffold[b.ids.scaffold];
    const r = M.build.runBuild(b.task, models, D.taus, hand);
    oc += M.build.score(r.answers, b.truth).correct; calls += r.steps.filter((x) => x.by === 'vertex7').length;
  }
  assert.equal(oc, D.r13.arms['DIST-open'].correct);
  assert.equal(calls, D.r13.arms['DIST-open'].calls);
  assert.equal(refusals, D.r13.arms['DIST-open'].refusals);
  // the page's femto answers null exactly when its seam fires, and the receipt's statistic is the kernel's
  const S8 = M.sedenion; let seen = 0;
  for (const b of D.sheet) for (const c of b.task.changes) { const o = S8.inspect8(models.commit, c), p = M.femto.predict(models.commit, [], c); assert.equal(p === null, o.abstain); if (o.abstain) seen++; }
  assert.equal(seen, refusals);
  assert.equal(D.r13.verdicts.length, 8); assert.equal(D.offsets.dist.length, 8); assert.equal(D.offsets.v7.length, 8);
  // the page's unpack decodes the commit femto's LIGHT stream (the coded flag) and the doubt head: the kernel in the page equals the sealed femto file
  assert.equal(models.commit.coded, 1); assert.ok(models.commit.doubt && models.commit.doubt.w.length === 9);
  for (const c of D.sheet[0].task.changes) { const o = S8.inspect8(models.commit, c); assert.ok(Number.isFinite(o.doubt) && o.feats.length === 9); }
});
test('the house standard ship gate passes: crystal hero, receipts with sources, a stack, a glass, honest expanders, both credits, no price', async () => {
  const { check } = await import('../vendor/house/standard.mjs');
  const r = check(html);
  assert.ok(r.pass, JSON.stringify(r.rules.filter((x) => !x.pass)));
  assert.ok(html.includes('Powered by the Konomi architecture, created by Thomas Frumkin.'));
  assert.ok(html.includes('DSI (Distributed Synthetic Intelligence) and GEP by Gary W. Floyd, Lumiea Systems Research Division — ThunderStruck Service LLC.'));
});
