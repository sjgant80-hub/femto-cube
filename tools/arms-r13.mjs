// arms-r13.mjs — ROUND 13. The arms of the round (tools/fit-r13.mjs fits them), every one stored at round 10's 16,867 bytes (95 to 105 %) by round 12's grid and one LIGHT stream:
//   DIST   what ships: round 12's topology (spec F3: the files cube, the diff-shape cube, the seam's selective-risk loss, 16 numbers a leaf), trained by the round's RECIPE (tools/recipe-r13.mjs), the eight class offsets of the prior its targets carry
//          baked into the head's bias before the file is written, the seam's tolerance by round 10's hand-off budget and the doubt head fitted on the 800 validation decisions, as in round 12
//   HARD   the same femto trained on hard labels (what distilling from vertex 7 is worth once the prior is matched): answers every decision, no seam
//   R10P   CONTROL: round 10's own leaf (8 numbers, FMT7, no seam), the same recipe, the same offsets, the same grid and bytes
// and DIST also writes DIST.unpacked.fmt: the same trained weights at the finest grid (no snap), no seam, no doubt: what the grid costs.
export const BYTES = 16867;
export const SEL = { alpha: 0.5, lamC: 32, lamB: 1, lamBV: 1, soft: 0, cLo: 0.4, cHi: 0.9, from: 1 };
export const RECIPE = { mix: 'dist', alpha: 0.5, T: 2, pool: 1, tprior: 0, la: 0 }; // fixed at the seal by tools/seal-constants-r13.mjs from the validation runs of tools/dev-r13.mjs
export const ARMS = {
  DIST: { fam: 'full', spec: 'F3', k: 6, h: 16, packed: 1, sel: SEL, seam: 1, recipe: RECIPE, unpacked: 1 },
  HARD: { fam: 'full', spec: 'F3', k: 6, h: 16, packed: 1, sel: SEL, seam: 0, recipe: { ...RECIPE, mix: 'hard' } },
  R10P: { fam: 'r10p', spec: 'R8', k: 5, h: 8, packed: 0, sel: null, seam: 0, recipe: RECIPE },
};
