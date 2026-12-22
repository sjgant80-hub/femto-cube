// cli.test.mjs — the headless runner (scripts/cli.mjs) builds from records and a package file with the shipped femtos, end to end, and records the user's corrections.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const CLI = new URL('../scripts/cli.mjs', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fc-cli-'));
fs.writeFileSync(path.join(dir, 'records.txt'), ['add a --dry-run flag that prints the new names', 'keep going when a photo has no EXIF date', 'explain the date format options in the README'].join('\n'));
fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'photo-rename', version: '1.2.0', bin: { 'photo-rename': 'bin/cli.js' } }));
const log = '@@@ Ada <ada@example.com>\nfeat: add a --dry-run flag\n\n@@@\ndiff --git a/bin/cli.js b/bin/cli.js\n--- a/bin/cli.js\n+++ b/bin/cli.js\n@@ -1 +1,2 @@\n+program.option("--dry-run")\n@@@ Ada <ada@example.com>\nfix: keep going when a photo has no EXIF date\n\n@@@\n';
fs.writeFileSync(path.join(dir, 'git.log'), log);
const run = (args) => execFileSync(process.execPath, [CLI, ...args], { encoding: 'utf8' });
test('records + package file → build.json and CHANGELOG.md, every decision recorded', () => {
  const out = path.join(dir, 'a'); const said = run(['--records', path.join(dir, 'records.txt'), '--brief', 'A Node.js command line tool that renames photos.', '--config', path.join(dir, 'package.json'), '--out', out, '--use-validator']);
  const b = JSON.parse(fs.readFileSync(path.join(out, 'build.json'), 'utf8'));
  assert.equal(b.changes.length, 3); assert.equal(b.decisions.length, 5); assert.ok(fs.readFileSync(path.join(out, 'CHANGELOG.md'), 'utf8').startsWith('# Changelog'));
  assert.ok(/3 commits read/.test(said)); assert.equal(typeof b.coordinator.k, 'number');
});
test('a git log is read like the page reads it, and scored against its own prefixes', () => {
  const out = path.join(dir, 'b'); run(['--log', path.join(dir, 'git.log'), '--brief', 'A Node.js command line tool.', '--config', path.join(dir, 'package.json'), '--out', out]);
  const b = JSON.parse(fs.readFileSync(path.join(out, 'build.json'), 'utf8'));
  assert.equal(b.changes.length, 2); assert.ok(!/^feat:/.test(b.changes[0])); assert.equal(b.againstYourPrefixes.of, 2);
});
test('without --config the package file reads as bad-json, the release is on hold, and it says so', () => {
  // one commit the shipped femto answers (round 11: the release waits for every commit's type, and a refused commit waits for vertex 7, which the headless run does not load)
  fs.writeFileSync(path.join(dir, 'records-held.txt'), 'docs: update the install section of the README');
  const said = run(['--records', path.join(dir, 'records-held.txt'), '--out', path.join(dir, 'c')]);
  assert.ok(/no --config given/.test(said)); const b = JSON.parse(fs.readFileSync(path.join(dir, 'c', 'build.json'), 'utf8')); assert.equal(b.release.bump, 'hold'); assert.equal(b.manifest.defect, 'bad-json');
});
test('round 11: the run writes a receipt, --verify re-runs it, and a tampered one is refused', () => {
  const out = path.join(dir, 'r'); const said = run(['--records', path.join(dir, 'records.txt'), '--brief', 'A Node.js command line tool that renames photos.', '--config', path.join(dir, 'package.json'), '--out', out]);
  const rc = JSON.parse(fs.readFileSync(path.join(out, 'receipt.json'), 'utf8'));
  assert.equal(rc.what, 'femto-cube receipt'); assert.equal(rc.commits.length, 3); assert.ok(rc.commits.every((c) => Array.isArray(c.X) && c.X.length === 16 && typeof c.refused === 'boolean'));
  assert.ok(/refused by the femto's own seam/.test(said));
  const b = JSON.parse(fs.readFileSync(path.join(out, 'build.json'), 'utf8')); assert.ok(b.decisions.slice(0, 3).every((d) => typeof d.doubt === 'number'));
  assert.ok(/✓ the receipt re-runs: 3 of 3/.test(run(['--verify', path.join(out, 'receipt.json')])));
  rc.commits[1].X[3] += 1; fs.writeFileSync(path.join(dir, 'bad.json'), JSON.stringify(rc));
  assert.throws(() => run(['--verify', path.join(dir, 'bad.json')]));
});
