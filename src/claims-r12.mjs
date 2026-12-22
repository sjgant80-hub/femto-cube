// claims-r12.mjs — ROUND 12. The sealed bars of the BYTE-CHEAP SEDENION LEAF and the pure judge. Written BEFORE any round-12 femto is fitted for the run, vertex 7 answers a fresh test item, or any frontier answer on the
// fresh test is read; scripts/run-r12.mjs feeds measured numbers in, this file says pass or FAIL. C1..C7 stay in src/claims.mjs (byte-identical to round 1), C1 judged on the open cube (femtos + the seam + vertex 7)
// and on the femtos alone. Round 11's five bars, re-judged at equal bytes on a fresh test (C-SHADOW now against the softmax's own doubt, not against chance), and one new:
//   C-SED     the byte-cheap sedenion leaf: the +SED femtos alone (the 16-dimensional state read through the zero-divisor, every decision answered, the leaves' weights on a coarse grid and stored by LIGHT so that
//             the same bytes hold more buckets) get at least 12 more of the 400 fresh decisions right than round 10's shipped femtos, at equal bytes (95-105 % of the swarm).
//   C-ABS     the seam is sound: over at least 20,000 fresh inputs the femto refuses exactly where the algebra says (a . X = 0 within the file's tolerance), a refusal emits no class, 0 violations; and on the sealed
//             open run every refusal is handed to vertex 7 and none is scored as the femto's wrong guess (at least one refusal happened: a femto that never refuses proves nothing).
//   C-CAUSE   the named cause of round 10: on the fresh test the shipped commit femto gets perf and refactor right-or-soundly-refused at least 20 of 30 each (round 10: perf 0, refactor 2), and neither freezes
//             (refuses under 5 % of the 240 commit decisions) nor blows up (refuses over 60 %).
//   C-SHADOW  the doubt channel beats the softmax: the doubt (a stored head over nine statistics of the forward pass: the answer's own top probability and entropy, and seven the softmax does not read, the shadow's share
//             of the state, the eight vertices' mutual information, dissent, entropy and spread) ranks the shipped femto's own errors on the 240 fresh commit decisions with AUC at least 0.70 AND above both the answer's
//             top probability and its entropy on the same decisions (round 11: 0.681 against 0.725 and 0.712).
//   C-FOLD    the vertex-is-a-cube golden fold: the +FOLD femtos alone get at least 12 more of the 400 fresh decisions right than the flat cube of the same sedenion femto (+ABS), at equal bytes.
//   C-LEAF    the named cause, bytes: a sedenion leaf of the shipped commit femto costs no more bytes a bucket than a round-10 leaf (16,867 bytes over 2,080 buckets): the file's bytes over the buckets its leaves hold.
// A miss stays red: nothing here is ever re-tuned after a run. Pure and total: never throws.
export const R12_BARS = Object.freeze({
  MARGIN: 12,         // C-SED, C-FOLD: decisions (3% of the 400), the margin of every earlier comparative bar
  EQ_MIN: 0.95,       // "equal bytes": the compared femto swarm within 95% ...
  EQ_MAX: 1.05,       // ... and 105% of the compared swarm's bytes
  INPUTS: 20000,      // C-ABS: fresh inputs checked
  EACH: 20,           // C-CAUSE: perf and refactor, each right-or-refused out of 30
  REFUSE_MIN: 0.05,   // C-CAUSE: the commit femto refuses at least 5 % of its decisions (not frozen) ...
  REFUSE_MAX: 0.6,    // ... and at most 60 % (not blown up)
  AUC_MIN: 0.7,       // C-SHADOW
  R10_BYTES: 16867,   // C-LEAF: round 10's commit femto ...
  R10_BUCKETS: 2080,  // ... held 2,080 hashed buckets
});

const num = (x) => (Number.isFinite(x) ? x : NaN); // Number.isFinite never coerces: a string, null or Infinity is not a count
const obj = (x) => (x && typeof x === 'object' ? x : {});

