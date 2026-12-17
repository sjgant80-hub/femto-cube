// v7b-local.mjs — ROUND 9. Vertex 7's second candidate, (b): a small open-weight INSTRUCT model running on this machine (through the local model server; nothing leaves the laptop),
// asked each item zero-shot with the same label definitions the frontier baseline reads. Writes out/vertex7b-answers.json: one label per item id (null when it answers none).
// Whether vertex 7 ships as (a) the int8 roberta-large, (b) this model, or both, is decided on VALIDATION by the rule sealed in tools/sealed-r9.json (tools/coordinate.mjs).
// usage: node tools/v7b-local.mjs [model] [idsFile]      (env OLLAMA, default http://localhost:11434). idsFile = { set: [ids] }: only those items (a sample of the
// validation items the coordinator hands over — the model runs at about ten seconds an item on this laptop, so the full sets would take most of a day; said in RESULT.md).
import fs from 'node:fs';
import { LANE_LABELS } from '../src/gate.mjs';
const MODEL = process.argv[2] || 'qwen2.5:3b', HOST = process.env.OLLAMA || 'http://localhost:11434';
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const items = J('out/frontier-items.json'); // the blind question sheet (scripts/frontier-items-r9.mjs): the same questions and label definitions the frontier baseline reads
const ask = async (lane, text) => {
  const L = items.lanes[lane], defs = Object.entries(L.labels).map(([k, v]) => `- ${k}${v ? ': ' + v : ''}`).join('\n');
  const prompt = `${L.question}\n\nLabels:\n${defs}\n\nItem:\n${text}\n\nAnswer with exactly one label from the list and nothing else.`;
  for (let t = 0; t < 3; t++) {
    try {
      const r = await fetch(HOST + '/api/generate', { method: 'POST', body: JSON.stringify({ model: MODEL, prompt, stream: false, options: { temperature: 0, num_predict: 8, num_ctx: 2048, seed: 9 } }) });
      const out = String((await r.json()).response || '').toLowerCase();
      const hit = LANE_LABELS[lane].map((l) => [l, out.indexOf(l)]).filter((x) => x[1] >= 0).sort((a, b) => a[1] - b[1] || b[0].length - a[0].length)[0];
      return hit ? hit[0] : null;
    } catch (e) { await new Promise((res) => setTimeout(res, 3000)); }
  }
  return null;
};
const only = process.argv[3] ? J(process.argv[3]) : null;
const sets0 = { 'commit-val': ['commit', J('data/commit-val.json')], 'commit-test': ['commit', J('data/commit-test.json')], 'scaffold-val': ['scaffold', J('data/scaffold-val.json').map((r, i) => ({ id: 'sv' + i, ...r }))], 'scaffold-test': ['scaffold', J('data/scaffold-test-flat.json')] };
const sets = Object.fromEntries(Object.entries(sets0).filter(([k]) => !only || only[k]).map(([k, [lane, rows]]) => [k, [lane, only ? rows.filter((r) => only[k].includes(r.id)) : rows]]));
const file = 'out/vertex7b-answers.json', res = fs.existsSync(file) ? J(file) : { model: 'a small open-weight instruct model, run locally', at: null };
const t0 = Date.now();
for (const [name, [lane, rows]] of Object.entries(sets)) {
  res[name] ||= {};
  for (let i = 0; i < rows.length; i++) {
    if (res[name][rows[i].id] !== undefined) continue;
    res[name][rows[i].id] = await ask(lane, rows[i].text);
    if (i % 100 === 0) { fs.writeFileSync(file, JSON.stringify(res)); console.error(name, i, '/', rows.length, Math.round((Date.now() - t0) / 1000) + 's'); }
  }
  fs.writeFileSync(file, JSON.stringify(res));
}
res.at = new Date().toISOString(); fs.writeFileSync(file, JSON.stringify(res));
console.log('done', Object.fromEntries(Object.entries(sets).map(([k]) => [k, Object.keys(res[k]).length])));
