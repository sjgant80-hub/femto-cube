// pairwise.mjs — ROUND 7, POST-HOC. Written after the sealed run; NOT a claim, not part of any verdict. For the two lanes whose femtos differ between arms (commit, scaffold) it counts,
// item by item on the sealed test, how often the stitch is right where another arm is wrong and the reverse (raw femto answers, no gate), with an exact two-sided sign test on those
// disagreements, so a reader can tell a real difference from a coin-flip. Writes out/PAIRWISE.json.
import fs from 'node:fs';
import { unpack } from '../src/femto.mjs';
import { classify } from '../src/build.mjs';
const R = (f) => new URL('../' + f, import.meta.url);
const J = (f) => JSON.parse(fs.readFileSync(R(f), 'utf8'));
// two-sided exact sign test: P(a split at least this uneven | n disagreements, each a fair coin)
function signP(a, b) {
  const n = a + b, k = Math.min(a, b);
  if (n === 0) return 1;
  let c = 1, lo = 0; // c = C(n, i), accumulated as a float: n is at most a few dozen here
  for (let i = 0; i <= k; i++) { lo += c; c = (c * (n - i)) / (i + 1); }
  return Math.min(1, (2 * lo) / 2 ** n);
}
const out = { note: 'post-hoc, round 7: raw (ungated) femto answers on the sealed test items, per lane; stitchOnly = right where the stitch is right and the arm wrong, armOnly = the reverse; p = exact two-sided sign test on those disagreements. Not a claim.' };
for (const lane of ['commit', 'scaffold']) {
  const test = J(lane === 'scaffold' ? 'data/scaffold-test-flat.json' : `data/${lane}-test.json`);
  const arms = { stitch: `out/femtos/${lane}.fmt`, voteViews: `out/stitch-controls/voteViews/${lane}.fmt`, identity: `out/stitch-controls/identity/${lane}.fmt`, seeds: `out/stitch-controls/seeds/${lane}.fmt`, router6: `rounds/r6/out/femtos/${lane}.fmt`, vote6: `rounds/r6/out/vote/${lane}.fmt`, r4: `rounds/r4/out/femtos/${lane}.fmt` };
  const hit = {};
  for (const [k, f] of Object.entries(arms)) { const m = unpack(new Uint8Array(fs.readFileSync(R(f)))); hit[k] = test.map((r) => classify(lane, m, r.text).label === r.label); }
  out[lane] = { n: test.length, raw: Object.fromEntries(Object.entries(hit).map(([k, v]) => [k, v.filter(Boolean).length])), vs: {} };
  for (const k of Object.keys(arms)) if (k !== 'stitch') {
    let b = 0, c = 0;
    hit.stitch.forEach((s, i) => { if (s && !hit[k][i]) b++; if (!s && hit[k][i]) c++; });
    out[lane].vs[k] = { stitchOnly: b, armOnly: c, p: +signP(b, c).toFixed(4) };
  }
}
fs.writeFileSync(R('out/PAIRWISE.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out));
