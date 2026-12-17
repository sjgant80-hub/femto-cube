// forge-r9.mjs — ROUND 9: what the FORGE knows about a commit that git does not: the labels of the pull request that landed it and the titles of the issues it closes.
// One GitHub GraphQL walk per repository over its merged pull requests (100 a page), keyed by the PR's merge commit (a squash or merge landing; a rebase landing has no match
// and the record says "(none)"). Writes data/raw/r9/forge/<owner>_<repo>.json = { <merge sha>: { labels: [..], issues: [..] } }. Public data only, read with the gh CLI.
// LABEL-LEAK RULE (fixed before the seal): a label whose name, after dropping a namespace ("type:", "kind/", "pr: " ...) and every non-letter, IS a Conventional-Commit type
// token (feat, fix, docs, chore, ci, build, perf, refactor, test, style, ...) is removed — some repositories have a bot copy the title's prefix into a label, and that prefix is the
// answer. Every other label (bug, documentation, enhancement, dependencies, ...) is kept: it is the forge's own vocabulary, whoever applied it. Issue titles lose CC prefixes too.
// usage: node tools/forge-r9.mjs owner/repo ...
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const TYPES = new Set(['feat', 'feats', 'feature', 'features', 'fix', 'fixes', 'bugfix', 'hotfix', 'docs', 'doc', 'refactor', 'refactors', 'test', 'tests', 'chore', 'chores', 'ci', 'build', 'builds', 'perf', 'style', 'styles', 'revert', 'types', 'deps', 'release', 'workflow', 'wip']);
const PREFIX = /\b(feat|feature|fix|bugfix|hotfix|docs?|refactor|tests?|chore|ci|build|perf|style|revert|types|deps|release|workflow|wip)(\([^)]*\))?!?:\s*/gi;
export const keepLabel = (name) => { const s = String(name).toLowerCase(); const tail = s.includes(':') ? s.slice(s.lastIndexOf(':') + 1) : s.includes('/') ? s.slice(s.lastIndexOf('/') + 1) : s; return !TYPES.has(tail.replace(/[^a-z]/g, '')) && !TYPES.has(s.replace(/[^a-z]/g, '')); };
export const cleanIssue = (t) => String(t).replace(PREFIX, '').replace(/\s+/g, ' ').trim().slice(0, 100);
const Q = `query($o:String!,$n:String!,$c:String){ rateLimit{remaining resetAt} repository(owner:$o,name:$n){ pullRequests(states:MERGED,first:100,after:$c,orderBy:{field:CREATED_AT,direction:DESC}){ pageInfo{hasNextPage endCursor} nodes{ mergeCommit{oid} labels(first:12){nodes{name}} closingIssuesReferences(first:2){nodes{title}} } } } }`;
const MAXPAGES = +(process.env.R9_FORGE_PAGES || 120);
fs.mkdirSync('data/raw/r9/forge', { recursive: true });
for (const full of process.argv.slice(2)) {
  const [o, n] = full.split('/'), file = `data/raw/r9/forge/${o}_${n}.json`;
  if (fs.existsSync(file)) { console.log('have', full); continue; }
  const map = {}; let cursor = null, pages = 0, rl = null;
  for (; pages < MAXPAGES; pages++) {
    let j = null;
    for (let tries = 0; tries < 4 && !j; tries++) {
      try { j = JSON.parse(execFileSync('gh', ['api', 'graphql', '-f', 'query=' + Q, '-F', 'o=' + o, '-F', 'n=' + n, ...(cursor ? ['-F', 'c=' + cursor] : [])], { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'pipe'] })); }
      catch (e) { console.error('retry', full, pages, String(e.stderr || e.message).slice(0, 160)); execFileSync(process.execPath, ['-e', 'setTimeout(()=>{},' + (5000 * (tries + 1)) + ')']); }
    }
    if (!j || !j.data || !j.data.repository) break;
    rl = j.data.rateLimit;
    const pr = j.data.repository.pullRequests;
    for (const x of pr.nodes) if (x.mergeCommit) map[x.mergeCommit.oid] = { labels: x.labels.nodes.map((l) => l.name).filter(keepLabel), issues: x.closingIssuesReferences.nodes.map((i) => cleanIssue(i.title)).filter(Boolean) };
    if (!pr.pageInfo.hasNextPage) break;
    cursor = pr.pageInfo.endCursor;
  }
  fs.writeFileSync(file, JSON.stringify(map));
  console.log(full, 'merged PRs', Object.keys(map).length, 'pages', pages + 1, 'rate left', rl && rl.remaining);
}
