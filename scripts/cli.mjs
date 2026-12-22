#!/usr/bin/env node
// cli.mjs — femto-cube without a browser (ROUND 13: the class mix is a setting, --mix balanced (the default, what the sealed sheet is scored on) or as-trained; vertex 7 takes its eight class offsets in the balanced setting. ROUND 11: the commit femto may REFUSE; its refusals go to vertex 7, and every run writes a receipt that --verify re-runs): the same kernels, the same shipped femtos, the same coordinator, and (optionally) vertex 7 through onnxruntime-node.
// For CI: read a repository's history (or one record per line), the project brief and the package file; write build.json and CHANGELOG.md.
//   git log -n 100 --no-merges -p --format="@@@ %an <%ae>%n%s%n%b%n@@@" > git.log
//   node scripts/cli.mjs --log git.log --brief "A Node.js command line tool …" --config package.json [--records records.txt] [--use-validator] [--v7 <dir with v7-int8.onnx and tok/> (needs `npm install onnxruntime-node`, or --ort <folder that has it>)] [--out .]
// Without --v7 the decisions the coordinator hands across keep the femto's answer (a refused one stays deferred), exactly as the page does before vertex 7 is loaded.
// The git-log parser below is the page's own (page/app.js), copied verbatim by tools when the page changes.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { unpack } from '../src/femto.mjs';
import { inspect8 } from '../src/sedenion.mjs';
import { dshapeOfEdits } from '../src/dshape.mjs';
import { runBuild, classify } from '../src/build.mjs';
import { judge, LANE_LABELS } from '../src/gate.mjs';
import { surprise, stream } from '../src/coordinator.mjs';
import { validate } from '../src/validate.mjs';
import { shiftLogits, shiftHead, negate } from '../src/calib.mjs';
const R = (f) => new URL('../' + f, import.meta.url), J = (f) => JSON.parse(fs.readFileSync(R(f), 'utf8'));
const arg = (k) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : undefined; };
const sha = (u8) => createHash('sha256').update(u8).digest('hex');
const SEALED = J('tools/sealed-r13.json'), MIX = (m, mix) => (mix === 'as-trained' ? shiftHead(m, negate(SEALED.offsets.dist)) : m); // the femto ships calibrated to a balanced class mix; as trained takes its offsets back out
if (arg('verify')) { // re-run a receipt: every commit's state, refusal and answer is recomputed from the record inside it
  const rc = JSON.parse(fs.readFileSync(arg('verify'), 'utf8')), rcr = rc.receipt || rc, m = MIX(unpack(new Uint8Array(fs.readFileSync(R('out/femtos/commit.fmt')))), (rc.receipt || rc).classMix);
  const same = rcr.models && rcr.models.commit && rcr.models.commit.sha256 === sha(fs.readFileSync(R('out/femtos/commit.fmt')));
  let ok = 0, refused = 0; for (const c of rcr.commits || []) { const o = inspect8(m, c.record); if (o && JSON.stringify(o.X) === JSON.stringify(c.X) && o.abstain === c.refused && (o.abstain || ['feat', 'fix', 'docs', 'refactor', 'test', 'chore', 'ci-build', 'perf'][o.top] === c.femto)) ok++; if (c.refused) refused++; }
  const all = (rcr.commits || []).length;
  console.log(`${same && ok === all && all > 0 ? '✓ the receipt re-runs' : '✗ the receipt does not re-run'}: ${ok} of ${all} commit states, refusals and answers reproduce exactly (${refused} refused)${same ? ', the same femto file' : ', but the femto file is not this repository\'s'}`);
  process.exit(same && ok === all && all > 0 ? 0 : 1);
}
if (process.argv.includes('--help') || (!arg('log') && !arg('records'))) { console.log('usage: node scripts/cli.mjs --log git.log | --records records.txt  --brief "<text>" --config package.json [--v7 <dir>] [--mix balanced|as-trained] [--out <dir>]   |   node scripts/cli.mjs --verify receipt.json'); process.exit(arg('log') || arg('records') ? 0 : 1); }
const BOT = /\[bot\]|dependabot|renovate|github-actions|pre-commit-ci|semantic-release|release-please|bot@|-bot\b|\bbot-/i, CCRE = /^(\w+)(?:\([^)]*\))?!?:\s+(.+)$/;
const PREFIX = /\b(feat|feature|fix|bugfix|hotfix|docs?|refactor|tests?|chore|ci|build|perf|style|revert|types|deps|release|workflow|wip)(\([^)]*\))?!?:\s*/gi;
const SKIP = /(\.(png|jpe?g|gif|ico|svg|webp|avif|bmp|woff2?|ttf|otf|eot|pdf|zip|gz|tgz|wasm|node|exe|dll|so|dylib|mp4|mp3|wav|webm|snap|map|min\.js|min\.css)$)|(lock\.ya?ml|lock\.json|\.lock|lockb)$|(^|\/)(dist|vendor|node_modules|__snapshots__)\//i;
const cleanBody = (b) => b.replace(PREFIX, '').split('\n').filter((l) => !/^(co-authored-by|signed-off-by|fixes|closes|resolves|refs?|see|cc|reviewed-by|change-id)\b/i.test(l.trim()) && !/^https?:\/\//i.test(l.trim())).join(' ').replace(/\s+/g, ' ').trim().slice(0, 160);
let ownTypes = [], ownFor = null; // the history's own Conventional-Commit types (the answers its maintainers wrote), to score the cube against
function parseGitLog(textIn) { // → records, oldest first; fills ownTypes aligned with them
  ownTypes = [];
  const commits = []; let c = null, mode = '';
  const TYPE = { feat: 'feat', feature: 'feat', fix: 'fix', bugfix: 'fix', hotfix: 'fix', docs: 'docs', doc: 'docs', refactor: 'refactor', test: 'test', tests: 'test', chore: 'chore', style: 'chore', revert: 'chore', types: 'chore', deps: 'chore', release: 'chore', ci: 'ci-build', build: 'ci-build', workflow: 'ci-build', perf: 'perf' };
  for (const line of String(textIn).replace(/\r/g, '').split('\n')) {
    if (line.startsWith('@@@ ')) { c = { author: line.slice(4), subject: null, body: [], files: [], cur: null }; commits.push(c); mode = 'subject'; continue; }
    if (!c) continue;
    if (mode === 'subject') { c.subject = line.trim(); mode = 'body'; continue; }
    if (mode === 'body') { if (line === '@@@') mode = 'patch'; else c.body.push(line); continue; }
    const dg = /^diff --git a\/(.+?) b\/(.+)$/.exec(line);
    if (dg) { c.cur = { path: dg[2], st: 'M', add: [], del: [] }; c.files.push(c.cur); continue; }
    if (!c.cur) continue;
    if (line.startsWith('new file mode')) c.cur.st = 'A'; else if (line.startsWith('deleted file mode')) c.cur.st = 'D';
    else if (line.startsWith('+++ ') || line.startsWith('--- ') || line.startsWith('@@')) continue;
    else if (line.startsWith('+')) c.cur.add.push(line.slice(1)); else if (line.startsWith('-')) c.cur.del.push(line.slice(1));
  }
  return commits.filter((x) => x.subject).reverse().map((x) => {
    const m = CCRE.exec(x.subject), subject = (m ? m[2] : x.subject).replace(/\s*\(#\d+\)\s*$/, '').trim(); ownTypes.push(m && Object.hasOwn(TYPE, m[1].toLowerCase()) ? TYPE[m[1].toLowerCase()] : null);
    const keep = (l) => l.replace(/\s+/g, ' ').trim().replace(PREFIX, '').slice(0, 72), alnum = (l) => (l.match(/[A-Za-z0-9]/g) || []).length >= 3;
    const parts = x.files.filter((f) => !SKIP.test(f.path)).slice(0, 3).map((f) => {
      const left = new Map(); for (const l of f.del) left.set(l.trim(), (left.get(l.trim()) || 0) + 1);
      const add = [], back = new Map(); for (const l of f.add) { const k = l.trim(); if ((left.get(k) || 0) > 0) { left.set(k, left.get(k) - 1); back.set(k, (back.get(k) || 0) + 1); } else if (alnum(k)) add.push('+ ' + keep(l)); }
      const del = []; for (const l of f.del) { const k = l.trim(); if ((back.get(k) || 0) > 0) { back.set(k, back.get(k) - 1); continue; } if (alnum(k)) del.push('- ' + keep(l)); }
      return { path: f.path, add, del };
    }).filter((p) => p.add.length + p.del.length);
    const diff = parts.map((p) => '[' + p.path.split('/').slice(-2).join('/') + '] ' + [...p.add.slice(0, 4), ...p.del.slice(0, Math.max(1, 4 - Math.min(p.add.length, 4)))].slice(0, 4).join(' ¦ ') + ` (+${p.add.length} -${p.del.length})`).join(' ‖ ').slice(0, 520) || '(none)';
    const files = x.files.slice(0, 12).map((f) => f.st + ' ' + f.path).join(', ') + (x.files.length > 12 ? ` (+${x.files.length - 12} more)` : '');
    return [subject, 'files: ' + (files || '(none)'), 'body: ' + (cleanBody(x.body.join('\n')) || '(none)'), 'by: ' + (BOT.test(x.author) ? 'bot' : 'human'), 'labels: (none)', 'issue: (none)', 'diff: ' + diff, 'dshape: ' + dshapeOfEdits(x.files.filter((f) => !SKIP.test(f.path)).slice(0, 3).map((f) => ({ path: f.path, rem: f.del, add: f.add })))].join(' ␟ ');
  });
}

const models = Object.fromEntries(['commit', 'scaffold', 'config'].map((l) => [l, unpack(new Uint8Array(fs.readFileSync(R(`out/femtos/${l}.fmt`))))]));
const mix = arg('mix') === 'as-trained' ? 'as-trained' : 'balanced'; models.commit = MIX(models.commit, mix);
const taus = J('out/taus.json'), CD = J('out/coordinator.json');
const changes = arg('log') ? parseGitLog(fs.readFileSync(arg('log'), 'utf8')) : fs.readFileSync(arg('records'), 'utf8').split('\n').map((x) => x.trim()).filter(Boolean);
const task = { brief: arg('brief') || '', config: arg('config') ? fs.readFileSync(arg('config'), 'utf8') : '', changes };
// the coordinator over THIS history, oldest first, as the page runs it
const seamed = models.commit.sed === 1; // the sedenion femto refuses by itself: its refusals are the hand-off to vertex 7; an older femto is handed over by the online entropy coordinator
const live = seamed ? null : stream(changes.map((c) => surprise(models.commit, c)), { prior: CD.prior.commit, k: CD.k, W: CD.W });
const plan = changes.map((c, i) => { const o = classify('commit', models.commit, c), ins = seamed ? inspect8(models.commit, c) : null; return { lane: 'commit', text: c, go: judge('commit', c, o, taus.commit).verdict !== 'ACCEPT' || (live ? live[i].route : false), h: live ? live[i].h : NaN, thr: live ? live[i].thr : NaN, femto: o ? o.label : null, refused: !!(ins && ins.abstain), ins, doubt: ins ? (ins.doubt !== null ? 1 / (1 + Math.exp(-ins.doubt)) : ins.shadow2 / (ins.lit2 + ins.shadow2 + 1e-12)) : null }; }); // the doubt head's probability that the answer is wrong (round 12); a round-11 file has no head: the shadow's share of the state
{ const o = classify('scaffold', models.scaffold, task.brief), s = stream([surprise(models.scaffold, task.brief)], { prior: CD.prior.scaffold, k: CD.k, W: CD.W })[0]; plan.push({ lane: 'scaffold', text: task.brief, go: judge('scaffold', task.brief, o, taus.scaffold).verdict !== 'ACCEPT' || s.route, h: s.h, thr: s.thr, femto: o ? o.label : null }); }
const hand = { commit: [] }; let v7note = 'vertex 7 not loaded: handed-over decisions keep the femto\'s answer';
if (arg('v7')) {
  const ort = arg('ort') ? (await import('node:module')).createRequire(arg('ort').replace(/\/?$/, '/'))('onnxruntime-node') : await import('onnxruntime-node'), { makeTokenizer } = await import('../src/bpe.mjs'), dir = arg('v7');
  const tok = makeTokenizer(JSON.parse(fs.readFileSync(dir + '/tok/vocab.json', 'utf8')), fs.readFileSync(dir + '/tok/merges.txt', 'utf8')), sess = await ort.InferenceSession.create(dir + '/v7-int8.onnx');
  const MAX = { commit: 288, scaffold: 64 };
  for (let i = 0; i < plan.length; i++) { const p = plan[i]; if (!p.go) continue;
    const ids = tok.encode(p.text, MAX[p.lane]), res = await sess.run({ input_ids: new ort.Tensor('int64', BigInt64Array.from(ids.map(BigInt)), [1, ids.length]), attention_mask: new ort.Tensor('int64', new BigInt64Array(ids.length).fill(1n), [1, ids.length]) });
    const z = Array.from(res[p.lane].data), sh = shiftLogits(z, p.lane === 'commit' && mix === 'balanced' ? SEALED.offsets.v7 : null); // vertex 7's eight class offsets (src/calib.mjs) in the balanced setting
    const a = { label: LANE_LABELS[p.lane][sh.top], p: sh.p, margin: sh.margin }; if (p.lane === 'commit') hand.commit[i] = a; else hand.scaffold = a; }
  v7note = 'vertex 7 ran on this machine (int8 ONNX, onnxruntime-node)';
}
let r = runBuild(task, models, taus, hand); const out = arg('out') || '.', corrected = {};
const cfgStep = r.steps.find((s) => s.lane === 'config');
if (cfgStep && cfgStep.verdict !== 'ACCEPT' && task.config) { const v = validate(task.config);
  if (process.argv.includes('--use-validator')) { hand.config = { label: v, p: 1, margin: 1 }; corrected.config = v; r = runBuild(task, models, taus, hand); }
  else console.log(`the gate refused the package-file femto; the exact validator says "${v}": add --use-validator to accept it`); }
const release = r.artifacts ? r.artifacts.release : { bump: 'deferred', changelog: '' };
const build = { brief: task.brief, changes, decisions: r.steps.map((s, i) => ({ step: s.step, label: s.out ? s.out.label : null, gate: s.verdict, settledBy: s.by, femto: plan[i] ? plan[i].femto : null, refused: plan[i] && plan[i].refused ? true : undefined, doubt: plan[i] && Number.isFinite(plan[i].doubt) ? +plan[i].doubt.toFixed(4) : undefined, entropy: plan[i] && Number.isFinite(plan[i].h) ? +plan[i].h.toFixed(4) : null, threshold: plan[i] && Number.isFinite(plan[i].thr) ? +plan[i].thr.toFixed(4) : null })), coordinator: { k: CD.k, W: CD.W, vertex7: v7note }, correctedByYou: corrected, files: r.artifacts ? r.artifacts.files : [], release, manifest: r.artifacts ? r.artifacts.manifest : null, complete: r.complete };
const own = arg('log') && ownTypes.length === changes.length ? ownTypes : null, ownN = own ? own.filter(Boolean).length : 0, ownK = own ? own.filter((t, i) => t && r.answers.types[i] === t).length : 0;
const CLSN = ['feat', 'fix', 'docs', 'refactor', 'test', 'chore', 'ci-build', 'perf'], seenC = CLSN.filter((c) => own && own.includes(c)), ownMacro = own && seenC.length ? seenC.reduce((a, c) => a + own.filter((t, i) => t === c && r.answers.types[i] === c).length / own.filter((t) => t === c).length, 0) / seenC.length : null; // the mean of the per-class recalls: what the class mix setting trades against overall accuracy
if (own) build.againstYourPrefixes = { matched: ownK, of: ownN, classBalanced: ownMacro === null ? null : +ownMacro.toFixed(4), classMix: mix };
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(out + '/build.json', JSON.stringify(build, null, 2) + '\n');
fs.writeFileSync(out + '/CHANGELOG.md', '# Changelog\n\nRelease: ' + release.bump + '\n\n' + (release.changelog || '(no accepted change types)') + '\n');
if (!arg('config')) console.log('no --config given: the package file is empty, so it reads as bad-json and the release bump is on hold');
const handed = plan.filter((p) => p.go).length, refusedN = plan.filter((p) => p.refused).length;
if (seamed) { // the receipt: the femto files' hashes, the tolerance, and every commit's exact state, so --verify can re-run it
  const mh = Object.fromEntries(['commit', 'scaffold', 'config'].map((l) => { const b = fs.readFileSync(R(`out/femtos/${l}.fmt`)); return [l, { bytes: b.length, sha256: sha(b) }]; }));
  const rec = { what: 'femto-cube receipt', round: 13, classMix: mix, models: mh, tolerance: models.commit.tol, tolerance_of: 65536, reader: Array.from(models.commit.a), stateScale: models.commit.S, task: { brief: task.brief, config: task.config }, commits: plan.filter((p) => p.lane === 'commit').map((p, i) => ({ i, record: p.text, refused: p.refused, femto: p.refused ? null : p.femto, guess: p.ins ? LANE_LABELS.commit[p.ins.top] : null, X: p.ins ? p.ins.X : null, litShare: p.ins ? +(p.ins.lit2 / (p.ins.lit2 + p.ins.shadow2 + 1e-12)).toFixed(6) : null, doubt: Number.isFinite(p.doubt) ? +p.doubt.toFixed(6) : null, settledBy: r.steps[i].by, final: r.answers.types[i] })), verify: 'node scripts/cli.mjs --verify receipt.json' };
  fs.writeFileSync(out + '/receipt.json', JSON.stringify(rec, null, 2) + '\n');
}
console.log((own ? `against your history's own prefixes: ${ownK} of ${ownN} commit types match${ownMacro === null ? '' : ' (class-balanced ' + (100 * ownMacro).toFixed(1) + ' %)'}, class mix ${mix} · ` : '') + `${changes.length} commits read · ${seamed ? refusedN + ' refused by the femto\'s own seam · ' : ''}${plan.length - handed} decisions settled by the femtos, ${handed} handed to vertex 7 (${v7note}) · release: ${release.bump} · complete: ${r.complete} → ${out}/build.json, ${out}/CHANGELOG.md${seamed ? ', ' + out + '/receipt.json' : ''}`);
