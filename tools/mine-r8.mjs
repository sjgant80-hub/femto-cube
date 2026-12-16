// mine-r8.mjs — ROUND 8: mines RICH commit records (subject + changed paths + body + author kind) from blobless bare clones.
// usage: node tools/mine-r8.mjs <out.jsonl> <dir>...   (each dir holds *.git). Label = the Conventional-Commit type of the subject, as in tools/mine-commits.mjs.
// The record packs the OBSERVATIONS of one commit into one human-readable line:  subject ␟ files: ... ␟ body: ... ␟ by: bot|human
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const MAP = { feat: 'feat', feature: 'feat', fix: 'fix', bugfix: 'fix', hotfix: 'fix', docs: 'docs', doc: 'docs', refactor: 'refactor', test: 'test', tests: 'test', chore: 'chore', style: 'chore', deps: 'chore', release: 'chore', revert: 'chore', wip: 'chore', types: 'chore', workflow: 'ci-build', ci: 'ci-build', build: 'ci-build', perf: 'perf' };
const re = /^(\w+)(?:\(([^)]*)\))?(!)?:\s+(.+)$/;
const BOT = /\[bot\]|dependabot|renovate|github-actions|pre-commit-ci|semantic-release|release-please|bot@|-bot\b|\bbot-/i;
export const SEP = ' \u241f ';
const STATUS = { A: 'A', M: 'M', D: 'D', R: 'R', C: 'A', T: 'M' };
function parse(raw) {
  const out = [];
  for (const chunk of raw.split('\x01')) {
    if (!chunk.trim()) continue;
    const [head, ...rest] = chunk.split('\x03');
    const [an, ae, subj, body] = head.split('\x02');
    const files = (rest.join('\x03') || '').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const p = l.split('\t'); const st = STATUS[p[0][0]] || 'M'; return st + ' ' + (p[p.length - 1] || ''); });
    out.push({ an, ae, subj: (subj || '').trim(), body: (body || '').trim(), files });
  }
  return out;
}
// a squash-merge body often repeats the inner commits' own Conventional-Commit prefixes ("* fix(x): ..."): that IS the label, so every such prefix is removed from the body
const PREFIX = /\b(feat|feature|fix|bugfix|hotfix|docs?|refactor|tests?|chore|ci|build|perf|style|revert|types|deps|release|workflow|wip)(\([^)]*\))?!?:\s*/gi;
const cleanBody = (b) => b.replace(PREFIX, '').split('\n').filter((l) => !/^(co-authored-by|signed-off-by|fixes|closes|resolves|refs?|see|cc|reviewed-by|change-id)\b/i.test(l.trim()) && !/^https?:\/\//i.test(l.trim())).join(' ').replace(/\s+/g, ' ').trim().slice(0, 160);
export function record(c, subject) {
  const files = c.files.slice(0, 12).join(', ') + (c.files.length > 12 ? ` (+${c.files.length - 12} more)` : '');
  const body = cleanBody(c.body);
  return subject + SEP + 'files: ' + (files || '(none)') + SEP + 'body: ' + (body || '(none)') + SEP + 'by: ' + (BOT.test(c.an + ' ' + c.ae) ? 'bot' : 'human');
}
const [outFile, ...dirs] = process.argv.slice(2);
if (outFile) {
  const out = [], stat = {};
  for (const d of dirs) for (const r of fs.readdirSync(d).filter((x) => x.endsWith('.git'))) {
    const raw = execFileSync('git', ['-C', `${d}/${r}`, 'log', '--no-merges', '--no-renames', '--name-status', '--format=%x01%an%x02%ae%x02%s%x02%b%x03', '-n', '60000'], { maxBuffer: 1 << 30, encoding: 'utf8' });
    let n = 0;
    for (const c of parse(raw)) {
      const m = re.exec(c.subj); if (!m) continue;
      const t = MAP[m[1].toLowerCase()]; if (!t) continue;
      const body = m[4].replace(/\s*\(#\d+\)\s*$/, '').trim();
      if (body.length < 8 || body.length > 160 || body.split(' ').length < 3) continue;
      out.push({ repo: r.replace('.git', '').replace('_', '/'), type: t, subject: body, text: record(c, body) }); n++;
    }
    stat[r] = n;
  }
  fs.writeFileSync(outFile, out.map((o) => JSON.stringify(o)).join('\n'));
  const c = {}; for (const o of out) c[o.type] = (c[o.type] || 0) + 1;
  console.log(stat, c, out.length);
}
