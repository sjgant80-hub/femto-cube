// claims-r10.mjs — ROUND 10. The sealed bars of the TRAINING SUBSTRATE and the pure judge. Written BEFORE vertex 7 is retrained, any round-10 femto is fitted for the run or any frontier
// answer on the fresh test is read; scripts/run-r10.mjs feeds measured numbers in, this file says pass or FAIL. C1..C7 stay in src/claims.mjs (byte-identical to round 1), judged on the open
// cube and on the femtos alone; C19 and C20 stay in src/claims-open.mjs (C20 re-measured on a test with deliberately shifted streams). C21 and C22 measured the topology and the views,
// which round 10 does not change: they are retired for this round. C23-C26 are new. A miss stays red: nothing here is ever re-tuned after a run. Pure and total: never throws.
export const R10_BARS = Object.freeze({
  MARGIN: 12,       // C23, C25, C26: decisions (3% of the 400), the margin of every earlier comparative bar
  GAP_MAX: 0.08,    // C24: validation scored like the test predicts the test within 8 points of commit accuracy, either way
  EQ_MIN: 0.95,     // "equal bytes": the compared femto swarm within 95% ...
  EQ_MAX: 1.05,     // ... and 105% of the shipped swarm's bytes
});

const num = (x) => (Number.isFinite(x) ? x : NaN); // Number.isFinite never coerces: a string, null or Infinity is not a count

/** evaluateR10(m) → [{ id, pass, value, bar, claim }] for C23..C26.
 *  m = { ship, r9data, few, manyeq, nat, valAcc, testAcc }: ship / r9data / few / manyeq / nat = { correct, bytes } of a femto swarm (vertex 7 unloaded) whose commit femto is the shipped
 *  recipe fitted on: the round-10 substrate (hundreds of repositories, class-balanced: what ships), round 9's substrate (38 repositories), 38 repositories, every repository at the same number
 *  of records as those 38, every repository in its natural class mix; valAcc / testAcc = the shipped commit femto's accuracy on validation scored like the test and on the fresh test. */
export function evaluateR10(m) {
  const x = m && typeof m === 'object' ? m : {};
  const s = x.ship || {}, r9 = x.r9data || {}, few = x.few || {}, many = x.manyeq || {}, nat = x.nat || {};
  const eq = (y, ref) => num(y.bytes) >= num(ref.bytes) * R10_BARS.EQ_MIN && num(y.bytes) <= num(ref.bytes) * R10_BARS.EQ_MAX;
  const d23 = num(s.correct) - num(r9.correct), d25 = num(many.correct) - num(few.correct), d26 = num(s.correct) - num(nat.correct);
  const gap = Math.abs(num(x.valAcc) - num(x.testAcc)), micro = (v) => Math.round(v * 1e6); // compared in millionths: accuracies are counts over item totals, so rounding removes only the float error of the subtraction
  const inUnit = (v) => num(v) >= 0 && num(v) <= 1;
  return [
    { id: 'C23', pass: d23 >= R10_BARS.MARGIN && eq(r9, s), value: d23, bar: R10_BARS.MARGIN, claim: 'the fix: the femtos alone, trained on hundreds of repositories, get at least 12 more decisions right on the fresh test than the same recipe trained on round 9\'s 38 repositories' },
    { id: 'C24', pass: micro(gap) <= micro(R10_BARS.GAP_MAX) && inUnit(x.valAcc) && inUnit(x.testAcc), value: gap, bar: R10_BARS.GAP_MAX, claim: 'validation predicts the test: the shipped commit femto\'s accuracy on held-out repositories scored like the test is within 8 points of its accuracy on the fresh test' },
    { id: 'C25', pass: d25 >= R10_BARS.MARGIN && eq(many, few), value: d25, bar: R10_BARS.MARGIN, claim: 'many repositories: at the same number of training records, every repository gets at least 12 more decisions right than 38 repositories' },
    { id: 'C26', pass: d26 >= R10_BARS.MARGIN && eq(nat, s), value: d26, bar: R10_BARS.MARGIN, claim: 'balanced per class: each repository\'s class-balanced records get at least 12 more decisions right than its newest records in their natural class mix' },
  ];
}
