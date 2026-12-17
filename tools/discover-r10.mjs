// discover-r10.mjs — ROUND 10: finds HUNDREDS of public repositories that write Conventional-Commit subjects, so the commit lane can train on many repositories' conventions, not 38.
// One GitHub GraphQL search per (language, star band, page), 50 repositories a page, each with its default branch's newest 80 commit headlines. A repository qualifies when, of those
// headlines that are not merges, at least 60 % carry a Conventional-Commit type the lane maps (feat, fix, docs, refactor, test, chore, ci/build, perf and their aliases), at least 40 are
// not merges, it has at least 500 commits, and it is not a fork or archived. Every repository of rounds 1-9 (training, validation and test) is excluded.
// Writes data/raw/r10/candidates.json = [{ repo, stars, lang, commits, disk, cc, bot }] (bot = the share of the 80 newest commits a bot authored). Public data only, read with the gh CLI.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const MAP = { feat: 1, feature: 1, fix: 1, bugfix: 1, hotfix: 1, docs: 1, doc: 1, refactor: 1, test: 1, tests: 1, chore: 1, style: 1, deps: 1, release: 1, revert: 1, wip: 1, types: 1, workflow: 1, ci: 1, build: 1, perf: 1 };
const re = /^(\w+)(?:\(([^)]*)\))?(!)?:\s+(.+)$/;
const BOT = /\[bot\]|dependabot|renovate|github-actions|pre-commit-ci|semantic-release|release-please|bot@|-bot\b|\bbot-/i;
const LANGS = ['TypeScript', 'JavaScript', 'Python', 'Go', 'Rust', 'Java', 'Kotlin', 'C#', 'PHP', 'Ruby', 'Dart', 'Swift', 'C++', 'Vue', 'Svelte', 'Elixir', 'Shell', 'Lua', 'Zig', 'Scala', 'HTML', 'CSS', 'MDX', 'Astro', 'Nix', 'HCL'];
const BANDS = [['stars:>3000', 10], ['stars:800..3000', 8], ['stars:250..800', 5]];
const [SHARD, NSH] = [+(process.argv[2] || 0), +(process.argv[3] || 1)]; // languages are split over NSH processes; each writes its own file, merged by --merge
const Q = `query($q:String!,$c:String){ rateLimit{cost remaining resetAt} search(query:$q,type:REPOSITORY,first:20,after:$c){ pageInfo{hasNextPage endCursor} nodes{ ... on Repository{ nameWithOwner stargazerCount isFork isArchived diskUsage primaryLanguage{name} defaultBranchRef{ target{ ... on Commit{ history(first:80){ totalCount nodes{ messageHeadline author{ name email } } } } } } } } } }`;
const earlier = new Set();
const walk = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = d + '/' + f.name; if (f.isDirectory()) { if (f.name.endsWith('.git')) earlier.add(f.name.replace(/\.git$/, '').replace('_', '/').toLowerCase()); else if (!p.includes('/r10')) walk(p); } else if (f.name.endsWith('.jsonl')) for (const m of fs.readFileSync(p, 'utf8').matchAll(/"repo":"([^"]+)"/g)) earlier.add(m[1].toLowerCase()); } };
walk('data/raw');
for (const x of ['novuhq/novu']) earlier.add(x);
const out = new Map(); const file = 'data/raw/r10/candidates.' + SHARD + '.json', scanned = new Set();
if (process.argv[2] === '--merge') { const m = new Map(); for (const f of fs.readdirSync('data/raw/r10').filter((x) => /^candidates\.\d+\.json$/.test(x))) for (const c of JSON.parse(fs.readFileSync('data/raw/r10/' + f, 'utf8'))) m.set(c.repo, c); fs.writeFileSync('data/raw/r10/candidates.json', JSON.stringify([...m.values()].sort((a, b) => a.repo.localeCompare(b.repo)))); console.log('merged', m.size); process.exit(0); }
const sleep = (ms) => execFileSync(process.execPath, ['-e', `setTimeout(()=>{},${ms})`]);
for (const lang of LANGS.filter((_, i) => i % NSH === SHARD)) for (const [band, pages] of BANDS) {
  let cursor = null;
  for (let p = 0; p < pages; p++) {
    let j = null;
    for (let t = 0; t < 4 && !j; t++) { try { j = JSON.parse(execFileSync('gh', ['api', 'graphql', '-f', 'query=' + Q, '-F', `q=${band} language:"${lang}" pushed:>2026-09-01 fork:false archived:false sort:stars`, ...(cursor ? ['-F', 'c=' + cursor] : [])], { encoding: 'utf8', maxBuffer: 1 << 27, stdio: ['ignore', 'pipe', 'pipe'] })); } catch (e) { console.error('retry', lang, band, p, String(e.stderr || e.message).slice(0, 120)); sleep(8000 * (t + 1)); } }
    if (!j || !j.data || !j.data.search) break;
    for (const n of j.data.search.nodes) {
      if (!n || !n.nameWithOwner) continue; scanned.add(n.nameWithOwner);
      const h = n.defaultBranchRef && n.defaultBranchRef.target && n.defaultBranchRef.target.history; if (!h || n.isFork || n.isArchived) continue;
      if (earlier.has(n.nameWithOwner.toLowerCase())) continue;
      const nm = h.nodes.filter((x) => !/^Merge (pull request|branch|remote-tracking)/.test(x.messageHeadline));
      const cc = nm.filter((x) => { const m = re.exec(x.messageHeadline); return m && MAP[m[1].toLowerCase()]; }).length;
      const bot = h.nodes.filter((x) => x.author && BOT.test((x.author.name || '') + ' ' + (x.author.email || ''))).length;
      if (nm.length >= 40 && cc / nm.length >= 0.6 && h.totalCount >= 500) out.set(n.nameWithOwner, { repo: n.nameWithOwner, stars: n.stargazerCount, lang: n.primaryLanguage ? n.primaryLanguage.name : lang, commits: h.totalCount, disk: n.diskUsage, cc: +(cc / nm.length).toFixed(3), bot: +(bot / h.nodes.length).toFixed(3) });
    }
    console.log(lang, band, 'page', p, 'scanned', scanned.size, 'qualified', out.size, 'rate', j.data.rateLimit.remaining);
    if (!j.data.search.pageInfo.hasNextPage) break;
    cursor = j.data.search.pageInfo.endCursor;
  }
  fs.writeFileSync(file, JSON.stringify([...out.values()].sort((a, b) => a.repo.localeCompare(b.repo)), null, 0));
}
console.log('DONE scanned', scanned.size, 'qualified', out.size, 'excluded earlier', earlier.size);
