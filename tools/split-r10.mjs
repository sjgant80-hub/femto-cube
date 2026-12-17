// split-r10.mjs — ROUND 10: splits the discovered repositories BY REPOSITORY, by a seeded rule written before any of them was mined:
//   TEST (fresh, 16): two DELIBERATELY SHIFTED streams first (C20 needs streams whose entropy level moves): the candidate with the largest share of bot-authored commits, and the
//         largest history (most commits) among the candidates — then 14 drawn at random.
//   VAL (40): drawn at random from the rest. Validation repositories are drawn from the SAME population as the test, by the same draw, so validation resembles the test.
//   TRAIN (up to 500): the rest, drawn at random. Each contributes at most 400 records, class-balanced (tools/mine-r10.mjs): balanced per repository.
import fs from 'node:fs';
function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
const r = rng(20261218);
const shuffle = (xs) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const cand = JSON.parse(fs.readFileSync('data/raw/r10/candidates.json', 'utf8'));
const bot = [...cand].sort((a, b) => b.bot - a.bot || a.repo.localeCompare(b.repo))[0];
const big = [...cand].filter((c) => c !== bot).sort((a, b) => b.commits - a.commits || a.repo.localeCompare(b.repo))[0];
const rest = shuffle(cand.filter((c) => c !== bot && c !== big).map((c) => c.repo).sort());
const test = [bot.repo, big.repo, ...rest.slice(0, 14)], val = rest.slice(14, 54), train = rest.slice(54, 554);
fs.writeFileSync('data/raw/r10/split.json', JSON.stringify({ rule: 'tools/split-r10.mjs, seed 20261218', shifted: { bot: bot.repo, botShare: bot.bot, big: big.repo, commits: big.commits }, test, val, train }, null, 1));
const langs = (xs) => { const m = {}; for (const x of xs) { const l = cand.find((c) => c.repo === x).lang; m[l] = (m[l] || 0) + 1; } return m; };
console.log('candidates', cand.length, 'test', test.length, 'val', val.length, 'train', train.length, '\nshifted', bot.repo, bot.bot, big.repo, big.commits, '\ntest langs', JSON.stringify(langs(test)), '\ntrain langs', JSON.stringify(langs(train)));
