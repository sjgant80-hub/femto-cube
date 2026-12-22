// frontier-items-r11.mjs — ROUND 11 (round 10's, with one thing added to what the record says: an eighth part, the shape of the change, which the femtos read too): writes the BLIND question sheet for the frontier baseline: texts and ids only, no labels.
// usage: node scripts/frontier-items.mjs <out.json>
import fs from 'node:fs';
import { loadTests } from './sheet.mjs';
const t = loadTests();
const sheet = {
  instructions: 'Answer every item with exactly one label from its lane. Return {"commit":{id:label},"scaffold":{id:label},"config":{id:label}}.',
  lanes: {
    commit: {
      question: 'What Conventional-Commit type was this change written under? Each item is ONE RECORD of everything known about the commit, in eight parts separated by the character ␟: the subject line (its type prefix was stripped), the files it touched (A added, M modified, D deleted; at most 12 are listed), the first words of the message body (any Conventional-Commit prefixes inside the body were stripped too; "(none)" = no body), who wrote it (bot or human), the labels of the pull request that landed it (labels that simply repeat a type name were removed; "(none)" = no labels or no pull request found), the titles of the issues it closes, and the diff: for at most three files, a few of the lines it added (+) and removed (-) with the counts of added and removed lines; and the shape of the change, counts measured on the full old and new text of up to three of the files it touched ("(none)" = not measured): a = lines added, d = removed, mv = lines moved (removed in one place and added in another), ws = lines that differ only in white space, rn = lines that differ from their partner in one or two identifiers (a rename), rr = identifier pairs renamed in at least two lines, nm = lines that differ only in a number, cm = comment lines, im = import lines, sa / sd = definitions added / removed, hp / hn = lines with a performance word (cache, batch, lazy, alloc, ...) added / removed, bn = files on a benchmark path, ht = files on a hot-path directory, n = files read, big = 1 when a file was too long to diff in order. Use all eight parts; recover the type.',
      labels: { feat: 'a new feature', fix: 'a bug fix', docs: 'documentation only', refactor: 'restructuring without behaviour change', test: 'tests', chore: 'maintenance: deps, release, style/format, revert, types, misc', 'ci-build': 'CI config, build system, workflows', perf: 'performance improvement' },
    },
    scaffold: {
      question: 'Which project scaffold should this brief get?',
      labels: { 'python-cli': 'python command-line tool', 'python-lib': 'python importable library/package', 'python-api': 'python HTTP/REST/GraphQL backend service', 'node-cli': 'node/javascript/typescript command-line tool', 'node-lib': 'node/javascript/typescript importable npm library', 'node-api': 'node/javascript/typescript HTTP backend service', 'react-spa': 'React single-page front end', 'static-site': 'static website: plain HTML/CSS or a static site generator' },
    },
    config: {
      question: 'This is the text of a package.json-style file. Report the FIRST defect found, checking in this order: (1) not parseable as a JSON object -> bad-json; (2) no "name" key -> no-name; (3) name not a valid npm package name (string, <=214 chars, lowercase, no spaces, must not start with . or _, optional @scope/) -> bad-name; (4) no "version" key -> no-version; (5) version not a valid semantic version string like 1.2.3 or 1.2.3-beta.1 -> bad-version; (6) "scripts" present but not an object of strings -> bad-scripts; (7) "dependencies"/"devDependencies" present but not an object of strings -> bad-deps; (8) "type" present but not "module" or "commonjs" -> bad-type; otherwise ok.',
      labels: { ok: 'no defect', 'bad-json': '', 'no-name': '', 'bad-name': '', 'no-version': '', 'bad-version': '', 'bad-scripts': '', 'bad-deps': '', 'bad-type': '' },
    },
  },
  items: {
    commit: t.commit.map((x) => ({ id: x.id, text: x.text })),
    scaffold: t.scaffold.map((x) => ({ id: x.id, text: x.text })),
    config: t.config.map((x) => ({ id: x.id, text: x.text })),
  },
};
fs.writeFileSync(process.argv[2] || 'frontier-items.json', JSON.stringify(sheet));
console.log('items', t.commit.length, t.scaffold.length, t.config.length);
