// emit.mjs — the deterministic vertices: template (3), semver (5), manifest (6), assemble (7). Plain tables and rules, no model.
import { LANE_LABELS } from './gate.mjs';

export const FILES = Object.freeze({
  'python-cli': ['pyproject.toml', 'src/app/__main__.py', 'src/app/cli.py', 'tests/test_cli.py', 'README.md'],
  'python-lib': ['pyproject.toml', 'src/lib/__init__.py', 'src/lib/core.py', 'tests/test_core.py', 'README.md'],
  'python-api': ['pyproject.toml', 'app/main.py', 'app/routes.py', 'tests/test_routes.py', 'README.md'],
  'node-cli': ['package.json', 'bin/cli.js', 'src/index.js', 'test/cli.test.js', 'README.md'],
  'node-lib': ['package.json', 'src/index.js', 'src/index.d.ts', 'test/index.test.js', 'README.md'],
  'node-api': ['package.json', 'src/server.js', 'src/routes.js', 'test/routes.test.js', 'README.md'],
  'react-spa': ['package.json', 'index.html', 'src/main.jsx', 'src/App.jsx', 'README.md'],
  'static-site': ['index.html', 'style.css', 'about.html', 'README.md'],
});
export const MANIFEST_FILE = Object.freeze({ 'python-cli': 'pyproject.toml', 'python-lib': 'pyproject.toml', 'python-api': 'pyproject.toml', 'node-cli': 'package.json', 'node-lib': 'package.json', 'node-api': 'package.json', 'react-spa': 'package.json', 'static-site': 'index.html' });

/** changelog(types) → one line per commit type present, in the canonical order, with its count */
export function changelog(types) {
  const list = Array.isArray(types) ? types : [];
  return LANE_LABELS.commit.filter((t) => list.includes(t)).map((t) => `- ${t}: ${list.filter((x) => x === t).length}`).join('\n');
}

/** template(scaffold, types) → the file list for a scaffold, plus a CHANGELOG.md built from the commit types; null for an unknown scaffold */
export function template(scaffold, types) {
  if (!Object.hasOwn(FILES, scaffold)) return null;
  const files = FILES[scaffold];
  return [...files.map((path) => ({ path })), { path: 'CHANGELOG.md', body: changelog(types) }];
}

/** bump(types, defect) → 'hold' (config defective) | 'minor' (a feat) | 'patch' (a fix or perf) | 'none' */
export function bump(types, defect) {
  const list = Array.isArray(types) ? types : [];
  if (defect !== 'ok') return 'hold';
  if (list.includes('feat')) return 'minor';
  if (list.includes('fix') || list.includes('perf')) return 'patch';
  return 'none';
}

/** manifest(scaffold, defect) → the manifest vertex's record */
export function manifest(scaffold, defect) {
  if (!Object.hasOwn(MANIFEST_FILE, scaffold)) return null;
  const file = MANIFEST_FILE[scaffold];
  return defect === 'ok' ? { status: 'valid', file } : { status: 'defect', file, defect };
}

/** assemble(files, release, manifest) → the finished build record */
export function assemble(files, release, man) {
  return { files: files.map((f) => f.path), release, manifest: man };
}
