// mine-r10.mjs — ROUND 10: mines HUNDREDS of repositories. Per repository: a SHALLOW blobless bare clone (the newest DEPTH commits of the default branch, trees only), the
// Conventional-Commit records selected by the repository's ROLE in data/raw/r10/split.json, only those commits' blobs fetched (the partial clone's own promisor fetch), the diff
// computed exactly as round 9 (tools/mine-r9.mjs: record, changed, diffSegment), and then the clone is DELETED (the disk holds hundreds of repositories one at a time).
//   train: up to CAP_TRAIN records, BALANCED PER CLASS inside the repository (round-robin over the 8 classes, newest first, a class that runs out leaves its turn to the others; bal),
//          AND the newest CAP_TRAIN records in their NATURAL class mix (nat; the NATURAL ablation arm; most overlap), plus up to CAP_POOL of the newest records in neither (pool,
//          unlabeled, for distillation). Every training repository contributes at most CAP_TRAIN to an arm: BALANCED PER REPOSITORY.
//   val, test: the newest STREAM records in time order (the coordinator's stream; the sealed items are drawn from them later by tools/build-data-r10.mjs).
// usage: node tools/mine-r10.mjs <shard> <nShards>      writes data/raw/r10/rows/<owner>_<repo>.jsonl (one file per repository; an existing file = done, so a re-run resumes)
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import { changed, diffSegment } from './mine-r9.mjs';
const MAP = { feat: 'feat', feature: 'feat', fix: 'fix', bugfix: 'fix', hotfix: 'fix', docs: 'docs', doc: 'docs', refactor: 'refactor', test: 'test', tests: 'test', chore: 'chore', style: 'chore', deps: 'chore', release: 'chore', revert: 'chore', wip: 'chore', types: 'chore', workflow: 'ci-build', ci: 'ci-build', build: 'ci-build', perf: 'perf' };
const CLS = ['feat', 'fix', 'docs', 'refactor', 'test', 'chore', 'ci-build', 'perf'];
const re = /^(\w+)(?:\(([^)]*)\))?(!)?:\s+(.+)$/;
const STATUS = { A: 'A', M: 'M', D: 'D', R: 'R', C: 'A', T: 'M' };
const SKIP = /(\.(png|jpe?g|gif|ico|svg|webp|avif|bmp|woff2?|ttf|otf|eot|pdf|zip|gz|tgz|wasm|node|exe|dll|so|dylib|mp4|mp3|wav|webm|snap|map|min\.js|min\.css)$)|(lock\.ya?ml|lock\.json|\.lock|lockb)$|(^|\/)(dist|vendor|node_modules|__snapshots__)\//i;
const ZERO = /^0+$/, NFILES = 3, BLOBMAX = 400000;
export const DEPTH = 3000, CAP_TRAIN = 400, CAP_POOL = 60, CAP_VAL = 1500, CAP_TEST = 3000;
const ENV = { ...process.env, GIT_NO_LAZY_FETCH: '1', GIT_TERMINAL_PROMPT: '0' };

