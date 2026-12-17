// claims-open.mjs — ROUND 9. The sealed bars of the OPEN cube and the pure judge. Written BEFORE any round-9 teacher is trained, any round-9 femto fitted or any frontier answer on the
// fresh test read; scripts/run-open.mjs feeds measured numbers in, this file says pass or FAIL. C1..C7 stay in src/claims.mjs (byte-identical to round 1): C1 is judged there twice, on the
// open cube (vertex 7 loaded) and on the femtos alone. C14-C18 (round 8) compared arms of a closed cube; round 9 changes the topology, so they are retired here, and C19-C22 are new.
// A miss stays red: nothing here is ever re-tuned after a run. Pure and total: never throws.
export const OPEN_BARS = Object.freeze({
  SETTLE_MIN: 0.5,   // C19: the femtos alone settle at least half of all decisions ...
  CALL_MAX: 0.5,     // ... and vertex 7 is called on at most half
  MARGIN: 12,        // C20-C22: decisions (3% of the 400), the margin of every earlier comparative bar
  EQ_MIN: 0.95,      // C21, C22: "equal bytes" = the compared femto swarm within 95% ...
  EQ_MAX: 1.05,      // ... and 105% of the open cube's bytes
});

const num = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : NaN);

/** evaluateOpen(m) → [{ id, pass, value, bar, claim }] for C19..C22.
 *  m = { decisions, femto, calls, bes, fixed, sub, flat, diff, nodiff }: decisions = how many decisions the sheet has; femto = how many the femtos settled alone; calls = how many went to vertex 7;
 *  bes / fixed = { correct } of the open swarm with the regulated (online BES) and the validation-fixed hand-off threshold; sub / flat = { correct, bytes } of the femto swarm (vertex 7
 *  unloaded) with the files SUB-CUBE and with ONE flat files vertex; diff / nodiff = { correct, bytes } of the femto swarm with and without the diff observation. */
export function evaluateOpen(m) {
  const x = m && typeof m === 'object' ? m : {};
  const n = num(x.decisions), b = x.bes || {}, f = x.fixed || {}, s = x.sub || {}, fl = x.flat || {}, d = x.diff || {}, nd = x.nodiff || {};
  const settled = num(x.femto) / n, called = num(x.calls) / n;
  const eq = (y, ref) => num(y.bytes) >= num(ref.bytes) * OPEN_BARS.EQ_MIN && num(y.bytes) <= num(ref.bytes) * OPEN_BARS.EQ_MAX;
  const d20 = num(b.correct) - num(f.correct), d21 = num(s.correct) - num(fl.correct), d22 = num(d.correct) - num(nd.correct);
  return [
    { id: 'C19', pass: settled >= OPEN_BARS.SETTLE_MIN && called <= OPEN_BARS.CALL_MAX, value: settled, bar: OPEN_BARS.SETTLE_MIN, claim: 'compute (GEP): the femtos alone settle at least 50% of all decisions, and vertex 7 is called on at most 50%' },
    { id: 'C20', pass: d20 >= OPEN_BARS.MARGIN, value: d20, bar: OPEN_BARS.MARGIN, claim: 'the regulated +1: the online BES hand-off threshold gets at least 12 more decisions right on the fresh test than a threshold fixed on validation' },
    { id: 'C21', pass: d21 >= OPEN_BARS.MARGIN && eq(fl, s), value: d21, bar: OPEN_BARS.MARGIN, claim: 'recursion: the files vertex as a sub-cube of its own observations gets at least 12 more decisions right than one flat files vertex at equal bytes' },
    { id: 'C22', pass: d22 >= OPEN_BARS.MARGIN && eq(nd, d), value: d22, bar: OPEN_BARS.MARGIN, claim: 'the diff view: adding the diff observation gets at least 12 more decisions right (the cube without it reads another view at equal bytes)' },
  ];
}
