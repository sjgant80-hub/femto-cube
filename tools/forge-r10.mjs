// forge-r10.mjs — ROUND 10: what the FORGE knows about each mined commit, for hundreds of repositories. Round 9 walked every merged pull request of 49 repositories; that does not
// scale to hundreds, so this asks GitHub for each mined commit's associated pull request directly (GraphQL, 100 commits a query, the first associated pull request). THE SAME RULE AS ROUND 9: a pull request counts only
// when its MERGE COMMIT is this commit (a squash or merge landing; a rebase landing has no match and the record says "(none)"), and the same LABEL-LEAK rule (tools/forge-r9.mjs
// keepLabel: a label that IS a Conventional-Commit type token is removed) and issue-title cleaning. Writes data/raw/r10/forge/<owner>_<repo>.json = { sha: { labels, issues } }.
// usage: node tools/forge-r10.mjs [shard nShards]   (every repository whose rows are mined and whose forge file is missing; re-run to resume; shards split the repositories)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
// round 9's label-leak rule and issue cleaning, copied byte for byte from tools/forge-r9.mjs (importing that file would run its own walk on this command line)
const TYPES = new Set(['feat', 'feats', 'feature', 'features', 'fix', 'fixes', 'bugfix', 'hotfix', 'docs', 'doc', 'refactor', 'refactors', 'test', 'tests', 'chore', 'chores', 'ci', 'build', 'builds', 'perf', 'style', 'styles', 'revert', 'types', 'deps', 'release', 'workflow', 'wip']);
const PREFIX = /\b(feat|feature|fix|bugfix|hotfix|docs?|refactor|tests?|chore|ci|build|perf|style|revert|types|deps|release|workflow|wip)(\([^)]*\))?!?:\s*/gi;
export const keepLabel = (name) => { const s = String(name).toLowerCase(); const tail = s.includes(':') ? s.slice(s.lastIndexOf(':') + 1) : s.includes('/') ? s.slice(s.lastIndexOf('/') + 1) : s; return !TYPES.has(tail.replace(/[^a-z]/g, '')) && !TYPES.has(s.replace(/[^a-z]/g, '')); };
export const cleanIssue = (t) => String(t).replace(PREFIX, '').replace(/\s+/g, ' ').trim().slice(0, 100);
const sleep = (ms) => execFileSync(process.execPath, ['-e', `setTimeout(()=>{},${ms})`]);
fs.mkdirSync('data/raw/r10/forge', { recursive: true });
const q = (o, n, shas) => `query{ rateLimit{cost remaining resetAt} repository(owner:${JSON.stringify(o)},name:${JSON.stringify(n)}){ ${shas.map((s, i) => `c${i}: object(oid:"${s}"){ ... on Commit{ associatedPullRequests(first:1){ nodes{ mergeCommit{oid} labels(first:12){nodes{name}} closingIssuesReferences(first:2){nodes{title}} } } } }`).join(' ')} } }`;
for (;;) {
  const [SH, NS] = [+(process.argv[2] || 0), +(process.argv[3] || 1)];
  const todo = fs.readdirSync('data/raw/r10/rows').filter((f, i) => f.endsWith('.jsonl') && !fs.existsSync('data/raw/r10/forge/' + f.replace('.jsonl', '.json')) && [...f].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % NS === SH);
  if (!todo.length) { if (fs.existsSync('data/raw/r10/MINED')) break; sleep(60000); continue; }
  for (const f of todo) {
    const rows = fs.readFileSync('data/raw/r10/rows/' + f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
    if (!rows.length) { fs.writeFileSync('data/raw/r10/forge/' + f.replace('.jsonl', '.json'), '{}'); continue; }
    const [o, n] = rows[0].repo.split('/'), map = {}; let rl = null, bad = 0;
    const ask = (shas, tries) => { // one GraphQL query; null after `tries` failures (a 502 is the forge timing out on a heavy repository: the caller splits the batch)
      for (let t = 0; t < tries; t++) {
        try { return JSON.parse(execFileSync('gh', ['api', 'graphql', '-f', 'query=' + q(o, n, shas)], { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'pipe'] })); }
        catch (e) { const s = String(e.stderr || e.message); if (/rate limit/i.test(s)) { console.error('rate limited, waiting'); sleep(120000); t--; } else sleep(4000 * (t + 1)); }
      }
      return null;
    };
    const batch = (shas, size) => {
      const j = ask(shas, size >= 100 ? 4 : 3);
      if (!j || !j.data || !j.data.repository) { if (shas.length > 12) { const h = Math.ceil(shas.length / 4); for (let k = 0; k < shas.length; k += h) batch(shas.slice(k, k + h), h); } else { bad += shas.length; failed.push(...shas); } return; }
      rl = j.data.rateLimit;
      shas.forEach((s, k) => { const c = j.data.repository['c' + k]; const pr = c && c.associatedPullRequests && c.associatedPullRequests.nodes.find((p) => p.mergeCommit && p.mergeCommit.oid === s); if (pr) map[s] = { labels: pr.labels.nodes.map((l) => l.name).filter(keepLabel), issues: pr.closingIssuesReferences.nodes.map((x) => cleanIssue(x.title)).filter(Boolean) }; });
      if (rl && rl.remaining < 60) { const w = Math.max(10000, new Date(rl.resetAt) - Date.now() + 5000); console.error('rate low, sleeping', Math.round(w / 1000)); sleep(w); }
    };
    const failed = [];
    for (let i = 0; i < rows.length; i += 100) batch(rows.slice(i, i + 100).map((x) => x.sha), 100);
    if (failed.length) map._failed = failed; // commits the forge could not be asked about: their records say "(none)", and the count is reported
    fs.writeFileSync('data/raw/r10/forge/' + f.replace('.jsonl', '.json'), JSON.stringify(map));
    console.log(rows[0].repo, 'rows', rows.length, 'with PR', Object.keys(map).filter((k) => k !== '_failed').length, 'unasked', bad, 'rate left', rl && rl.remaining, 'cost', rl && rl.cost);
  }
}
console.log('FORGE DONE');