export function parse(raw) {
  const out = [];
  for (const chunk of raw.split('\x01')) {
    if (!chunk.trim()) continue;
    const [head, ...rest] = chunk.split('\x03');
    const [sha, ct, an, ae, subj, body] = head.split('\x02');
    const files = [];
    for (const l of (rest.join('\x03') || '').split('\n')) {
      const m = /^:(\d+) (\d+) ([0-9a-f]+) ([0-9a-f]+) ([A-Z])\d*\t(.+)$/.exec(l.trim());
      if (m) files.push({ st: STATUS[m[5]] || 'M', old: m[3], neu: m[4], path: m[6].split('\t').pop(), link: m[1] === '160000' || m[2] === '160000' });
    }
    out.push({ sha, ct: +ct, an, ae, subj: (subj || '').trim(), body: (body || '').trim(), files });
  }
  return out;
}
/** the Conventional-Commit records of a parsed log, newest first: { c, type, subject } (round 9's rule: the prefix is stripped, 8-160 chars, 3+ words) */
export function ccRecords(commits) {
  const sel = [];
  for (const c of commits) {
    const m = re.exec(c.subj); if (!m) continue;
    const key = m[1].toLowerCase(), t = Object.hasOwn(MAP, key) ? MAP[key] : null; if (!t) continue; // own keys only: a subject like "constructor: ..." must not read Object.prototype
    const subject = m[4].replace(/\s*\(#\d+\)\s*$/, '').trim();
    if (subject.length < 8 || subject.length > 160 || subject.split(' ').length < 3) continue;
    sel.push({ c, type: t, subject });
  }
  return sel;
}
/** balanced(recs, cap) → up to cap records, round-robin over the classes in CLS order, newest first inside each class */
export function balanced(recs, cap) {
  const by = Object.fromEntries(CLS.map((k) => [k, []])); for (const r of recs) by[r.type].push(r);
  const out = [];
  for (let i = 0; out.length < cap; i++) { let any = false; for (const k of CLS) if (i < by[k].length) { any = true; if (out.length < cap) out.push(by[k][i]); } if (!any) break; }
  return out;
}
function catBatch(gitDir, oids0) { // sizes first (git cat-file --batch-check), then the content of the BLOBS of at most BLOBMAX bytes only: a repository with huge files never fills the buffer
  const chk = execFileSync('git', ['-C', gitDir, 'cat-file', '--batch-check'], { input: oids0.join('\n') + '\n', env: ENV, maxBuffer: 1 << 28, encoding: 'utf8' });
  const out = new Map(), oids = [];
  for (const l of chk.split('\n')) { const [oid, type, size] = l.split(' '); if (!oid || type === 'missing' || size === undefined) continue; if (type !== 'blob' || +size > BLOBMAX) out.set(oid, null); else oids.push(oid); }
  return new Promise((resolve, reject) => {
    const p = spawn('git', ['-C', gitDir, 'cat-file', '--batch'], { env: ENV });
    const chunks = []; p.stdout.on('data', (d) => chunks.push(d)); p.on('error', reject);
    p.on('close', () => {
      const buf = Buffer.concat(chunks); let o = 0;
      while (o < buf.length) {
        const nl = buf.indexOf(10, o); if (nl < 0) break; const head = buf.toString('utf8', o, nl).split(' '); o = nl + 1;
        if (head[1] === 'missing' || head.length < 3) continue;
        const n = +head[2]; out.set(head[0], buf.subarray(o, Math.min(o + n, o + 8000)).includes(0) ? null : buf.toString('utf8', o, o + n)); o += n + 1;
      }
      resolve(out);
    });
    p.stdin.end(oids.join('\n') + '\n');
  });
}
function fetchBlobs(gitDir, oids) {
  const one = (xs, depth) => {
    try { execFileSync('git', ['-C', gitDir, '-c', 'fetch.negotiationAlgorithm=noop', 'fetch', 'origin', '--no-tags', '--no-write-fetch-head', '--recurse-submodules=no', '--filter=blob:none', '--stdin'], { input: xs.join('\n') + '\n', stdio: ['pipe', 'ignore', 'pipe'], maxBuffer: 1 << 26, timeout: 900000, env: ENV }); return 0; }
    catch (e) { if (xs.length === 1 || depth > 6) return xs.length; const h = xs.length >> 1; return one(xs.slice(0, h), depth + 1) + one(xs.slice(h), depth + 1); }
  };
  let refused = 0; for (let i = 0; i < oids.length; i += 3000) refused += one(oids.slice(i, i + 3000), 0);
  return refused;
}
export async function mineRepo(gitDir, role) {
  const shallow = new Set(fs.existsSync(gitDir + '/shallow') ? fs.readFileSync(gitDir + '/shallow', 'utf8').split('\n').filter(Boolean) : []);
  const raw = execFileSync('git', ['-C', gitDir, 'log', '--no-merges', '--no-renames', '--raw', '--no-abbrev', '--format=%x01%H%x02%ct%x02%an%x02%ae%x02%s%x02%b%x03'], { maxBuffer: 1 << 30, encoding: 'utf8', env: ENV });
  const all = ccRecords(parse(raw).filter((c) => !shallow.has(c.sha))); // a shallow boundary commit has no parent here: its "diff" would be the whole tree
  let pick;
  if (role === 'train') { const bal = new Set(balanced(all, CAP_TRAIN).map((x) => x.c.sha)), nat = new Set(all.slice(0, CAP_TRAIN).map((x) => x.c.sha)); pick = [...all.filter((x) => bal.has(x.c.sha) || nat.has(x.c.sha)).map((x) => ({ ...x, part: 'train', bal: bal.has(x.c.sha), nat: nat.has(x.c.sha) })), ...all.filter((x) => !bal.has(x.c.sha) && !nat.has(x.c.sha)).slice(0, CAP_POOL).map((x) => ({ ...x, part: 'pool' }))]; }
  else pick = all.slice(0, role === 'val' ? CAP_VAL : CAP_TEST).map((x) => ({ ...x, part: role }));
  for (const s of pick) s.files = s.c.files.filter((f) => !f.link && !SKIP.test(f.path)).slice(0, NFILES); // a submodule entry (gitlink, mode 160000) names a COMMIT, not a blob: asking for it would fetch that commit's whole history
  const want = [...new Set(pick.flatMap((s) => s.files.flatMap((f) => [f.old, f.neu])).filter((o) => !ZERO.test(o)))];
  let have = await catBatch(gitDir, want); const missing = want.filter((o) => !have.has(o)); let refused = 0;
  if (missing.length) { refused = fetchBlobs(gitDir, missing); have = await catBatch(gitDir, want); }
  let withDiff = 0;
  const rows = pick.map(({ c, type, subject, part, files, bal, nat }) => {
    const parts = [];
    for (const f of files) {
      const o = ZERO.test(f.old) ? '' : have.get(f.old), n = ZERO.test(f.neu) ? '' : have.get(f.neu);
      if (o === null || n === null || o === undefined || n === undefined) continue;
      const d = changed(o, n); if (d.nAdd + d.nDel) parts.push({ path: f.path, ...d });
    }
    if (parts.length) withDiff++;
    return { sha: c.sha, ct: c.ct, type, subject, part, ...(part === 'train' ? { bal, nat } : {}), c: { files: c.files.map((f) => ({ st: f.st, path: f.path })), an: c.an, ae: c.ae, body: c.body }, diff: diffSegment(parts) };
  });
  return { rows, cc: all.length, withDiff, wanted: want.length, refused };
}

const rmrf = (d) => { try { fs.rmSync(d, { recursive: true, force: true, maxRetries: 5 }); } catch (e) {} };
if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('tools/mine-r10.mjs')) {
  const [shard, nShards] = [+(process.argv[2] || 0), +(process.argv[3] || 1)];
  const split = JSON.parse(fs.readFileSync('data/raw/r10/split.json', 'utf8'));
  const jobs = [...split.test.map((r) => [r, 'test']), ...split.val.map((r) => [r, 'val']), ...split.train.map((r) => [r, 'train'])].filter((_, i) => i % nShards === shard);
  fs.mkdirSync('data/raw/r10/rows', { recursive: true }); fs.mkdirSync('data/raw/r10/clones', { recursive: true });
  for (const [repo, role] of jobs) {
    const name = repo.replace('/', '_'), outF = `data/raw/r10/rows/${name}.jsonl`, dir = `data/raw/r10/clones/${name}.git`;
    if (fs.existsSync(outF)) continue;
    const t0 = Date.now(); rmrf(dir);
    try {
      execFileSync('git', ['clone', '--bare', '--filter=blob:none', '--depth', String(DEPTH), '--single-branch', '--no-tags', '--quiet', `https://github.com/${repo}.git`, dir], { stdio: ['ignore', 'ignore', 'pipe'], timeout: 1200000, env: ENV });
      const res = await mineRepo(dir, role);
      fs.writeFileSync(outF + '.tmp', res.rows.map((x) => JSON.stringify({ repo, role, ...x })).join('\n') + '\n'); fs.renameSync(outF + '.tmp', outF);
      console.log(JSON.stringify({ repo, role, rows: res.rows.length, cc: res.cc, withDiff: res.withDiff, blobs: res.wanted, refused: res.refused, sec: Math.round((Date.now() - t0) / 1000) }));
    } catch (e) { console.log(JSON.stringify({ repo, role, failed: String(e.stderr || e.message).slice(0, 200) })); fs.appendFileSync('data/raw/r10/failed.txt', repo + '\n'); }
    rmrf(dir);
  }
  console.log('SHARD DONE', shard);
}