/** evaluateR12(m) → [{ id, pass, value, bar, claim }] for C-SED, C-ABS, C-CAUSE, C-SHADOW, C-FOLD, C-LEAF.
 *  m = { sed: { arm, ref }, abs: { inputs, violations, refusals, handed, scoredWrong }, cause: { perf, refactor, refusedShare }, shadow: { doubt, topP, entropy } (AUCs), fold: { arm, ref }, leaf: { bytes, buckets } };
 *  arm / ref = { correct, bytes } of a femto swarm (vertex 7 unloaded); perf / refactor = { n, right, refused } on the fresh test; refusedShare = the share of the 240 commit decisions the femto refuses */
export function evaluateR12(m) {
  const x = obj(m), sed = obj(x.sed), abs = obj(x.abs), cause = obj(x.cause), sh = obj(x.shadow), fold = obj(x.fold), leaf = obj(x.leaf);
  const eq = (y, ref) => num(obj(y).bytes) >= num(obj(ref).bytes) * R12_BARS.EQ_MIN && num(obj(y).bytes) <= num(obj(ref).bytes) * R12_BARS.EQ_MAX;
  const dSed = num(obj(sed.arm).correct) - num(obj(sed.ref).correct), dFold = num(obj(fold.arm).correct) - num(obj(fold.ref).correct);
  const roR = (c) => { const k = obj(c), n = num(k.n), v = num(k.right) + num(k.refused); return n >= 30 && v <= n ? v : NaN; }; // right-or-refused out of the class's 30 fresh items (more than n is not a count)
  const perf = roR(cause.perf), refactor = roR(cause.refactor), share = num(cause.refusedShare), lowest = Math.min(perf, refactor);
  const perBucket = num(leaf.buckets) >= 1 ? num(leaf.bytes) / num(leaf.buckets) : NaN; // NaN is never within a bar
  const sound = num(abs.violations) === 0 && num(abs.inputs) >= R12_BARS.INPUTS && num(abs.refusals) >= 1 && num(abs.handed) === num(abs.refusals) && num(abs.scoredWrong) === 0;
  return [
    { id: 'C-SED', pass: dSed >= R12_BARS.MARGIN && eq(sed.arm, sed.ref), value: dSed, bar: R12_BARS.MARGIN, claim: 'the byte-cheap sedenion leaf: the femtos alone, the commit femto\'s 16-dimensional state read through a zero-divisor with its leaves stored on a coarse grid by LIGHT, get at least 12 more of the 400 fresh decisions right than round 10\'s shipped femtos at equal bytes' },
    { id: 'C-ABS', pass: sound, value: num(abs.violations), bar: 0, claim: 'the seam is sound: over at least 20,000 fresh inputs the femto refuses exactly where the algebra says a . X = 0 within tolerance, every refusal is handed to vertex 7 and none is scored as a wrong guess' },
    { id: 'C-CAUSE', pass: lowest >= R12_BARS.EACH && share >= R12_BARS.REFUSE_MIN && share <= R12_BARS.REFUSE_MAX, value: lowest, bar: R12_BARS.EACH, claim: 'the named cause: the commit femto gets perf and refactor right or soundly refused on at least 20 of 30 fresh items each, without freezing (refusing under 5 %) or blowing up (over 60 %)' },
    { id: 'C-SHADOW', pass: num(sh.doubt) >= R12_BARS.AUC_MIN && num(sh.doubt) > num(sh.topP) && num(sh.doubt) > num(sh.entropy), value: num(sh.doubt), bar: R12_BARS.AUC_MIN, claim: 'the doubt channel beats the softmax: the doubt ranks the commit femto\'s own errors on the fresh test with AUC at least 0.70 and above the answer\'s own top probability and entropy' },
    { id: 'C-FOLD', pass: dFold >= R12_BARS.MARGIN && eq(fold.arm, fold.ref), value: dFold, bar: R12_BARS.MARGIN, claim: 'the vertex-is-a-cube golden fold: the folded cube gets at least 12 more of the 400 fresh decisions right than the flat cube of the same sedenion femto at equal bytes' },
    { id: 'C-LEAF', pass: perBucket <= R12_BARS.R10_BYTES / R12_BARS.R10_BUCKETS, value: perBucket, bar: R12_BARS.R10_BYTES / R12_BARS.R10_BUCKETS, claim: 'the named cause, bytes: a sedenion leaf of the shipped commit femto costs no more bytes a bucket than a round-10 leaf (16,867 bytes over 2,080 buckets)' },
  ];
}
