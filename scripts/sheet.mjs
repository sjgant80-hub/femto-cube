// sheet.mjs — the DEFINED BUILD SHEET: 80 builds assembled from the three held-out test sets, in file order. Shared by run.mjs, the
// frontier prompt and the page, so all three score the very same 400 decisions.
import fs from 'node:fs';
const J = (f) => JSON.parse(fs.readFileSync(new URL('../data/' + f, import.meta.url), 'utf8'));
export const N_BUILDS = 80;
export function loadTests() {
  return { commit: J('commit-test.json'), scaffold: J('scaffold-test-flat.json'), config: J('config-test.json') };
}
export function buildSheet(tests = loadTests()) {
  const out = [];
  for (let i = 0; i < N_BUILDS; i++) {
    const c = [tests.commit[3 * i], tests.commit[3 * i + 1], tests.commit[3 * i + 2]], s = tests.scaffold[i], g = tests.config[i];
    out.push({
      id: 'build-' + String(i + 1).padStart(2, '0'),
      task: { brief: s.text, config: g.text, changes: c.map((x) => x.text) },
      truth: { scaffold: s.label, defect: g.label, types: c.map((x) => x.label) },
      ids: { commit: c.map((x) => x.id), scaffold: s.id, config: g.id },
    });
  }
  return out;
}
