// arms-r12.mjs — ROUND 12. The arms of the attribution ladder (tools/fit-r12.mjs fits them): each differs from the one before it in ONE piece, and every one is stored the same way (leaf weights on a grid, one LIGHT stream) at round 10's 16,867 bytes.
//   R10P  CONTROL: round 10's own leaf (8 numbers a bucket, plain 8-dimensional state, no zero-divisor), as many buckets as the same bytes hold at the same grid rule: what the packing alone is worth to round 10
//   SED   the byte-cheap sedenion leaf (16 numbers a bucket, read through the zero-divisor a = e1 + e10), every decision answered: no seam
//   ABS   SED + the seam (the doubt channel trained: selective risk + the share of the state the reader sees regressed on the femto's own correctness) + the doubt head
//   FOLD  ABS + the vertex-is-a-cube fold: the files vertex is a cube of eight readings, packed by golden roles
//   FULL  FOLD + the diff-shape views (src/dshape.mjs): the shape vertex is a cube of eight shape readings (what ships)
export const BYTES = 16867; // round 10's commit femto: every arm's LIGHT-coded file is at most this
export const K_SED = 6; // the sedenion specs (tools/specs-r11.mjs: SED, F1, F3 are defined at about 1,035 buckets) times 6: about 6,200 buckets of 16 numbers. Set by the selection rule of tools/seal-constants-r12.mjs: round 10's R8 spec times 3 had the highest mean of validation and class-macro accuracy at 16,867 bytes
export const K_R10P = 5; // round 10's R8 spec (2,080 buckets) times 5: 10,400 buckets of 8 numbers: the same rule's pick for the control
const SEL = { alpha: 0.5, lamC: 32, lamB: 1, lamBV: 1, soft: 0, cLo: 0.4, cHi: 0.9, from: 1 };
export const ARMS = {
  R10P: { control: 1, spec: 'R8', k: K_R10P, h: 8, lift: 0, sel: null, packed: 0, seam: 0 },
  SED: { spec: 'SED', k: K_SED, h: 16, lift: 0, sel: null, packed: 0, seam: 0 },
  ABS: { spec: 'SED', k: K_SED, h: 16, lift: 0, sel: SEL, packed: 0, seam: 1 },
  FOLD: { spec: 'F1', k: K_SED, h: 16, lift: 0, sel: SEL, packed: 1, seam: 1 },
  FULL: { spec: 'F3', k: K_SED, h: 16, lift: 0, sel: SEL, packed: 1, seam: 1 },
};
