// claims-r13.mjs — ROUND 13. The sealed bars of the CALIBRATED, DENSE FEMTO and the pure judge. Written BEFORE any round-13 femto is fitted for the run, vertex 7 answers a fresh test item, or any frontier answer on the fresh test is
// read; scripts/run-r13.mjs feeds measured numbers in, this file says pass or FAIL. C1..C7 stay in src/claims.mjs (byte-identical to round 1), C1 judged on the open cube and on the femtos alone as in rounds 10 to 12.
// The named cause of round 12: distilling the packed femto cost it 5.7 validation points where it cost round 10's about one, and at equal bytes the sedenion leaf bought no accuracy of its own. Development on VALIDATION found the cause
// to be a CLASS-PRIOR shift (the training rows and vertex 7's targets are skewed, the sheet is balanced), and that the pack is nearly lossless. Eight bars, each on the fresh sheet, "of 240" being the commit decisions of the 400:
//   C-PRIOR    matching the class prior earns decisions: round 12's femto with the eight class offsets of its targets' prior added to its head (no retraining, the same file bytes) gets at least 15 more of the 240 fresh commit
//              decisions right, every decision answered, than round 12's femto as shipped.
//   C-DISTILL  the named cause: with the prior matched, distilling from vertex 7 costs the packed femto at most 4 of the 240 (1.7 points; round 10's cost was one point) against the same recipe on hard labels, at equal bytes.
//   C-GRID     the pack is not where accuracy is lost: the femto stored on the grid (one LIGHT stream) gets within 3 of the 240 of the same trained weights unpacked, at no more than half the bytes.
//   C-READ     the named cause of round 10: the femto alone reads perf and refactor (it was 0 and 0 right in rounds 10 to 12): at least 9 of the 30 fresh items of each, every decision answered.
//   C-TEACHER  vertex 7 with its eight class offsets (the same correction, applied to its logits) gets at least 2 more of the 240 fresh commit decisions right than vertex 7 as it came.
//   C-MIX      the class mix is a stated setting that does what the page says: on a natural-mix set of fresh commits, the balanced preset has a class-balanced accuracy at least 5 points above the as-trained preset's, and the
//              as-trained preset has an overall accuracy at least 1 point above the balanced preset's.
//   C-ABS      held: the seam is sound (as round 12): zero disagreements with the independent exact reference over at least 20,000 fresh inputs, every refusal handed to vertex 7, none scored as the femto's wrong guess, a refusal happened.
//   C-SHADOW   re-tested as sealed in round 12 (a tie with the softmax is not a win): the doubt ranks the femto's own errors with AUC at least 0.70 AND above the answer's own top probability and its entropy.
// A miss stays red: nothing here is ever re-tuned after a run. Pure and total: never throws.
export const R13_BARS = Object.freeze({
  PRIOR: 15,          // C-PRIOR: decisions of the 240
  DISTILL: -4,        // C-DISTILL: the distilled femto may trail its hard-label twin by this many decisions of the 240, no more (1.7 points)
  GRID: 3,            // C-GRID: the grid may cost at most this many decisions of the 240 against the same weights unpacked ...
  GRID_BYTES: 0.5,    // ... at no more than this share of the unpacked bytes
  READ: 9,            // C-READ: perf and refactor, each right out of 30
  TEACHER: 2,         // C-TEACHER: decisions of the 240
  MIX_MACRO: 0.05,    // C-MIX: class-balanced accuracy, balanced preset over as-trained preset
  MIX_ALL: 0.01,      // C-MIX: overall accuracy, as-trained preset over balanced preset
  EQ_MIN: 0.95,       // "equal bytes": the compared femto within 95 % ...
  EQ_MAX: 1.05,       // ... and 105 % of the compared femto's bytes
  INPUTS: 20000,      // C-ABS: fresh inputs checked
  AUC_MIN: 0.7,       // C-SHADOW
});

const num = (x) => (Number.isFinite(x) ? x : NaN); // Number.isFinite never coerces: a string, null or Infinity is not a count
const obj = (x) => (x && typeof x === 'object' ? x : {});

/** evaluateR13(m) → [{ id, pass, value, bar, claim }] for C-PRIOR, C-DISTILL, C-GRID, C-READ, C-TEACHER, C-MIX, C-ABS, C-SHADOW.
 *  m = { prior: { arm, ref }, distill: { arm, ref }, grid: { packed, unpacked }, read: { perf, refactor }, teacher: { withOffsets, raw }, mix: { n, balanced, asTrained }, abs: { inputs, violations, refusals, handed, scoredWrong }, shadow: { doubt, topP, entropy } }
 *  arm / ref / packed / unpacked = { correct, bytes } of a femto answering the 240 fresh commits; perf / refactor = { n, right }; withOffsets / raw = { correct }; balanced / asTrained = { acc, macro } on the natural-mix set of n commits */
