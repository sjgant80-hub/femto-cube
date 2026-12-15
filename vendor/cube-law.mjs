// cube-law.mjs — PARTS INSIDE PARTS, MADE THEN VERIFIED (8 Dec 2026, recurse fold §M; Simon: "apply konomi substrate
// and all garys papers dsi to how we build ... femtollm substrate cubes in cubes").
// The parts library (parts-law.mjs) stores parts flat: one key per text. This law gives a build its shape. A build is a
// CUBE: up to eight vertices (part keys: its idea, kernel, test, README, shipped url, and the cubes it reused) and one
// centre that resolves it (its gate). A vertex may itself be a cube, so a part reused inside a part brings everything
// inside it, credits included. The shape (eight vertices, one resolving centre, cubes nested in cubes) is the Konomi
// architecture's cube, created by Thomas Frumkin; the estate builds WITH it.
// Made then verified draws on Gary W. Floyd, Lumiea Systems Research Division — ThunderStruck Service LLC — "NEXUS —
// Distributed Synthetic Intelligence: Architecture, Ethics, and the GEP-Native Mind," 2026 (the model makes, the store
// remembers; nothing a maker sends is retained on its word), and on his "From GEP Stabilization to Dual-Map Ethical
// Reasoning," Derivation v0.2 (one severe finding blocks whatever else passed; PENDING is a verdict). The reuse bands
// (keep at 0.7 and over, flag from 0.5, drop under) are the wake-review thresholds of his "Dream State Architecture:
// GEP-Guided Memory Consolidation and Entropy Regulation in Artificial Consciousness Systems," 2025.
// Pure and total: no file, no network, no clock (now is passed in), never throws.
import { createHash } from 'node:crypto';

export const VERTICES = 8;
export const DEPTH_MAX = 12;
export const REUSE = 0.7;
export const HINT = 0.5;
export const WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
export const STATES = Object.freeze(['provisional', 'retained', 'pending', 'refused']);

const HEX = /^[0-9a-f]{64}$/;

/** isKey(k) → true for a part key: 64 lower-case hex characters (parts-law key() makes these) */
export function isKey(k) {
  return typeof k === 'string' && HEX.test(k);
}

/** cubeId(vertices) → the cube's content address: SHA-256 of its vertex keys, de-duplicated and sorted (order-free) */
export function cubeId(vertices) {
  const keys = [...new Set(Array.isArray(vertices) ? vertices : [])].sort();
  return createHash('sha256').update('cube:' + keys.join(',')).digest('hex');
}

const cleanCredits = (xs) => [...new Set((Array.isArray(xs) ? xs : []).filter((x) => typeof x === 'string').map((x) => x.trim()).filter(Boolean))].sort();

/** isCube(c) → true only for a record whose id RE-DERIVES from its own vertices (a stored id is a claim, never trusted) */
export function isCube(c) {
  if (!c || typeof c !== 'object' || !Array.isArray(c.vertices) || !Array.isArray(c.credits)) return false;
  if (!c.vertices.length || c.vertices.length > VERTICES || !c.vertices.every(isKey)) return false;
  return c.credits.every((x) => typeof x === 'string') && STATES.includes(c.state) && c.id === cubeId(c.vertices);
}

// the store is an append-only list: the LAST valid record for an id is that cube's current state
function index(cubes) {
  const m = new Map();
  for (const c of Array.isArray(cubes) ? cubes : []) if (isCube(c)) m.set(c.id, c);
  return m;
}

const no = (why) => ({ ok: false, why });

/** seal({ vertices, credits, generator, at }) → { ok: true, cube } or { ok: false, why }.
 *  Every cube is born PROVISIONAL, whoever made it: a maker cannot promote its own work. */
export function seal(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const v = Array.isArray(r.vertices) ? r.vertices : [];
  if (!v.length) return no('a cube needs at least one vertex');
  if (v.length > VERTICES) return no('more than eight vertices: nest a cube inside it, never flatten');
  if (!v.every(isKey)) return no('every vertex must be a part key (64 hex)');
  const keys = [...new Set(v)].sort();
  if (keys.length !== v.length) return no('a vertex is counted twice');
  if (typeof r.generator !== 'string' || !r.generator.trim()) return no('name what made it');
  return { ok: true, cube: {
    id: cubeId(keys), vertices: keys, credits: cleanCredits(r.credits), generator: r.generator.trim(),
    state: 'provisional', why: 'made, not yet verified', verifier: null, verifiedAt: null,
    at: Number.isFinite(r.at) ? r.at : 0,
  } };
}

/** verify(cube, evidence, cubes) → { ok: true, cube } with the state decided, or { ok: false, why } for a non-cube.
 *  evidence = { findings: [], verifier, tests: 'pass', killed, total, at }. Checked in this order, and no check makes
 *  up for another: no privacy scan on record → provisional · any finding → REFUSED · the verifier is the maker or
 *  unnamed → provisional · tests not passing → provisional · not every mutant killed (or none run) → provisional ·
 *  a vertex that is a cube in the store and not retained → PENDING · otherwise RETAINED, dated by evidence.at.
 *  A vertex the store does not know as a cube is a leaf part: this cube's own gate is its proof. */
