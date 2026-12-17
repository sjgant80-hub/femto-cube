// mine-r9.mjs — ROUND 9: mines commit RECORDS with the two new independent observations round 8 could not have: the DIFF CONTENT (round 8's clones were blobless)
// and, merged in later by tools/forge-r9.mjs, the PR LABELS and the linked ISSUE TITLES. Works on blobless (partial) bare clones: it reads the blob ids of the files each
// selected commit touched (git log --raw), fetches ONLY those blobs from the forge in batches (a partial clone's own lazy-fetch path, one request per batch), then reads them
// with one `git cat-file --batch` and computes the changed lines itself (a multiset line diff: lines only in the new blob are added, lines only in the old are removed).
// usage: node tools/mine-r9.mjs <out.jsonl> <dir>...     (each dir holds *.git; env R9_CAP = max conventional commits per repo, newest first; default 4000)
// Label = the Conventional-Commit type of the subject, exactly as tools/mine-r8.mjs (the prefix is stripped from the subject, and every such prefix is stripped from the body and the diff).
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
export const SEP = ' ␟ ';
const MAP = { feat: 'feat', feature: 'feat', fix: 'fix', bugfix: 'fix', hotfix: 'fix', docs: 'docs', doc: 'docs', refactor: 'refactor', test: 'test', tests: 'test', chore: 'chore', style: 'chore', deps: 'chore', release: 'chore', revert: 'chore', wip: 'chore', types: 'chore', workflow: 'ci-build', ci: 'ci-build', build: 'ci-build', perf: 'perf' };
const re = /^(\w+)(?:\(([^)]*)\))?(!)?:\s+(.+)$/;
const BOT = /\[bot\]|dependabot|renovate|github-actions|pre-commit-ci|semantic-release|release-please|bot@|-bot\b|\bbot-/i;
const STATUS = { A: 'A', M: 'M', D: 'D', R: 'R', C: 'A', T: 'M' };
const PREFIX = /\b(feat|feature|fix|bugfix|hotfix|docs?|refactor|tests?|chore|ci|build|perf|style|revert|types|deps|release|workflow|wip)(\([^)]*\))?!?:\s*/gi;
export const cleanBody = (b) => b.replace(PREFIX, '').split('\n').filter((l) => !/^(co-authored-by|signed-off-by|fixes|closes|resolves|refs?|see|cc|reviewed-by|change-id)\b/i.test(l.trim()) && !/^https?:\/\//i.test(l.trim())).join(' ').replace(/\s+/g, ' ').trim().slice(0, 160);
// files whose content is not a readable change (binaries, lock files, generated or vendored output): never fetched, never diffed
const SKIP = /(\.(png|jpe?g|gif|ico|svg|webp|avif|bmp|woff2?|ttf|otf|eot|pdf|zip|gz|tgz|wasm|node|exe|dll|so|dylib|mp4|mp3|wav|webm|snap|map|min\.js|min\.css)$)|(lock\.ya?ml|lock\.json|\.lock|lockb)$|(^|\/)(dist|vendor|node_modules|__snapshots__)\//i;
const ZERO = /^0+$/;
const NFILES = 3, NLINES = 4, LINE = 72, DIFFMAX = 520, BLOBMAX = 400000;

function parse(raw) {
  const out = [];
  for (const chunk of raw.split('\x01')) {
    if (!chunk.trim()) continue;
    const [head, ...rest] = chunk.split('\x03');
    const [sha, ct, an, ae, subj, body] = head.split('\x02');
    const files = [];
    for (const l of (rest.join('\x03') || '').split('\n')) {
      const m = /^:(\d+) (\d+) ([0-9a-f]+) ([0-9a-f]+) ([A-Z])\d*\t(.+)$/.exec(l.trim());
      if (m) files.push({ st: STATUS[m[5]] || 'M', old: m[3], neu: m[4], path: m[6].split('\t').pop() });
    }
    out.push({ sha, ct: +ct, an, ae, subj: (subj || '').trim(), body: (body || '').trim(), files });
  }
  return out;
}

/** the changed lines of one file: lines only in the new blob (+) and only in the old (-), first in file order, the ones with at least 3 letters or digits, prefixes stripped */
export function changed(oldText, newText) {
  const keep = (l) => l.replace(/\s+/g, ' ').trim().replace(PREFIX, '').slice(0, LINE);
  const count = (t) => { const m = new Map(); for (const l of t.split('\n')) { const k = l.trim(); m.set(k, (m.get(k) || 0) + 1); } return m; };
  const co = count(oldText), cn = count(newText);
  const take = (text, other, sign) => {
    const left = new Map(other), out = [];
    for (const l of text.split('\n')) {
      const k = l.trim();
      if ((left.get(k) || 0) > 0) { left.set(k, left.get(k) - 1); continue; }
      if ((k.match(/[A-Za-z0-9]/g) || []).length >= 3) out.push(sign + ' ' + keep(l));
    }
    return out;
  };
  const add = take(newText, co, '+'), del = take(oldText, cn, '-');
  return { add, del, nAdd: add.length, nDel: del.length };
}

export function diffSegment(parts) { // parts: [{ path, add, del }] → "[path] + line ¦ - line ‖ [path] ..." (at most NFILES files, NLINES lines each, DIFFMAX chars)
  const s = parts.map((p) => '[' + p.path.split('/').slice(-2).join('/') + '] ' + [...p.add.slice(0, NLINES), ...p.del.slice(0, Math.max(1, NLINES - Math.min(p.add.length, NLINES)))].slice(0, NLINES).join(' ¦ ') + ` (+${p.nAdd} -${p.nDel})`).join(' ‖ ');
  return s.slice(0, DIFFMAX) || '(none)';
}

export function record(c, subject, diff, forge) {
  const files = c.files.slice(0, 12).map((f) => f.st + ' ' + f.path).join(', ') + (c.files.length > 12 ? ` (+${c.files.length - 12} more)` : '');
  const body = cleanBody(c.body);
  return subject + SEP + 'files: ' + (files || '(none)') + SEP + 'body: ' + (body || '(none)') + SEP + 'by: ' + (BOT.test(c.an + ' ' + c.ae) ? 'bot' : 'human') +
    SEP + 'labels: ' + ((forge && forge.labels) || '(none)') + SEP + 'issue: ' + ((forge && forge.issue) || '(none)') + SEP + 'diff: ' + diff;
}

function catBatch(gitDir, oids) { // one `git cat-file --batch` for every blob, results by oid (a missing or too-large blob → null)
  return new Promise((resolve, reject) => {
    const p = spawn('git', ['-C', gitDir, '-c', 'core.quotepath=off', 'cat-file', '--batch'], { env: { ...process.env, GIT_NO_LAZY_FETCH: '1' } });
    const chunks = []; p.stdout.on('data', (d) => chunks.push(d)); p.on('error', reject);
    p.on('close', () => {
      const buf = Buffer.concat(chunks), out = new Map(); let o = 0;
      while (o < buf.length) {
        const nl = buf.indexOf(10, o); const head = buf.toString('utf8', o, nl).split(' '); o = nl + 1;
        if (head[1] === 'missing' || head.length < 3) continue; // missing: not in the map (fetched next)
        const n = +head[2]; out.set(head[0], n > BLOBMAX || buf.subarray(o, Math.min(o + n, o + 8000)).includes(0) ? null : buf.toString('utf8', o, o + n)); o += n + 1;
      }
      resolve(out);
    });
    p.stdin.end(oids.join('\n') + '\n');
  });
}

function fetchBlobs(gitDir, oids) { // the partial clone's own promisor fetch, BATCH oids per request; a batch the forge refuses (one blob it will not serve: "not our ref") is split in two until only that blob is left out
  const BATCH = 4000;
  const one = (xs) => {
    try { execFileSync('git', ['-C', gitDir, '-c', 'fetch.negotiationAlgorithm=noop', 'fetch', 'origin', '--no-tags', '--no-write-fetch-head', '--recurse-submodules=no', '--filter=blob:none', '--stdin'], { input: xs.join('\n') + '\n', stdio: ['pipe', 'ignore', 'pipe'], maxBuffer: 1 << 26, timeout: 1800000 }); return 0; }
    catch (e) { if (xs.length === 1) return 1; const h = xs.length >> 1; return one(xs.slice(0, h)) + one(xs.slice(h)); }
  };
  let refused = 0;
  for (let i = 0; i < oids.length; i += BATCH) refused += one(oids.slice(i, i + BATCH));
  if (refused) console.error(gitDir, 'blobs the forge would not serve:', refused);
}

export async function mineRepo(gitDir, cap) {
  const raw = execFileSync('git', ['-C', gitDir, 'log', '--no-merges', '--no-renames', '--raw', '--no-abbrev', '--format=%x01%H%x02%ct%x02%an%x02%ae%x02%s%x02%b%x03', '-n', '60000'], { maxBuffer: 1 << 30, encoding: 'utf8', env: { ...process.env, GIT_NO_LAZY_FETCH: '1' } });
  const sel = [];
  for (const c of parse(raw)) {
    const m = re.exec(c.subj); if (!m) continue;
    const t = MAP[m[1].toLowerCase()]; if (!t) continue;
    const subject = m[4].replace(/\s*\(#\d+\)\s*$/, '').trim();
    if (subject.length < 8 || subject.length > 160 || subject.split(' ').length < 3) continue;
    c.pick = c.files.filter((f) => !SKIP.test(f.path)).slice(0, NFILES);
    sel.push({ c, type: t, subject });
    if (sel.length >= cap) break;
  }
  const want = [...new Set(sel.flatMap((s) => s.c.pick.flatMap((f) => [f.old, f.neu])).filter((o) => !ZERO.test(o)))];
  let have = await catBatch(gitDir, want);
  const missing = want.filter((o) => !have.has(o));
  if (missing.length) { fetchBlobs(gitDir, missing); have = await catBatch(gitDir, want); }
  let withDiff = 0;
  const out = sel.map(({ c, type, subject }) => {
    const parts = [];
    for (const f of c.pick) {
      const o = ZERO.test(f.old) ? '' : have.get(f.old), n = ZERO.test(f.neu) ? '' : have.get(f.neu);
      if (o === null || n === null || o === undefined || n === undefined) continue;
      const d = changed(o, n); if (d.nAdd + d.nDel) parts.push({ path: f.path, ...d });
    }
    if (parts.length) withDiff++;
    return { sha: c.sha, ct: c.ct, type, subject, c: { files: c.files.map((f) => ({ st: f.st, path: f.path })), an: c.an, ae: c.ae, body: c.body }, diff: diffSegment(parts) };
  });
  return { out, withDiff, wanted: want.length, fetched: missing.length };
}

const [outFile, ...dirs] = process.argv.slice(2);
if (outFile && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop())) {
  const cap = +(process.env.R9_CAP || 4000), w = fs.createWriteStream(outFile, { flags: 'a' }), done = new Set();
  if (fs.existsSync(outFile)) for (const l of fs.readFileSync(outFile, 'utf8').split('\n').filter(Boolean)) done.add(JSON.parse(l).repo);
  for (const d of dirs) for (const r of fs.readdirSync(d).filter((x) => x.endsWith('.git') && (!process.env.R9_ONLY || process.env.R9_ONLY.split(',').includes(x)))) {
    const repo = r.replace('.git', '').replace('_', '/');
    if (done.has(repo)) { console.log('have', repo); continue; }
    const t0 = Date.now(), res = await mineRepo(`${d}/${r}`, cap);
    for (const o of res.out) w.write(JSON.stringify({ repo, ...o }) + '\n');
    console.log(repo, 'records', res.out.length, 'with diff', res.withDiff, 'blobs wanted', res.wanted, 'fetched', res.fetched, 'sec', Math.round((Date.now() - t0) / 1000));
  }
  w.end();
}
