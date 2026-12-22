// post-run diagnosis (reads the sealed run's inputs, writes nothing the build uses): of the fresh test's commit decisions, what do the shipped femto, vertex 7 and the open cube (the femto answers where it does not refuse, vertex 7 where it does) get right, per class?
import fs from 'node:fs';
import { unpack, predict } from '../../src/femto.mjs';
import { LANE_LABELS } from '../../src/gate.mjs';
import { feat } from '../../tools/fit-lib.mjs';
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const test = J('data/commit-test.json'), V7 = J('out/vertex7-answers.json')['commit-test'], CLS = LANE_LABELS.commit;
for (const [name, file] of [['FULL (shipped)', 'out/femtos/commit.fmt'], ['R10', 'rounds/r10/out/femtos/commit.fmt']]) {
  const m = unpack(new Uint8Array(fs.readFileSync(file))), per = Object.fromEntries(CLS.map((k) => [k, { n: 0, femtoRight: 0, refused: 0, v7Right: 0, openRight: 0, v7RightOnRefused: 0 }]));
  for (const r of test) {
    const o = predict(m, feat('commit', r.text, m.D), r.text), P = per[r.label], v7 = CLS[V7[r.id].indexOf(Math.max(...V7[r.id]))];
    P.n++; if (v7 === r.label) P.v7Right++;
    if (o === null) { P.refused++; if (v7 === r.label) { P.v7RightOnRefused++; P.openRight++; } } else if (CLS[o.top] === r.label) { P.femtoRight++; P.openRight++; }
  }
  console.log(name); for (const k of CLS) console.log(' ', k.padEnd(9), JSON.stringify(per[k]));
  const t = (f) => CLS.reduce((a, k) => a + per[k][f], 0); console.log('  total', JSON.stringify({ n: t('n'), femtoRight: t('femtoRight'), refused: t('refused'), v7Right: t('v7Right'), v7RightOnRefused: t('v7RightOnRefused'), openRight: t('openRight') }));
}
