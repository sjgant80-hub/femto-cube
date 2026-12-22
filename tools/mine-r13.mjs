// mine-r13.mjs — ROUND 13: mines the FRESH SEALED TEST repositories of data/raw/r13/split.json whole, by round 10's miner (tools/mine-r10.mjs mineRepo, role test), and computes the diff-shape segment of every mined
// commit in the same pass (tools/mine-r11.mjs shapesOf, unchanged). One blobless shallow clone per repository, deleted afterwards. Writes data/raw/r13/rows/<owner>_<repo>.jsonl and data/raw/r13/ds/<owner>_<repo>.json.
// Training, validation and round 10's frozen test repositories are NOT re-mined: their records (with the shape segment) are round 11's, byte for byte.
// usage: node tools/mine-r13.mjs <shard> <nShards>      (an existing ds file = done, so a re-run resumes)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { DEPTH, mineRepo } from './mine-r10.mjs';
import { shapesOf } from './mine-r11.mjs';
const ENV = { ...process.env, GIT_NO_LAZY_FETCH: '1', GIT_TERMINAL_PROMPT: '0' };
const rmrf = (d) => { try { fs.rmSync(d, { recursive: true, force: true, maxRetries: 5 }); } catch (e) {} };
const [shard, nShards] = [+(process.argv[2] || 0), +(process.argv[3] || 1)];
const split = JSON.parse(fs.readFileSync('data/raw/r13/split.json', 'utf8'));
fs.mkdirSync('data/raw/r13/ds', { recursive: true }); fs.mkdirSync('data/raw/r13/rows', { recursive: true });
for (const repo of split.test.filter((_, i) => i % nShards === shard)) {
  const name = repo.replace('/', '_'), dsF = `data/raw/r13/ds/${name}.json`, dir = `data/raw/r13/clones/${name}.git`;
  if (fs.existsSync(dsF)) continue;
  const t0 = Date.now(); rmrf(dir);
  try {
    execFileSync('git', ['clone', '--bare', '--filter=blob:none', '--depth', String(DEPTH), '--single-branch', '--no-tags', '--quiet', `https://github.com/${repo}.git`, dir], { stdio: ['ignore', 'ignore', 'pipe'], timeout: 1200000, env: ENV });
    const res = await mineRepo(dir, 'test');
    fs.writeFileSync(`data/raw/r13/rows/${name}.jsonl`, res.rows.map((x) => JSON.stringify({ repo, role: 'test', ...x })).join('\n') + '\n');
    const shas = res.rows.map((x) => x.sha), ds = await shapesOf(dir, shas);
    fs.writeFileSync(dsF + '.tmp', JSON.stringify(ds)); fs.renameSync(dsF + '.tmp', dsF);
    console.log(JSON.stringify({ repo, shas: shas.length, shaped: Object.keys(ds).length, sec: Math.round((Date.now() - t0) / 1000) }));
  } catch (e) { console.log(JSON.stringify({ repo, failed: String(e.stderr || e.message).slice(0, 200) })); fs.appendFileSync('data/raw/r13/failed.txt', repo + '\n'); }
  rmrf(dir);
}
console.log('SHARD DONE', shard);
