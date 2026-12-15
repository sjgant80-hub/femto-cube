// router.mjs — the 12 EDGES of the cube: a DETERMINISTIC router. No model, no LLM, no search: a fixed table of typed wires.
// Cube shape = Thomas Frumkin's Konomi cube: 8 vertices (3-bit ids), 12 edges (vertex pairs that differ in exactly one bit),
// one gate at the centre (gate.mjs). A payload may only travel an edge whose declared kind it matches.
// Pure and total: never throws.
export const VERTICES = Object.freeze(['featurize', 'femto-commit', 'femto-scaffold', 'template', 'femto-config', 'semver', 'manifest', 'assemble']);

// [from, to, kind] — kind is what that wire carries
export const EDGES = Object.freeze([
  [0, 1, 'texts'], [0, 2, 'text'], [0, 4, 'text'],
  [1, 3, 'labels'], [1, 5, 'labels'], [2, 3, 'label'], [2, 6, 'label'],
  [4, 5, 'label'], [4, 6, 'label'],
  [3, 7, 'files'], [5, 7, 'release'], [6, 7, 'manifest'],
].map((e) => Object.freeze(e)));

const popcount = (n) => { let c = 0; for (let x = n; x; x &= x - 1) c++; return c; };
/** isCubeEdge(a, b) → true when the two vertex ids differ in exactly one bit */
export const isCubeEdge = (a, b) => Number.isInteger(a) && Number.isInteger(b) && a >= 0 && b >= 0 && a < 8 && b < 8 && popcount(a ^ b) === 1;

/** topology() → { ok, why } : eight named vertices, twelve distinct edges, every one a cube edge */
export function topology() {
  if (VERTICES.length !== 8) return { ok: false, why: 'not eight vertices' };
  if (EDGES.length !== 12) return { ok: false, why: 'not twelve edges' };
  const seen = new Set();
  for (const [a, b] of EDGES) {
    if (!isCubeEdge(a, b)) return { ok: false, why: `edge ${a}-${b} is not a cube edge` };
    const k = Math.min(a, b) + '-' + Math.max(a, b);
    if (seen.has(k)) return { ok: false, why: `edge ${k} twice` };
    seen.add(k);
  }
  return { ok: true, why: 'ok' };
}

const str = (x) => typeof x === 'string' && x.length > 0;
const KIND = {
  text: str,
  texts: (x) => Array.isArray(x) && x.length > 0 && x.every(str),
  label: str,
  labels: (x) => Array.isArray(x) && x.length > 0 && x.every(str),
  files: (x) => Array.isArray(x) && x.length > 0 && x.every((f) => f && str(f.path)),
  release: (x) => !!x && typeof x === 'object' && str(x.bump) && typeof x.changelog === 'string',
  manifest: (x) => !!x && typeof x === 'object' && str(x.status) && str(x.file),
};

/** carry(edge, payload) → { ok: true, edge: 'from>to' } | { ok: false, why }  — edge is an index 0..11 into EDGES */
export function carry(edge, payload) {
  const e = EDGES[edge];
  if (!Number.isInteger(edge) || !e) return { ok: false, why: 'no such edge' };
  if (!KIND[e[2]](payload)) return { ok: false, why: `edge ${edge} carries ${e[2]}` };
  return { ok: true, edge: `${VERTICES[e[0]]}>${VERTICES[e[1]]}` };
}
