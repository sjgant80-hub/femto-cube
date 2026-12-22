// arms-r11.mjs — ROUND 11. The arms of the attribution ladder (tools/fit-r11.mjs fits them, tools/dev-to-arm.mjs turns a development femto into one): each differs from the one before it in ONE piece.
const SEL = { alpha: 0.5, lamC: 32, lamB: 1, lamBV: 1, soft: 0, cLo: 0.4, cHi: 0.9, from: 1 };
export const ARMS = {
  SED: { spec: 'SED', sel: null, packed: 0, seam: 0 },
  ABS: { spec: 'SED', sel: SEL, packed: 0, seam: 1 },
  FOLD: { spec: 'F1', sel: SEL, packed: 1, seam: 1 },
  FULL: { spec: 'F3', sel: SEL, packed: 1, seam: 1 },
};
