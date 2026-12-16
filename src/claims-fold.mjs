// claims-fold.mjs — ROUND 5. The sealed bars of the composition fold and the pure judge. Written BEFORE any round-5 femto is trained or any frontier answer is read;
// scripts/run-fold.mjs feeds measured numbers in, this file says pass or FAIL. C1..C7 stay in src/claims.mjs, byte-identical to round 1.
// A miss stays red: nothing here is ever re-tuned after a run. Pure and total: never throws.
export const FOLD_BARS = Object.freeze({
  MARGIN: 12,         // decisions (3% of the 400): "beats" means by at least this many, so a coin-flip difference is not super-additivity
  BYTES_UNDER: 1.0,   // the composed swarm may not use more bytes than the best single-femto swarm
  VOTE_MIN: 0.9,      // the vote baseline must have at least 90% of the composed swarm's bytes ...
  VOTE_MAX: 1.15,     // ... and at most 115%: the comparison is at about equal bytes, not against a starved or a lavish baseline
});

const num = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : NaN);

/** evaluateFold(m) → [{ id, pass, value, bar, claim }] for C8..C11.
 *  m = { composed: { correct, bytes }, vote: { correct, bytes }, single: { correct, bytes }, teachers: { correct } } — all on the same 400 sealed decisions. */
export function evaluateFold(m) {
  const x = m && typeof m === 'object' ? m : {};
  const c = x.composed || {}, v = x.vote || {}, s = x.single || {}, t = x.teachers || {};
  const dVote = num(c.correct) - num(v.correct), dSingle = num(c.correct) - num(s.correct), dCeil = num(c.correct) - num(t.correct);
  const cb = num(c.bytes), vb = num(v.bytes), sb = num(s.bytes);
  const equal = Number.isFinite(cb) && cb > 0 && cb <= sb * FOLD_BARS.BYTES_UNDER && vb >= cb * FOLD_BARS.VOTE_MIN && vb <= cb * FOLD_BARS.VOTE_MAX;
  return [
    { id: 'C8', pass: dVote >= FOLD_BARS.MARGIN, value: dVote, bar: FOLD_BARS.MARGIN, claim: 'the folded swarm gets at least 12 more of the 400 decisions right than the vote baseline (the same kind of femto, averaged) at about equal bytes' },
    { id: 'C9', pass: dSingle >= FOLD_BARS.MARGIN, value: dSingle, bar: FOLD_BARS.MARGIN, claim: 'the folded swarm gets at least 12 more decisions right than the best single-femto swarm (round 4\'s three femtos)' },
    { id: 'C10', pass: dCeil >= 1, value: dCeil, bar: 1, claim: 'the folded swarm beats the unshrunk GPU teachers answering directly: more decisions right than the ceiling a vote of its members cannot pass' },
    { id: 'C11', pass: equal, value: cb, bar: sb, claim: 'the comparison is fair: the folded swarm uses no more bytes than the single-femto swarm, and the vote baseline has 90% to 115% of the folded swarm\'s bytes' },
  ];
}
