// claims-cube.mjs — ROUND 8. The sealed bars of the cube and the pure judge. Written BEFORE any round-8 femto is fitted or any frontier answer on the fresh test is read;
// scripts/run-cube.mjs feeds measured numbers in, this file says pass or FAIL. C1..C7 stay in src/claims.mjs (byte-identical to round 1). C8-C13 (rounds 5-7) compared swarms of
// text-only members on earlier substrates and are retired here: round 8 changes the substrate (what the members see), so their baselines no longer exist. C14-C18 are their
// successors, with the same 12-decision margin. A miss stays red: nothing here is ever re-tuned after a run. Pure and total: never throws.
export const CUBE_BARS = Object.freeze({
  MARGIN: 12,           // decisions (3% of the 400)
  BYTES_TOTAL: 48000,   // the same C4 total, restated: the composed swarm may not use more
  BASE_MIN: 0.9,        // every baseline must have at least 90% of the composed swarm's bytes ...
  BASE_MAX: 1.15,       // ... and at most 115%: equal bytes, not a starved or a lavish baseline
});

const num = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : NaN);

/** evaluateCube(m) → [{ id, pass, value, bar, claim }] for C14..C18.
 *  m = { full, single, vote, rotavg, teachers }: { correct, bytes } of the whole swarm on the same 400 sealed decisions —
 *  full: the cube (joint JEPA-style training, GEP combine, cube topology); single: the best single-femto swarm (one femto per lane at the same bytes);
 *  vote: the SAME members trained separately and averaged in the output lane; rotavg: the SAME members trained separately, aligned by one orthogonal map each (round 7) and averaged in the latent. */
export function evaluateCube(m) {
  const x = m && typeof m === 'object' ? m : {};
  const f = x.full || {}, s = x.single || {}, v = x.vote || {}, r = x.rotavg || {}, t = x.teachers || {};
  const fb = num(f.bytes);
  const fair = (b) => { const nb = num(b); return Number.isFinite(fb) && fb > 0 && nb >= fb * CUBE_BARS.BASE_MIN && nb <= fb * CUBE_BARS.BASE_MAX; };
  const dS = num(f.correct) - num(s.correct), dV = num(f.correct) - num(v.correct), dR = num(f.correct) - num(r.correct), dT = num(f.correct) - num(t.correct);
  const equal = fb <= CUBE_BARS.BYTES_TOTAL && fair(s.bytes) && fair(v.bytes) && fair(r.bytes); // fair() already refuses a missing, zero or infinite byte count of the cube itself
  return [
    { id: 'C14', pass: dV >= CUBE_BARS.MARGIN, value: dV, bar: CUBE_BARS.MARGIN, claim: 'the cube gets at least 12 more of the 400 decisions right than a plain vote of the SAME members (same views, trained separately, answers averaged in the output lane)' },
    { id: 'C15', pass: dS >= CUBE_BARS.MARGIN, value: dS, bar: CUBE_BARS.MARGIN, claim: 'the cube gets at least 12 more decisions right than the best single-femto swarm at equal bytes (one femto per lane reading either the subject alone or every observation in one bag)' },
    { id: 'C16', pass: dR >= CUBE_BARS.MARGIN, value: dR, bar: CUBE_BARS.MARGIN, claim: 'the cube gets at least 12 more decisions right than round 7\'s rotation-average of the same members (separately trained, one orthogonal map each, mean in a shared latent)' },
    { id: 'C17', pass: dT >= 1, value: dT, bar: 1, claim: 'the cube beats the unshrunk GPU teachers answering directly (given the same observations): more decisions right than the ceiling a vote of its members cannot pass' },
    { id: 'C18', pass: equal, value: fb, bar: CUBE_BARS.BYTES_TOTAL, claim: 'the comparison is fair: the cube swarm uses at most 48,000 bytes, and every baseline (single, vote, rotation-average) has 90% to 115% of its bytes' },
  ];
}
