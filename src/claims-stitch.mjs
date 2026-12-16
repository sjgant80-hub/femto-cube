// claims-stitch.mjs — ROUND 7. The sealed bars of the rotation-stitch and the pure judge. Written BEFORE any round-7 femto is stitched or scored;
// scripts/run-stitch.mjs feeds measured numbers in, this file says pass or FAIL. C1..C7 stay in src/claims.mjs (byte-identical to round 1) and C8..C11 in
// src/claims-fold.mjs (byte-identical to round 5). A miss stays red: nothing here is ever re-tuned after a run. Pure and total: never throws.
export const STITCH_BARS = Object.freeze({
  MARGIN: 12,         // decisions (3% of the 400): the same margin as C8/C9, so a coin-flip difference is not a finding
  CTRL_MIN: 0.9,      // a control must have at least 90% of the stitch's bytes ...
  CTRL_MAX: 1.15,     // ... and at most 115%: the comparison is at about equal bytes
});

const num = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : NaN);

/** evaluateStitch(m) → [{ id, pass, value, bar, claim }] for C12, C13.
 *  m = { stitch: { correct, bytes }, voteViews: { correct, bytes }, identity: { correct, bytes } } — all on the same 400 sealed decisions, the SAME three members per lane
 *  (the same views, the same femtos): they differ only in WHERE the members are combined. */
export function evaluateStitch(m) {
  const x = m && typeof m === 'object' ? m : {};
  const s = x.stitch || {}, v = x.voteViews || {}, i = x.identity || {};
  const sb = num(s.bytes);
  const fair = (b) => { const nb = num(b); return Number.isFinite(sb) && sb > 0 && nb >= sb * STITCH_BARS.CTRL_MIN && nb <= sb * STITCH_BARS.CTRL_MAX; };
  const dVote = num(s.correct) - num(v.correct), dId = num(s.correct) - num(i.correct);
  return [
    { id: 'C12', pass: dVote >= STITCH_BARS.MARGIN && fair(v.bytes), value: dVote, bar: STITCH_BARS.MARGIN, claim: 'the rotation-stitch (members aligned by one orthogonal map each, combined in a shared latent, then decoded) gets at least 12 more of the 400 decisions right than a commit-lane vote of the SAME members reading the SAME views, at about equal bytes' },
    { id: 'C13', pass: dId >= STITCH_BARS.MARGIN && fair(i.bytes), value: dId, bar: STITCH_BARS.MARGIN, claim: 'the learned rotation is what helps: the stitch gets at least 12 more decisions right than the same shared-latent combine with the identity map instead of the rotation (same members, same decoder training), at about equal bytes' },
  ];
}
