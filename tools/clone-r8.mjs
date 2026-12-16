// clone-r8.mjs — ROUND 8: blobless bare clones (full history, trees only) of 8 public repos that appear in no earlier round, for the FRESH commit test.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const REPOS = ['vuetifyjs/vuetify', 'element-plus/element-plus', 'nrwl/nx', 'typeorm/typeorm', 'swc-project/swc', 'web-infra-dev/rspack', 'supabase/supabase-js', 'strapi/strapi'];
fs.mkdirSync('data/raw/r8', { recursive: true });
for (const r of REPOS) {
  const dir = 'data/raw/r8/' + r.replace('/', '_') + '.git';
  if (fs.existsSync(dir)) { console.log('have', r); continue; }
  try { execFileSync('git', ['clone', '--bare', '--filter=blob:none', '--quiet', `https://github.com/${r}.git`, dir], { stdio: 'inherit', timeout: 900000 }); console.log('cloned', r); } catch (e) { console.log('FAILED', r, String(e.message).slice(0, 100)); }
}
