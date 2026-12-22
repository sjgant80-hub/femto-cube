// frontier-lanes-r11.mjs — ROUND 12. Splits the blind question sheet (scripts/frontier-items-r12.mjs) into one labels-stripped file per lane, out/frontier-lanes/<lane>-items.json = { instructions, question, labels, items: [{ id, text }] },
// so each blind lane agent reads ONLY its own lane's sheet; and, with --assemble, merges the three answer files (<lane>-answers.json, { id: label }) into out/frontier.json after checking every id is answered with a label of its lane.
// usage: node scripts/frontier-lanes-r11.mjs            writes the three item files
//        node scripts/frontier-lanes-r11.mjs --assemble "<the baseline's description>"
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { LANE_LABELS } from '../src/gate.mjs';
const dir = 'out/frontier-lanes'; fs.mkdirSync(dir, { recursive: true });
if (process.argv.includes('--assemble')) {
  const out = { _baseline: process.argv[process.argv.indexOf('--assemble') + 1] || 'blind lane agents' };
  for (const lane of ['commit', 'scaffold', 'config']) {
    const items = JSON.parse(fs.readFileSync(`${dir}/${lane}-items.json`, 'utf8')).items, ans = JSON.parse(fs.readFileSync(`${dir}/${lane}-answers.json`, 'utf8'));
    const miss = items.filter((x) => !(x.id in ans)).map((x) => x.id), bad = items.filter((x) => x.id in ans && !LANE_LABELS[lane].includes(ans[x.id])).map((x) => x.id + '=' + ans[x.id]);
    if (miss.length || bad.length) throw new Error(`${lane}: ${miss.length} unanswered (${miss.slice(0, 5)}), ${bad.length} not a label (${bad.slice(0, 5)})`);
    out[lane] = Object.fromEntries(items.map((x) => [x.id, ans[x.id]]));
  }
  fs.writeFileSync('out/frontier.json', JSON.stringify(out));
  console.log('frontier.json', Object.fromEntries(['commit', 'scaffold', 'config'].map((l) => [l, Object.keys(out[l]).length])));
} else {
  const tmp = `${dir}/sheet.json`; spawnSync(process.execPath, ['scripts/frontier-items-r12.mjs', tmp], { stdio: 'inherit' });
  const sheet = JSON.parse(fs.readFileSync(tmp, 'utf8')); fs.rmSync(tmp);
  for (const lane of ['commit', 'scaffold', 'config']) {
    const L = sheet.lanes[lane];
    // one item to a line, so a file viewer pages through it without cutting an item in two
    fs.writeFileSync(`${dir}/${lane}-items.json`, '{"instructions":' + JSON.stringify('Answer every item with exactly one label from the list. Return a JSON object {id: label} for every id.') + ',\n"question":' + JSON.stringify(L.question) + ',\n"labels":' + JSON.stringify(L.labels) + ',\n"items":[\n' + sheet.items[lane].map((x) => JSON.stringify(x)).join(',\n') + '\n]}\n');
  }
}
