// gate.mjs — the CENTRE of the cube: the verify-node. Every femto output is judged here before anything downstream may use it.
// Rule (Gary W. Floyd, ThunderStruck Service LLC — DSI / NEXUS: the maker is never the verifier; any finding refuses):
// the femto MAKES a label, this file CHECKS it with things the femto does not share — a confidence floor, a closed label set,
// and for two lanes an independent deterministic check (the exact config validator; a python-vs-javascript contradiction scan).
// Pure and total: never throws. judge(lane, input, out, tau) → { verdict: 'ACCEPT' | 'REJECT', findings: [...] }
import { validate } from './validate.mjs';

export const LANE_LABELS = Object.freeze({
  commit: Object.freeze(['feat', 'fix', 'docs', 'refactor', 'test', 'chore', 'ci-build', 'perf']),
  scaffold: Object.freeze(['python-cli', 'python-lib', 'python-api', 'node-cli', 'node-lib', 'node-api', 'react-spa', 'static-site']),
  config: Object.freeze(['ok', 'bad-json', 'no-name', 'bad-name', 'no-version', 'bad-version', 'bad-scripts', 'bad-deps', 'bad-type']),
});

const PY = /\b(python|pip|pypi|flask|fastapi|django|pydantic|uvicorn|pytest|pipx|argparse|typer)\b/i;
const JS = /\b(node|nodejs|node\.js|npm|npx|javascript|typescript|express|fastify|koa|react|redux|vite|jsx|tsx)\b/i;
const inUnit = (x) => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= 1;

/** judge(lane, input, out, tau) — out = { label, p, margin }; tau = the lane's confidence floor on the margin (default 0) */
export function judge(lane, input, out, tau = 0) {
  const labels = LANE_LABELS[lane];
  if (!labels) return { verdict: 'REJECT', findings: ['unknown-lane'] };
  const findings = [];
  if (!out || typeof out !== 'object' || !labels.includes(out.label) || !inUnit(out.p) || !inUnit(out.margin)) {
    return { verdict: 'REJECT', findings: ['malformed-output'] };
  }
  if (out.margin < tau) findings.push('low-margin');
  if (lane === 'config' && validate(input) !== out.label) findings.push('oracle-disagrees');
  if (lane === 'scaffold') {
    const text = String(input);
    const py = PY.test(text), js = JS.test(text);
    if (out.label.startsWith('python') && js && !py) findings.push('language-contradiction');
    if (!out.label.startsWith('python') && py && !js) findings.push('language-contradiction');
  }
  return { verdict: findings.length ? 'REJECT' : 'ACCEPT', findings };
}
