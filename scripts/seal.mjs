// seal.mjs — freeze the claim before the run. Writes SEAL.json: sha256 of every file that defines the bars, the data and the scoring.
// The commit that carries SEAL.json is the seal; nothing trained afterwards may change what these files say.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
const FILES = ['CLAIMS.md', 'src/claims.mjs', 'src/featurize.mjs', 'src/femto.mjs', 'src/gate.mjs', 'src/router.mjs', 'src/emit.mjs', 'src/build.mjs', 'src/validate.mjs',
  'scripts/run.mjs', 'scripts/sheet.mjs', 'scripts/frontier-items.mjs', 'tools/fit-all.mjs', 'tools/teacher.py', 'tools/build-data.mjs', 'tools/gen-scaffold.mjs',
  'tools/gen_briefs.py', 'tools/build-data-r2.mjs', 'tools/build-data-r3.mjs', 'tools/fetch-natural.mjs', 'tools/fetch-npm-r3.mjs', 'tools/fetch-npm-r2.mjs', 'tools/build-data-r4.mjs', 'tools/fetch-npm-r4.mjs', 'data/raw/scaffold-test-r4.json', 'data/raw/r4/commits_all.jsonl', 'data/raw/npm_manifests_r4.json', 'tools/mine-commits.mjs', 'data/raw/scaffold-test-r2.json', 'data/raw/scaffold-test-r3.json', 'data/raw/r3/natural.json',
  'data/TEST-HASHES.json', 'data/commit-test.json', 'data/config-test.json', 'data/scaffold-test-flat.json', 'data/scaffold-test.json',
  'data/commit-train.json', 'data/commit-val.json', 'data/commit-pool.json', 'data/config-train.json', 'data/config-val.json', 'data/config-pool.json',
  'data/scaffold-train.json', 'data/scaffold-val.json', 'data/scaffold-pool.json'];
const prior = JSON.parse(fs.readFileSync('rounds/r1/SEAL.json', 'utf8')).files; // round 1's seal: the claim, bars, scoring and kernels must be byte-identical
const files = {}, unchanged = {};
for (const f of FILES) files[f] = createHash('sha256').update(fs.readFileSync(f)).digest('hex');
for (const f of ['src/claims.mjs', 'src/gate.mjs', 'src/router.mjs', 'src/emit.mjs', 'src/build.mjs', 'src/validate.mjs', 'scripts/run.mjs', 'scripts/sheet.mjs', 'scripts/frontier-items.mjs']) unchanged[f] = files[f] === prior[f];
if (Object.values(unchanged).some((v) => !v)) throw new Error('a round-1 kernel / bar / scorer changed: ' + JSON.stringify(unchanged));
fs.writeFileSync('SEAL.json', JSON.stringify({ at: new Date().toISOString(), round: 4, what: 'ROUND 4: the same claim, bars, scoring and verifiers as rounds 1-3 (byte-identical to round 1, checked above); the ONLY kernels that changed are src/femto.mjs (hidden-layer FMT2) and src/featurize.mjs (character grams), each with its own mutation gate; the fresh round-4 test sets and every tool, frozen BEFORE any round-4 teacher was trained, any round-4 femto fitted, or any frontier answer on the fresh test read', unchangedFromRound1: unchanged, changedKernels: ['src/femto.mjs', 'src/featurize.mjs'], round1Seal: createHash('sha256').update(fs.readFileSync('rounds/r1/SEAL.json')).digest('hex'), round2Seal: createHash('sha256').update(fs.readFileSync('rounds/r2/SEAL.json')).digest('hex'), round3Seal: createHash('sha256').update(fs.readFileSync('rounds/r3/SEAL.json')).digest('hex'), files }, null, 1));
console.log('sealed', FILES.length, 'files');
