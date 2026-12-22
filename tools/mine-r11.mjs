// mine-r11.mjs — ROUND 11: adds the DIFF-SHAPE segment (src/dshape.mjs: moved lines, renamed identifiers, whitespace, comments, definitions, performance words, benchmark / hot-path
// files) to every record. Two jobs, one blobless shallow clone per repository, deleted afterwards (as round 10):
//   old repositories (round 10's training, validation and frozen-test split)  the shas of data/raw/r10/rows/<repo>.jsonl are re-read and only their shape is computed
//                                                       -> data/raw/r11/ds/<owner>_<repo>.json = { sha: "a=.. d=.. mv=.. ..." }
//   new repositories (the FRESH SEALED TEST, data/raw/r11/split.json)   mined whole by round 10's miner (tools/mine-r10.mjs mineRepo, role test) -> data/raw/r11/rows/<repo>.jsonl,
//                                                       and their shape computed in the same pass -> data/raw/r11/ds/<repo>.json
// usage: node tools/mine-r11.mjs <shard> <nShards>      (an existing output file = done, so a re-run resumes; deepens a clone when a wanted commit is older than the shallow window)
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import { DEPTH, parse, mineRepo } from './mine-r10.mjs';
import { dshape } from '../src/dshape.mjs';
const SKIP = /(\.(png|jpe?g|gif|ico|svg|webp|avif|bmp|woff2?|ttf|otf|eot|pdf|zip|gz|tgz|wasm|node|exe|dll|so|dylib|mp4|mp3|wav|webm|snap|map|min\.js|min\.css)$)|(lock\.ya?ml|lock\.json|\.lock|lockb)$|(^|\/)(dist|vendor|node_modules|__snapshots__)\//i;
const ZERO = /^0+$/, NFILES = 3, BLOBMAX = 400000, ENV = { ...process.env, GIT_NO_LAZY_FETCH: '1', GIT_TERMINAL_PROMPT: '0' };
function catBatch(gitDir, oids0) { // as round 10: sizes first, then only the blobs of at most BLOBMAX bytes
  const chk = execFileSync('git', ['-C', gitDir, 'cat-file', '--batch-check'], { input: oids0.join('\n') + '\n', env: ENV, maxBuffer: 1 << 28, encoding: 'utf8' });
  const out = new Map(), oids = [];
  for (const l of chk.split('\n')) { const [oid, type, size] = l.split(' '); if (!oid || type === 'missing' || size === undefined) continue; if (type !== 'blob' || +size > BLOBMAX) out.set(oid, null); else oids.push(oid); }
  return new Promise((resolve, reject) => {
    const p = spawn('git', ['-C', gitDir, 'cat-file', '--batch'], { env: ENV }); const chunks = []; p.stdout.on('data', (d) => chunks.push(d)); p.on('error', reject);
    p.on('close', () => {
      const buf = Buffer.concat(chunks); let o = 0;
      while (o < buf.length) { const nl = buf.indexOf(10, o); if (nl < 0) break; const head = buf.toString('utf8', o, nl).split(' '); o = nl + 1; if (head[1] === 'missing' || head.length < 3) continue; const n = +head[2]; out.set(head[0], buf.subarray(o, Math.min(o + n, o + 8000)).includes(0) ? null : buf.toString('utf8', o, o + n)); o += n + 1; }
      resolve(out);
    });
    p.stdin.end(oids.join('\n') + '\n');
  });
}
function fetchBlobs(gitDir, oids) {
  const one = (xs, depth) => { try { execFileSync('git', ['-C', gitDir, '-c', 'fetch.negotiationAlgorithm=noop', 'fetch', 'origin', '--no-tags', '--no-write-fetch-head', '--recurse-submodules=no', '--filter=blob:none', '--stdin'], { input: xs.join('\n') + '\n', stdio: ['pipe', 'ignore', 'pipe'], maxBuffer: 1 << 26, timeout: 900000, env: ENV }); return 0; } catch (e) { if (xs.length === 1 || depth > 6) return xs.length; const h = xs.length >> 1; return one(xs.slice(0, h), depth + 1) + one(xs.slice(h), depth + 1); } };
  let refused = 0; for (let i = 0; i < oids.length; i += 3000) refused += one(oids.slice(i, i + 3000), 0); return refused;
}
const logOf = (gitDir) => parse(execFileSync('git', ['-C', gitDir, 'log', '--no-merges', '--no-renames', '--raw', '--no-abbrev', '--format=%x01%H%x02%ct%x02%an%x02%ae%x02%s%x02%b%x03'], { maxBuffer: 1 << 30, encoding: 'utf8', env: ENV }));
/** shapesOf(gitDir, shas) → { sha: segment } for the commits (their first NFILES readable files, exactly the files round 10 diffed); a commit older than the clone is looked for by deepening it */
export async function shapesOf(gitDir, shas) {
  let by = new Map(logOf(gitDir).map((c) => [c.sha, c])), deepen = 0;
  while (shas.some((s) => !by.has(s)) && deepen < 3) { deepen++; try { execFileSync('git', ['-C', gitDir, 'fetch', '--deepen=' + 4000 * deepen, '--filter=blob:none', '--no-tags', '--quiet', 'origin'], { stdio: ['ignore', 'ignore', 'pipe'], timeout: 1200000, env: ENV }); } catch (e) { break; } by = new Map(logOf(gitDir).map((c) => [c.sha, c])); }
  const picks = shas.filter((s) => by.has(s)).map((s) => [s, by.get(s).files.filter((f) => !f.link && !SKIP.test(f.path)).slice(0, NFILES)]);
  const want = [...new Set(picks.flatMap(([, fs_]) => fs_.flatMap((f) => [f.old, f.neu])).filter((o) => !ZERO.test(o)))];
  let have = await catBatch(gitDir, want); const missing = want.filter((o) => !have.has(o)); if (missing.length) { fetchBlobs(gitDir, missing); have = await catBatch(gitDir, want); }
  const out = {};
  for (const [s, files] of picks) out[s] = dshape(files.map((f) => ({ path: f.path, old: ZERO.test(f.old) ? '' : have.get(f.old), neu: ZERO.test(f.neu) ? '' : have.get(f.neu) })).filter((f) => typeof f.old === 'string' && typeof f.neu === 'string'));
  return out;
}
const rmrf = (d) => { try { fs.rmSync(d, { recursive: true, force: true, maxRetries: 5 }); } catch (e) {} };
if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('tools/mine-r11.mjs')) {
  const [shard, nShards] = [+(process.argv[2] || 0), +(process.argv[3] || 1)];
  const s10 = JSON.parse(fs.readFileSync('data/raw/r10/split.json', 'utf8')), s11 = JSON.parse(fs.readFileSync('data/raw/r11/split.json', 'utf8'));
  const jobs = [...s11.test.map((r) => [r, 'new']), ...s10.test.map((r) => [r, 'old']), ...s10.val.map((r) => [r, 'old']), ...s10.train.map((r) => [r, 'old'])].filter((_, i) => i % nShards === shard);
  fs.mkdirSync('data/raw/r11/ds', { recursive: true }); fs.mkdirSync('data/raw/r11/rows', { recursive: true });
  for (const [repo, kind] of jobs) {
    const name = repo.replace('/', '_'), dsF = `data/raw/r11/ds/${name}.json`, dir = `data/raw/r11/clones/${name}.git`;
    if (fs.existsSync(dsF)) continue;
    const t0 = Date.now(); rmrf(dir);
    try {
      execFileSync('git', ['clone', '--bare', '--filter=blob:none', '--depth', String(DEPTH), '--single-branch', '--no-tags', '--quiet', `https://github.com/${repo}.git`, dir], { stdio: ['ignore', 'ignore', 'pipe'], timeout: 1200000, env: ENV });
      let shas;
      if (kind === 'new') { const res = await mineRepo(dir, 'test'); fs.writeFileSync(`data/raw/r11/rows/${name}.jsonl`, res.rows.map((x) => JSON.stringify({ repo, role: 'test', ...x })).join('\n') + '\n'); shas = res.rows.map((x) => x.sha); }
      else shas = fs.readFileSync(`data/raw/r10/rows/${name}.jsonl`, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l).sha);
      const ds = await shapesOf(dir, shas);
      fs.writeFileSync(dsF + '.tmp', JSON.stringify(ds)); fs.renameSync(dsF + '.tmp', dsF);
      console.log(JSON.stringify({ repo, kind, shas: shas.length, shaped: Object.keys(ds).length, sec: Math.round((Date.now() - t0) / 1000) }));
    } catch (e) { console.log(JSON.stringify({ repo, kind, failed: String(e.stderr || e.message).slice(0, 200) })); fs.appendFileSync('data/raw/r11/failed.txt', repo + '\n'); }
    rmrf(dir);
  }
  console.log('SHARD DONE', shard);
}