export function verify(cube, evidence, cubes) {
  if (!isCube(cube)) return no('not a cube');
  const e = evidence && typeof evidence === 'object' ? evidence : {};
  const store = index(cubes);
  const out = (state, why) => ({ ok: true, cube: { ...cube, state, why, verifier: null, verifiedAt: null } });
  if (!Array.isArray(e.findings)) return out('provisional', 'no privacy scan on record: a check that did not run is not a pass');
  if (e.findings.length > 0) return out('refused', 'refused: ' + e.findings.map(String).join('; '));
  if (typeof e.verifier !== 'string' || !e.verifier.trim() || e.verifier.trim() === cube.generator) {
    return out('provisional', 'the maker cannot pass its own work: name an independent verifier');
  }
  if (e.tests !== 'pass') return out('provisional', 'its tests did not pass');
  if (!(Number.isInteger(e.total) && e.total > 0 && e.killed === e.total)) {
    return out('provisional', 'the gate is not clean: ' + String(e.killed) + ' of ' + String(e.total) + ' killed');
  }
  for (const k of cube.vertices) {
    const child = store.get(k);
    if (child && child.state !== 'retained') return out('pending', 'waits on a cube inside it: ' + k.slice(0, 12));
  }
  return { ok: true, cube: {
    ...cube, state: 'retained', why: 'verified by ' + e.verifier.trim() + ', ' + e.total + ' of ' + e.total + ' killed',
    verifier: e.verifier.trim(), verifiedAt: Number.isFinite(e.at) ? e.at : null,
  } };
}

/** fresh(cube, now, windowMs) → 'green' only for a retained cube verified within the window (both ends inclusive);
 *  'unknown' for anything else, an undated green and a verification from the future included */
export function fresh(cube, now, windowMs) {
  const w = Number.isFinite(windowMs) && windowMs > 0 ? windowMs : WINDOW_MS;
  if (!isCube(cube) || cube.state !== 'retained' || !Number.isFinite(cube.verifiedAt) || !Number.isFinite(now)) return 'unknown';
  const age = now - cube.verifiedAt;
  return age >= 0 && age <= w ? 'green' : 'unknown';
}

/** band(score) → 'reuse' at REUSE and over, 'hint' from HINT, else 'none'; a non-finite score is 'none' */
export function band(score) {
  if (!Number.isFinite(score)) return 'none';
  if (score >= REUSE) return 'reuse';
  if (score >= HINT) return 'hint';
  return 'none';
}

/** expand(id, cubes) → { ok: true, keys, credits, depth } — every part inside the cube, cubes nested in cubes, and every
 *  credit carried anywhere inside it (both sorted, unique); depth 0 = only leaves. Refused past DEPTH_MAX. */
export function expand(id, cubes) {
  const store = index(cubes);
  if (!store.has(id)) return no('no such cube in the store');
  const keys = new Set(), credits = new Set();
  let level = [id], depth = 0;
  while (level.length) {
    if (depth > DEPTH_MAX) return no('nested deeper than ' + DEPTH_MAX + ' cubes: refused');
    const next = new Set();
    for (const cid of level) {
      const c = store.get(cid);
      c.credits.forEach((x) => credits.add(x));
      for (const k of c.vertices) { keys.add(k); if (store.has(k)) next.add(k); }
    }
    level = [...next];
    depth++;
  }
  return { ok: true, keys: [...keys].sort(), credits: [...credits].sort(), depth: depth - 1 };
}

const stamp = (c) => (Number.isFinite(c.verifiedAt) ? c.verifiedAt : -Infinity);
const WHY = Object.freeze({
  rerun: 'verified, but longer ago than the window: re-run its tests first',
  'reuse-whole': 'the exact part, verified and fresh',
  reuse: 'near and verified: reuse it, do not rewrite it',
  hint: 'related and verified: show it as a hint only',
});

/** plan(hits, cubes, now, windowMs) → { rung, steps, credits, creditsIfUsed } for the builder, from parts-law rank() hits.
 *  Each hit is held to the freshest RETAINED cube that has it as a vertex (a tie keeps the earlier record):
 *  skip — no verified build holds it, it is too far (band none), or its cube nests too deep ·
 *  rerun — its cube's green is older than the window: re-run that cube's tests before reusing it ·
 *  reuse-whole — the exact part, fresh: no model call is needed for it · reuse — near (band reuse), into the prompt ·
 *  hint — nearer than HINT only, into the prompt labelled as a hint.
 *  rung 'no-model' when any step is reuse-whole, else 'ladder' (start at the model ladder's bottom rung).
 *  credits = every credit inside the cubes reused whole or reused (carry them); creditsIfUsed = the rest, from hints and
 *  reruns, carried only if the build ends up using them. */
export function plan(hits, cubes, now, windowMs) {
  const store = index(cubes);
  const all = [...store.values()];
  const steps = [], used = new Set(), maybe = new Set();
  for (const h of Array.isArray(hits) ? hits : []) {
    if (!h || typeof h !== 'object' || !isKey(h.key)) continue;
    let best = null;
    for (const c of all) if (c.state === 'retained' && c.vertices.includes(h.key) && (best === null || stamp(c) > stamp(best))) best = c;
    const near = h.exact === true ? 'reuse' : band(h.score);
    if (!best) { steps.push({ key: h.key, act: 'skip', why: 'no verified build holds this part', cube: null }); continue; }
    if (near === 'none') { steps.push({ key: h.key, act: 'skip', why: 'too far to reuse', cube: best.id }); continue; }
    const inside = expand(best.id, cubes);
    if (!inside.ok) { steps.push({ key: h.key, act: 'skip', why: inside.why, cube: best.id }); continue; }
    const act = fresh(best, now, windowMs) !== 'green' ? 'rerun' : h.exact === true ? 'reuse-whole' : near === 'reuse' ? 'reuse' : 'hint';
    for (const x of inside.credits) (act === 'hint' || act === 'rerun' ? maybe : used).add(x);
    steps.push({ key: h.key, act, why: WHY[act], cube: best.id });
  }
  return {
    rung: steps.some((s) => s.act === 'reuse-whole') ? 'no-model' : 'ladder',
    steps,
    credits: [...used].sort(),
    creditsIfUsed: [...maybe].filter((x) => !used.has(x)).sort(),
  };
}