export function evaluateR13(m, bars = R13_BARS) { // `bars` is for the tests of the boundaries (a binary-exact bar can be met exactly); a run is judged by R13_BARS
  const x = obj(m), pr = obj(x.prior), di = obj(x.distill), gr = obj(x.grid), rd = obj(x.read), te = obj(x.teacher), mx = obj(x.mix), abs = obj(x.abs), sh = obj(x.shadow);
  const eq = (y, ref) => num(obj(y).bytes) >= num(obj(ref).bytes) * bars.EQ_MIN && num(obj(y).bytes) <= num(obj(ref).bytes) * bars.EQ_MAX;
  const dPrior = num(obj(pr.arm).correct) - num(obj(pr.ref).correct), dDistill = num(obj(di.arm).correct) - num(obj(di.ref).correct);
  const lost = num(obj(gr.unpacked).correct) - num(obj(gr.packed).correct), share = num(obj(gr.packed).bytes) / num(obj(gr.unpacked).bytes);
  const right = (c) => { const k = obj(c), n = num(k.n), v = num(k.right); return n === 30 && v >= 0 && v <= n ? v : NaN; }; // out of the class's 30 fresh items; more than the class holds is not a count
  const perf = right(rd.perf), refactor = right(rd.refactor), lowest = Math.min(perf, refactor);
  const dTeacher = num(obj(te.withOffsets).correct) - num(obj(te.raw).correct);
  const bal = obj(mx.balanced), nat = obj(mx.asTrained), dMacro = num(bal.macro) - num(nat.macro), dAll = num(nat.acc) - num(bal.acc);
  const sound = num(abs.violations) === 0 && num(abs.inputs) >= bars.INPUTS && num(abs.refusals) >= 1 && num(abs.handed) === num(abs.refusals) && num(abs.scoredWrong) === 0;
  return [
    { id: 'C-PRIOR', pass: dPrior >= bars.PRIOR && eq(pr.arm, pr.ref), value: dPrior, bar: bars.PRIOR, claim: 'matching the class prior earns decisions: round 12\'s commit femto with the eight class offsets of the prior its targets carried added to its head, no retraining and the same bytes, gets at least 15 more of the 240 fresh commit decisions right, every decision answered, than the femto as it shipped.' },
    { id: 'C-DISTILL', pass: dDistill >= bars.DISTILL && eq(di.arm, di.ref), value: dDistill, bar: bars.DISTILL, claim: 'the named cause: with the class prior matched, distilling from vertex 7 costs the packed femto at most 4 of the 240 fresh commit decisions (1.7 points; round 10\'s cost was one point) against the same recipe on hard labels, at equal bytes.' },
    { id: 'C-GRID', pass: lost <= bars.GRID && share <= bars.GRID_BYTES, value: lost, bar: bars.GRID, claim: 'the pack is not where accuracy is lost: the femto stored on a grid as one LIGHT stream gets within 3 of the 240 fresh commit decisions of the same trained weights unpacked, at no more than half the bytes.' },
    { id: 'C-READ', pass: lowest >= bars.READ, value: lowest, bar: bars.READ, claim: 'the named cause of round 10: the femto alone reads perf and refactor (0 and 0 right in rounds 10 to 12): at least 9 of the 30 fresh items of each right, every decision answered.' },
    { id: 'C-TEACHER', pass: dTeacher >= bars.TEACHER, value: dTeacher, bar: bars.TEACHER, claim: 'the calibrated teacher: vertex 7 with its eight class offsets applied to its logits gets at least 2 more of the 240 fresh commit decisions right than vertex 7 as it came, with its weights untouched.' },
    { id: 'C-MIX', pass: dMacro >= bars.MIX_MACRO && dAll >= bars.MIX_ALL && num(mx.n) >= 100, value: dMacro, bar: bars.MIX_MACRO, claim: 'the class mix is a stated setting that does what the page says: on a natural-mix set of fresh commits the balanced preset has a class-balanced accuracy at least 5 points above the as-trained preset\'s, and the as-trained preset an overall accuracy at least 1 point above the balanced preset\'s.' },
    { id: 'C-ABS', pass: sound, value: num(abs.violations), bar: 0, claim: 'the seam is sound: over at least 20,000 fresh inputs the femto refuses exactly where the algebra says a . X = 0 within tolerance, every refusal is handed to vertex 7 and none is scored as the femto\'s wrong guess, and at least one refusal happened.' },
    { id: 'C-SHADOW', pass: num(sh.doubt) >= bars.AUC_MIN && num(sh.doubt) > num(sh.topP) && num(sh.doubt) > num(sh.entropy), value: num(sh.doubt), bar: bars.AUC_MIN, claim: 'the doubt channel beats the softmax, re-tested with the prior matched (a tie is not a win): the doubt ranks the commit femto\'s own errors on the 240 fresh commit decisions with AUC at least 0.70 and above both the answer\'s own top probability and its entropy.' },
  ];
}
