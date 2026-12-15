// seal.mjs — freeze the claim before the run. Writes SEAL.json: sha256 of every file that defines the bars, the data and the scoring.
// The commit that carries SEAL.json is the seal; nothing trained afterwards may change what these files say.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
const FILES = ['CLAIMS.md', 'src/claims.mjs', 'src/featurize.mjs', 'src/femto.mjs', 'src/gate.mjs', 'src/router.mjs', 'src/emit.mjs', 'src/build.mjs', 'src/validate.mjs',
  'scripts/run.mjs', 'scripts/sheet.mjs', 'scripts/frontier-items.mjs', 'tools/fit-all.mjs', 'tools/teacher.py', 'tools/build-data.mjs', 'tools/gen-scaffold.mjs',
  'data/TEST-HASHES.json', 'data/commit-test.json', 'data/config-test.json', 'data/scaffold-test-flat.json', 'data/scaffold-test.json',
  'data/commit-train.json', 'data/commit-val.json', 'data/commit-pool.json', 'data/config-train.json', 'data/config-val.json', 'data/config-pool.json',
  'data/scaffold-train.json', 'data/scaffold-val.json', 'data/scaffold-pool.json'];
const files = {};
for (const f of FILES) files[f] = createHash('sha256').update(fs.readFileSync(f)).digest('hex');
fs.writeFileSync('SEAL.json', JSON.stringify({ at: new Date().toISOString(), what: 'claims, bars, scoring, kernels and every data split, frozen BEFORE any femto was trained, the GPU rented, or a frontier answer read', files }, null, 1));
console.log('sealed', FILES.length, 'files');
