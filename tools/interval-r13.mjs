// interval-r13.mjs — ROUND 13, A POST-RUN DIAGNOSTIC (written after the sealed run, disclosed in RESULT.md; it changes no verdict and nothing that shipped). The sealed sign tests treat the 240 commits as independent; they come from 16 repositories. This resamples the 16 REPOSITORIES (5,000 draws with replacement, seeded) and reports, for the commit lane:
//   the open cube's right answers against the frontier's (the ratio C1's commit lane rests on), and C1 pooled with the scaffold and config lanes held as measured (80 + 80 frontier, 70 + 80 open cube: the two lanes are scored per build, not per repository);
//   the open cube against round 12's product on the same commits (round 12's femto with vertex 7 as it came), the +16 of the sealed run.
// Writes out/interval-r13.json.
import fs from 'node:fs';
import { LANE_LABELS } from '../src/gate.mjs';
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8')), CLS = LANE_LABELS.commit;
const R = J('out/R13.json'), V7 = J('out/vertex7-answers.json')['commit-test'], FR = J('out/frontier.json').commit;
const open = Object.fromEntries(R.items.open.map((x) => [x.id, x.answer === x.label])), r12 = Object.fromEntries(R.items.R12.map((x) => [x.id, x]));
const v7raw = (id) => { const z = V7[id]; let b = 0; for (let k = 1; z && k < z.length; k++) if (z[k] > z[b]) b = k; return CLS[b]; };
const rows = R.items.DIST.map((x) => ({ id: x.id, repo: x.repo, open: open[x.id] ? 1 : 0, fr: FR[x.id] === x.label ? 1 : 0, r12o: (r12[x.id].refused ? v7raw(x.id) === x.label : r12[x.id].guess === x.label) ? 1 : 0 }));
const tot = (k) => rows.reduce((a, r) => a + r[k], 0);
const check = { open: tot('open'), frontier: tot('fr'), r12OpenRaw: tot('r12o') };
const repos = [...new Set(rows.map((r) => r.repo))], by = Object.fromEntries(repos.map((p) => [p, { open: 0, fr: 0, r12o: 0 }]));
for (const r of rows) { by[r.repo].open += r.open; by[r.repo].fr += r.fr; by[r.repo].r12o += r.r12o; }
let s = 20261223; const rnd = () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const N = 5000, ratio = [], pooled = [], diff = []; const LAN = { open: 70 + 80, fr: 80 + 80 };
for (let i = 0; i < N; i++) { let o = 0, f = 0, q = 0; for (let j = 0; j < repos.length; j++) { const b = by[repos[Math.floor(rnd() * repos.length)]]; o += b.open; f += b.fr; q += b.r12o; } ratio.push(o / f); pooled.push((o + LAN.open) / (f + LAN.fr)); diff.push(o - q); }
const q = (a, p) => { const b = [...a].sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(p * b.length))]; };
const out = { check, repos: repos.length, draws: N, commitRatio: { point: +(check.open / check.frontier).toFixed(6), lo: +q(ratio, 0.025).toFixed(6), hi: +q(ratio, 0.975).toFixed(6) }, c1Pooled: { point: +((check.open + LAN.open) / (check.frontier + LAN.fr)).toFixed(6), lo: +q(pooled, 0.025).toFixed(6), hi: +q(pooled, 0.975).toFixed(6), shareAbove85: +(pooled.filter((v) => v >= 0.85).length / N).toFixed(4) }, openOverR12Product: { point: check.open - check.r12OpenRaw, lo: q(diff, 0.025), hi: q(diff, 0.975), shareAbove0: +(diff.filter((v) => v > 0).length / N).toFixed(4) }, note: 'post-run diagnostic: resamples the 16 test repositories; scaffold and config lanes held as measured; the sealed claims are in out/R13.json' };
fs.writeFileSync('out/interval-r13.json', JSON.stringify(out, null, 1)); console.log(JSON.stringify(out));
