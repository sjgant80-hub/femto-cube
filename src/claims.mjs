// claims.mjs — the SEALED bars and the pure judge. The bars are written here BEFORE any femto is trained or any frontier answer is read;
// scripts/run.mjs feeds measured numbers in, this file says pass or FAIL. A miss stays red: nothing here is ever re-tuned after a run.
// Pure and total: never throws.
export const BARS = Object.freeze({
  C1_RATIO: 0.85,        // swarm decisions right >= 85% of the frontier model's, on the same 400 decisions
  C2_RATIO: 0.70,        // whole builds finished exactly right >= 70% of the frontier model's
  C4_EACH_BYTES: 20000,  // each femto, packed
  C4_TOTAL_BYTES: 48000, // all three
});

const ratio = (a, b) => a / b; // a zero or missing denominator gives Infinity / NaN, which the isFinite guards below refuse
const num = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : NaN);

/** evaluate(m) → [{ id, pass, value, bar, claim }] for C1..C7 */
export function evaluate(m) {
  const x = m && typeof m === 'object' ? m : {};
  const s = x.swarm || {}, f = x.frontier || {}, g = x.gate || {}, d = x.distill || {}, c = x.cube || {};
  const sizes = Array.isArray(x.sizes) ? x.sizes.map(num) : [];
  const c1 = ratio(num(s.correct) / num(s.total), num(f.correct) / num(f.total));
  const c2 = ratio(num(s.strict) / num(s.builds), num(f.strict) / num(f.builds));
  const sizeTotal = sizes.reduce((a, b) => a + b, 0);
  const c5 = x.noNetwork === true && x.deterministic === true;
  const retained = c.state === 'retained';
  return [
    { id: 'C1', pass: Number.isFinite(c1) && c1 >= BARS.C1_RATIO, value: c1, bar: BARS.C1_RATIO, claim: 'the swarm gets at least 85% as many of the 400 build decisions right as the frontier model' },
    { id: 'C2', pass: Number.isFinite(c2) && c2 >= BARS.C2_RATIO, value: c2, bar: BARS.C2_RATIO, claim: 'the swarm finishes at least 70% as many whole builds exactly right as the frontier model' },
    { id: 'C3', pass: num(g.accAccepted) >= num(g.accRaw) && g.configSilentWrong === 0, value: num(g.accAccepted) - num(g.accRaw), bar: 0, claim: 'what the gate accepts is at least as accurate as the raw femtos, and the config lane accepts zero wrong answers' },
    { id: 'C4', pass: sizes.length === 3 && sizes.every((b) => b > 0 && b <= BARS.C4_EACH_BYTES) && sizeTotal <= BARS.C4_TOTAL_BYTES, value: sizeTotal, bar: BARS.C4_TOTAL_BYTES, claim: 'each femto is at most 20 KB packed and all three together at most 48 KB' },
    { id: 'C5', pass: c5, value: c5 ? 1 : 0, bar: 1, claim: 'the page makes no network call and the same sheet gives byte-identical output twice: zero marginal cost after training' },
    { id: 'C6', pass: num(d.dist) >= num(d.hard), value: num(d.dist) - num(d.hard), bar: 0, claim: 'femtos distilled from the GPU teachers are at least as accurate (mean over the three lanes, held-out test) as femtos trained on hard labels alone' },
    { id: 'C7', pass: retained && c.topologyOk === true && c.addressOk === true, value: retained ? 1 : 0, bar: 1, claim: 'the cube-law verifier retains the cube; 8 vertices, 12 cube edges; its address folds and unfolds exactly' },
  ];
}
