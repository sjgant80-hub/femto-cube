// split-r13.mjs — ROUND 13: the FRESH SEALED TEST repositories, drawn by a seeded rule written before any of them is mined: 16 repositories from the 1,832 that qualified in round 10
// (tools/discover-r10.mjs: >= 60% Conventional-Commit subjects, >= 500 commits, not a fork, not archived, none in rounds 1-9) and in NEITHER round 10's training, validation or test split NOR round 11's or round 12's fresh test.
// Round 10's 556 repositories keep their roles (training, validation, frozen test); round 11's and round 12's 16 test repositories become frozen secondary checks (data/r11-commit-test.json, data/r12-commit-test.json).
import fs from 'node:fs';
function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
const r = rng(20261223);
const shuffle = (xs) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const cand = JSON.parse(fs.readFileSync('data/raw/r10/candidates.json', 'utf8')), s10 = JSON.parse(fs.readFileSync('data/raw/r10/split.json', 'utf8')), s11 = JSON.parse(fs.readFileSync('data/raw/r11/split.json', 'utf8')), s12 = JSON.parse(fs.readFileSync('data/raw/r12/split.json', 'utf8'));
const used = new Set([...s10.train, ...s10.val, ...s10.test, ...s11.test, ...s12.test]);
const free = cand.map((c) => c.repo).filter((x) => !used.has(x)).sort();
const test = shuffle(free).slice(0, 16);
fs.mkdirSync('data/raw/r13', { recursive: true });
fs.writeFileSync('data/raw/r13/split.json', JSON.stringify({ rule: 'tools/split-r13.mjs, seed 20261223: 16 of the qualified repositories outside round 10\'s split and round 11\'s and round 12\'s fresh tests', free: free.length, test }, null, 1));
console.log('free', free.length, 'test', test.join(' '));
